# Enterprise RAG Assistant

A Retrieval-Augmented Generation (RAG) system for semantic search and grounded
Q&A over private PDF documents, with a custom agentic tool-calling loop built
on top of it.

## How it works

Two pipelines:

**Ingestion** (run once per document)
```
PDF  -->  chunker (500 chars, 100 overlap)  -->  embeddings (OpenAI, 1536-dim)  -->  Pinecone
```

**Query** (run per question)
```
question  -->  embed  -->  top-k nearest-neighbor search in Pinecone  -->  LLM generates grounded, cited answer
```

The LLM never "learns" the document. Each query embeds the question, retrieves
the most semantically similar chunks from Pinecone, and the LLM is instructed
to answer *only* from those chunks — with page-number citations, and an
explicit refusal if the answer isn't in the retrieved context.

## Setup

```bash
npm install
cp .env.example .env
# fill in OPENAI_API_KEY and PINECONE_API_KEY in .env
```

Drop a PDF into `docs/` and update the file path in `src/store.js` (and the
other entry-point scripts) if you want to index a different document.

## Usage

```bash
npm run ingest                              # chunk, embed, and upload a document to Pinecone
npm run search -- "your question"           # raw retrieval only — see matched chunks + scores
npm run ask -- "your question"              # full RAG: retrieve + generate a cited answer
npm run agent -- "your question"            # agentic version: model decides when/how to search
npm run evaluate                            # run the retrieval accuracy test set
```

## Evaluation

Retrieval quality was measured against a 10-question test set, each question
anchored to the page range where its answer actually lives (taken from the
source document's own table of contents), with a ±1 page tolerance for
chunk/section boundary drift:

| Metric | Result |
|---|---|
| Hit Rate@1 | 70% (7/10) |
| Hit Rate@3 | 100% (10/10) |
| Hit Rate@5 | 100% (10/10) |

See `src/evaluate.js` for the test set and methodology.

## Architecture notes / things learned building this

- **Chunking is a tradeoff, not a solved problem.** Character-based chunking
  with overlap prevents ideas from being lost at a hard cut, but it can still
  slice mid-word and can blend unrelated sections together when page-footer
  noise sits at a chunk boundary.
- **Embeddings only encode meaning that's actually there.** Tested against a
  Lorem Ipsum placeholder PDF first — similarity scores were essentially
  noise (an adjacent, overlapping chunk scored *lower* than an unrelated one).
  Switching to a real document (IRS Publication 15) produced similarity
  scores that tracked topical relevance cleanly.
- **Top-1 similarity isn't reliable on its own.** In evaluation, the single
  highest-scoring chunk was the correct page only 70% of the time — a
  different section using similar vocabulary can occasionally outscore the
  actually-relevant page. Retrieving top-3 to top-5 and letting the LLM
  reason over multiple candidates is what makes retrieval robust in practice.
- **Grounding requires an explicit instruction, not just providing context.**
  The system prompt has to explicitly forbid using outside knowledge and
  require an "I don't know" fallback — otherwise the LLM will answer from its
  own training data regardless of what was retrieved, silently defeating the
  point of RAG.
- **The agentic loop needs a hard iteration cap.** Letting the model decide
  when to call tools means it could in principle call tools indefinitely
  without ever producing a final answer; `maxIterations` in `src/agent.js` is
  a real safety bound, not a style choice.

## Project structure

```
src/
  load.js       PDF text extraction + per-page offset tracking
  chunk.js      character-based chunking with overlap
  embed.js      OpenAI embeddings, batched
  store.js      Pinecone index creation + upsert
  query.js      raw top-k semantic search
  generate.js   retrieve + grounded generation with citations
  agent.js      agentic ReAct loop (OpenAI function calling)
  evaluate.js   retrieval accuracy test set
docs/           source PDFs
```
