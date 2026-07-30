// src/load.js
import fs from "fs/promises";
import { PDFParse } from "pdf-parse";
import { pathToFileURL } from "url";

export async function loadPdf(path) {
  const buffer = await fs.readFile(path);
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  await parser.destroy();

  // pdf-parse joins pages as `page.text + "\n\n"` — mirror that exactly so
  // offsets computed here line up with offsets in the concatenated `text`.
  let offset = 0;
  const pageRanges = result.pages.map((p) => {
    const start = offset;
    const end = start + p.text.length;
    offset = end + 2;
    return { num: p.num, start, end };
  });

  return {
    text: result.text,
    numPages: result.total,
    source: path,
    pageRanges,
  };
}

export function pageForOffset(pageRanges, offset) {
  const page = pageRanges.find((p) => offset >= p.start && offset < p.end);
  return page ? page.num : pageRanges[pageRanges.length - 1].num;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const doc = await loadPdf("./docs/employer-tax-guide.pdf");
  console.log(`Pages: ${doc.numPages}`);
  console.log(`Characters: ${doc.text.length}`);
  console.log("--- first 500 chars ---");
  console.log(doc.text.slice(0, 500));
}
