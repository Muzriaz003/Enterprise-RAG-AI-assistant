// src/query.js
import "dotenv/config";
import { Pinecone } from "@pinecone-database/pinecone";
import { pathToFileURL } from "url";
import { embedText } from "./embed.js";

const INDEX_NAME = "rag-assistant";
const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

export async function search(question, topK = 5) {
  const index = pinecone.index(INDEX_NAME);
  const vector = await embedText(question);
  const results = await index.query({
    vector,
    topK,
    includeMetadata: true,
  });
  return results.matches;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const question = process.argv[2];
  if (!question) {
    console.error('Usage: node src/query.js "your question here"');
    process.exit(1);
  }

  const matches = await search(question);
  console.log(`Question: "${question}"\n`);
  matches.forEach((m, i) => {
    console.log(`#${i + 1}  score=${m.score.toFixed(4)}  id=${m.id}`);
    console.log(m.metadata.text.trim());
    console.log();
  });
}
