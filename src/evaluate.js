// src/evaluate.js
import "dotenv/config";
import { pathToFileURL } from "url";
import { search } from "./query.js";

// Each expected page range is [start, end] inclusive, taken directly from the
// document's own table of contents (section heading page -> next section's page - 1).
// A 1-page buffer is allowed on each side since 500-char chunking doesn't align
// perfectly to page/section boundaries.
const TEST_SET = [
  { question: "What is an Employer Identification Number and how do you apply for one?", pageRange: [13, 13] },
  { question: "Who qualifies as an employee for tax withholding purposes?", pageRange: [14, 15] },
  { question: "What are the tax rules for employing family members?", pageRange: [16, 16] },
  { question: "What should an employer do if an employee doesn't have a Social Security Number?", pageRange: [17, 17] },
  { question: "What counts as wages for federal tax withholding purposes?", pageRange: [18, 21] },
  { question: "How do employees report tip income to their employer?", pageRange: [22, 22] },
  { question: "What is considered a supplemental wage payment?", pageRange: [23, 24] },
  { question: "How often must an employer deposit withheld payroll taxes?", pageRange: [31, 37] },
  { question: "What is FUTA tax and who must pay it?", pageRange: [43, 45] },
  { question: "What are third-party payer arrangements?", pageRange: [53, 53] },
];

const BUFFER = 1;

function isHit(page, [start, end]) {
  return page >= start - BUFFER && page <= end + BUFFER;
}

export async function runEvaluation(topK = 5) {
  const results = [];

  for (const { question, pageRange } of TEST_SET) {
    const matches = await search(question, topK);
    const pages = matches.map((m) => m.metadata.page);

    const hitAt1 = isHit(pages[0], pageRange);
    const hitAt3 = pages.slice(0, 3).some((p) => isHit(p, pageRange));
    const hitAt5 = pages.slice(0, 5).some((p) => isHit(p, pageRange));

    results.push({ question, pageRange, pages, hitAt1, hitAt3, hitAt5 });
  }

  return results;
}

function pct(count, total) {
  return `${((count / total) * 100).toFixed(0)}%`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = await runEvaluation();

  results.forEach((r, i) => {
    console.log(`${i + 1}. "${r.question}"`);
    console.log(`   expected page(s): ${r.pageRange[0]}-${r.pageRange[1]}  |  retrieved pages: [${r.pages.join(", ")}]`);
    console.log(`   hit@1: ${r.hitAt1 ? "PASS" : "FAIL"}  hit@3: ${r.hitAt3 ? "PASS" : "FAIL"}  hit@5: ${r.hitAt5 ? "PASS" : "FAIL"}`);
    console.log();
  });

  const total = results.length;
  const at1 = results.filter((r) => r.hitAt1).length;
  const at3 = results.filter((r) => r.hitAt3).length;
  const at5 = results.filter((r) => r.hitAt5).length;

  console.log("--- summary ---");
  console.log(`Hit Rate@1: ${pct(at1, total)} (${at1}/${total})`);
  console.log(`Hit Rate@3: ${pct(at3, total)} (${at3}/${total})`);
  console.log(`Hit Rate@5: ${pct(at5, total)} (${at5}/${total})`);
}
