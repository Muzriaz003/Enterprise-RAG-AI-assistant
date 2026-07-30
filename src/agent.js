// src/agent.js
import "dotenv/config";
import OpenAI from "openai";
import { pathToFileURL } from "url";
import { search } from "./query.js";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `You are an assistant answering questions about the IRS
Publication 15 Employer's Tax Guide. You have a "search_document" tool that searches
the document and returns excerpts with page numbers.

Rules:
- Use the search_document tool to find relevant excerpts before answering.
- If a question has multiple distinct parts, call the tool separately for each
  part rather than guessing from one search.
- Only answer using information returned by the tool. If the tool doesn't return
  a relevant excerpt, say you don't have enough information.
- Always cite page numbers, like (p. 22).`;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_document",
      description:
        "Semantic search over the Employer's Tax Guide. Returns the top matching excerpts with page numbers.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "A focused search query about one specific topic in the document.",
          },
        },
        required: ["query"],
      },
    },
  },
];

async function runTool(name, args) {
  if (name !== "search_document") throw new Error(`Unknown tool: ${name}`);

  const matches = await search(args.query, 5);
  return matches
    .map((m) => `[p. ${m.metadata.page}, score ${m.score.toFixed(3)}] ${m.metadata.text.trim()}`)
    .join("\n\n");
}

export async function runAgent(question, { maxIterations = 5, verbose = true } = {}) {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: question },
  ];

  for (let i = 0; i < maxIterations; i++) {
    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      tools: TOOLS,
      tool_choice: "auto",
      temperature: 0,
    });

    const message = response.choices[0].message;
    messages.push(message);

    if (!message.tool_calls || message.tool_calls.length === 0) {
      return { answer: message.content, iterations: i + 1 };
    }

    for (const toolCall of message.tool_calls) {
      const args = JSON.parse(toolCall.function.arguments);
      if (verbose) {
        console.log(`  [iteration ${i + 1}] calling search_document({ query: "${args.query}" })`);
      }

      const result = await runTool(toolCall.function.name, args);
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: result,
      });
    }
  }

  return { answer: "(stopped: hit max iterations without a final answer)", iterations: maxIterations };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const question = process.argv[2];
  if (!question) {
    console.error('Usage: node src/agent.js "your question here"');
    process.exit(1);
  }

  console.log(`Question: ${question}\n`);
  const result = await runAgent(question);
  console.log(`\nAnswer (after ${result.iterations} iteration(s)):\n${result.answer}`);
}
