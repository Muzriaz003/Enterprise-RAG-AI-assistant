// src/store.js
import "dotenv/config";
import { Pinecone } from "@pinecone-database/pinecone";
import { pathToFileURL } from "url";
import { loadPdf, pageForOffset } from "./load.js";
import { chunkText } from "./chunk.js";
import { embedChunks } from "./embed.js";

const INDEX_NAME = "rag-assistant";
const DIMENSION = 1536;

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

export async function ensureIndex() {
  const existing = await pinecone.listIndexes();
  const alreadyExists = existing.indexes?.some((i) => i.name === INDEX_NAME);

  if (!alreadyExists) {
    console.log(`Creating index "${INDEX_NAME}"...`);
    await pinecone.createIndex({
      name: INDEX_NAME,
      dimension: DIMENSION,
      metric: "cosine",
      spec: { serverless: { cloud: "aws", region: "us-east-1" } },
      waitUntilReady: true,
    });
  } else {
    console.log(`Index "${INDEX_NAME}" already exists.`);
  }

  return pinecone.index(INDEX_NAME);
}

export async function upsertChunks(index, embeddedChunks, source, pageRanges) {
  const batchSize = 100;
  for (let i = 0; i < embeddedChunks.length; i += batchSize) {
    const batch = embeddedChunks.slice(i, i + batchSize);
    await index.upsert({
      records: batch.map((c, j) => ({
        id: `${source}-${i + j}`,
        values: c.embedding,
        metadata: {
          text: c.text,
          source,
          start: c.start,
          end: c.end,
          page: pageForOffset(pageRanges, c.start),
        },
      })),
    });
    console.log(`  upserted ${Math.min(i + batchSize, embeddedChunks.length)}/${embeddedChunks.length}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = "./docs/employer-tax-guide.pdf";
  const doc = await loadPdf(path);
  const chunks = chunkText(doc.text, 500, 100);

  console.log(`Embedding ${chunks.length} chunks...`);
  const embedded = await embedChunks(chunks);

  const index = await ensureIndex();

  console.log(`Upserting ${embedded.length} vectors into Pinecone...`);
  await upsertChunks(index, embedded, "employer-tax-guide", doc.pageRanges);

  console.log("Done.");
}
