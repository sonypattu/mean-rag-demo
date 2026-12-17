import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { embed, buildMessages, streamAnswer } from './ai.js';
import { searchChunks } from './db.js';

const app = express();
app.use(cors());
app.use(express.json());

// Simple in-memory cache: repeated questions cost nothing.
const cache = new Map();
const MAX_CACHE = 100;
const cacheKey = (q, source) => `${source ?? '*'}::${q.trim().toLowerCase()}`;

app.get('/api/health', (_req, res) => res.json({ ok: true }));

/**
 * GET /api/ask?q=...&source=...
 * Streams Server-Sent Events: `sources` → many `token` → `done`.
 */
app.get('/api/ask', async (req, res) => {
  const question = String(req.query.q ?? '').trim();
  const source = req.query.source ? String(req.query.source) : undefined;
  if (!question) return res.status(400).json({ error: 'Missing ?q=' });
  if (question.length > 500) return res.status(400).json({ error: 'Question too long' });

  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders();
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  // Stop calling the LLM if the user closes the tab
  const abort = new AbortController();
  res.on('close', () => abort.abort());

  const started = Date.now();
  const key = cacheKey(question, source);

  try {
    // 1. Cache hit → replay instantly
    if (cache.has(key)) {
      const hit = cache.get(key);
      send('sources', hit.sources);
      send('token', hit.answer);
      send('done', { cached: true, ms: Date.now() - started });
      return res.end();
    }

    // 2. Retrieve: embed the question and find the closest chunks
    const [queryVector] = await embed(question);
    const chunks = await searchChunks(queryVector, { source });
    const sources = chunks.map(({ source, title, score }) => ({ source, title, score }));
    send('sources', sources);

    // 3. Generate: stream the grounded answer
    const messages = buildMessages(question, chunks);
    let answer = '';
    for await (const token of streamAnswer(messages, abort.signal)) {
      answer += token;
      send('token', token);
    }

    // 4. Observe: log prompt + answer like any API call you'd debug
    console.log(JSON.stringify({
      at: new Date().toISOString(),
      question,
      sources: sources.map((s) => `${s.title} (${s.score.toFixed(3)})`),
      answerChars: answer.length,
      ms: Date.now() - started,
    }));

    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    cache.set(key, { answer, sources });

    send('done', { cached: false, ms: Date.now() - started });
  } catch (err) {
    if (!abort.signal.aborted) {
      console.error(err);
      send('app-error', 'Something went wrong while answering. Check the server log.');
    }
  } finally {
    res.end();
  }
});

app.listen(config.port, () => {
  console.log(`API ready on http://localhost:${config.port}`);
});
