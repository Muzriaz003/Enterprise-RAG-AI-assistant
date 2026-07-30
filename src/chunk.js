// src/chunk.js
import { pathToFileURL } from "url";
import { loadPdf } from "./load.js";

export function chunkText(text, chunkSize = 500, overlap = 100) {
  const step = chunkSize - overlap;
  const chunks = [];
  let start = 0;

  while (start < text.length) {
    const end = start + chunkSize;
    chunks.push({
      text: text.slice(start, end),
      start,
      end: Math.min(end, text.length),
    });
    if (end >= text.length) break;
    start += step;
  }

  return chunks;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const doc = await loadPdf("./docs/employer-tax-guide.pdf");
  const chunks = chunkText(doc.text, 500, 100);

  console.log(`Total characters: ${doc.text.length}`);
  console.log(`Total chunks: ${chunks.length}`);
  console.log();
  console.log("--- chunk 0 ---");
  console.log(chunks[0].text);
}
