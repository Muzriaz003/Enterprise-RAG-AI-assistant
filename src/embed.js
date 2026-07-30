// src/embed.js
import "dotenv/config";
import OpenAI from "openai";
import { pathToFileURL } from "url";
import { loadPdf } from "./load.js";
import { chunkText } from "./chunk.js";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function embedText(text) {
  const response = await client.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return response.data[0].embedding;
}

export async function embedChunks(chunks, batchSize = 100) {
  const embedded = [];
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const response = await client.embeddings.create({
      model: "text-embedding-3-small",
      input: batch.map((c) => c.text),
    });
    response.data.forEach((item, j) => {
      embedded.push({ ...batch[j], embedding: item.embedding });
    });
    console.log(`  embedded ${embedded.length}/${chunks.length}`);
  }
  return embedded;
}

function cosineSimilarity(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export { cosineSimilarity };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const doc = await loadPdf("./docs/employer-tax-guide.pdf");
  const chunks = chunkText(doc.text, 500, 100);
  console.log(`Embedding ${chunks.length} chunks in batches...`);

  const start = Date.now();
  const embedded = await embedChunks(chunks);
  const seconds = ((Date.now() - start) / 1000).toFixed(1);

  console.log(`Done in ${seconds}s. Vector dimension: ${embedded[0].embedding.length}`);
}
