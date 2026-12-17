# MEAN + AI: Chat with your docs (RAG demo)

Ask questions about product docs in plain English and get answers grounded in those docs, streamed word by word. Built entirely on the MEAN stack, with no Python and no separate vector database.

| Layer | Role in the AI feature |
|---|---|
| **MongoDB Atlas** | Stores doc chunks *and* their embeddings; Atlas Vector Search finds the closest matches |
| **Express / Node.js** | Embeds the question, retrieves context, calls the LLM, streams the answer over Server-Sent Events |
| **Angular** | Chat UI with signals; renders tokens as they arrive and shows which docs were used |

The sample docs describe **PulseSense**, a fictional IoT motor sensor. Swap in your own markdown files in `server/data/`.

## How it works

```
Question ──► Node: embed question ──► MongoDB $vectorSearch (top 4 chunks)
                                              │
Angular ◄── SSE stream ◄── LLM answer ◄── prompt = system rules + chunks + question
```

1. **Ingest** (`npm run ingest`): split markdown by heading into small chunks, embed each chunk, store them in MongoDB, and create the vector index.
2. **Retrieve**: embed the user's question and run `$vectorSearch` (optionally pre-filtered by document).
3. **Generate**: send the retrieved chunks and the question to the LLM with a "use only this context" rule.
4. **Stream**: send `sources`, then `token` events, then `done` to the browser.

Production habits built in: heading-aware chunking, a metadata filter (`source`), an in-memory answer cache, structured request logging, abort-on-disconnect (stops paying for tokens nobody reads), and input-length limits.

## Run it

**You need:** Node.js 20+, a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster (M0 works), and an OpenAI API key.

```bash
# 1. API
cd server
npm install
cp .env.example .env        # add MONGODB_URI and OPENAI_API_KEY
npm run ingest              # loads docs + creates the vector index
# wait ~1 minute for Atlas to finish building the index
npm run dev                 # http://localhost:3000

# 2. UI (new terminal)
cd client
npm install
npm start                   # http://localhost:4200 (proxies /api to :3000)
```

Try: *"What does a red blinking LED mean?"* Then ask the same question again and see the cached answer return in a few milliseconds.

Test the API without the UI:

```bash
curl -N "http://localhost:3000/api/ask?q=How%20long%20does%20the%20battery%20last"
curl -N "http://localhost:3000/api/ask?q=thresholds&source=alerts-guide"   # filtered to one doc
```

## Project layout

```
server/
  src/config.js     env settings
  src/db.js         Mongo client + $vectorSearch query
  src/ai.js         embeddings, prompt, streaming completion
  src/chunk.js      heading-aware markdown chunker
  src/index.js      Express app + SSE /api/ask endpoint
  scripts/ingest.js chunk → embed → store → create index
  data/*.md         sample docs (replace with yours)
client/
  src/app/app.ts           chat UI (signals, new control flow)
  src/app/chat.service.ts  EventSource client
  proxy.conf.json          dev proxy to the API
```

## Ideas to extend it

- Upload a PDF from Angular, chunk and embed it on the fly
- Hybrid search: combine `$vectorSearch` with Atlas full-text `$search`
- Swap providers: any embedding model works if `EMBED_DIMS` matches it
- Replace the in-memory cache with a semantic cache stored in MongoDB
- Add evaluation: a list of questions with expected sources, checked in CI

## Notes

- Changing the embedding model means changing `EMBED_DIMS`, dropping the `vector_index` search index in Atlas, and running `npm run ingest` again.
- Never put secrets or personal data in prompts or in the docs you ingest.
