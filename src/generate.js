// src/generate.js
import "dotenv/config";
import OpenAI from "openai";
import { pathToFileURL } from "url";
import { search } from "./query.js";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `You are an assistant that answers questions using ONLY the
context excerpts provided below. Each excerpt is labeled with its source page number.

Rules:
- Answer strictly from the provided context. Do not use outside knowledge.
- If the context does not contain the answer, say "I don't have enough information
  in the provided document to answer that" — do not guess.
- Cite the page number(s) your answer came from, like (p. 12).`;

export async function answer(question, topK = 5) {
  const matches = await search(question, topK);

  const context = matches
    .map((m, i) => `[Excerpt ${i + 1}, p. ${m.metadata.page}]\n${m.metadata.text.trim()}`)
    .join("\n\n---\n\n");

  const response = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Context:\n\n${context}\n\nQuestion: ${question}` },
    ],
    temperature: 0,
  });

  return {
    answer: response.choices[0].message.content,
    matches,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const question = process.argv[2];
  if (!question) {
    console.error('Usage: node src/generate.js "your question here"');
    process.exit(1);
  }

  const result = await answer(question);
  console.log(`Question: ${question}\n`);
  console.log(`Answer:\n${result.answer}\n`);
  console.log("--- retrieved sources ---");
  result.matches.forEach((m, i) => {
    console.log(`[${i + 1}] p.${m.metadata.page}  score=${m.score.toFixed(4)}`);
  });
}
