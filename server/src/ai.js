import OpenAI from 'openai';
import { config } from './config.js';

const openai = new OpenAI({ apiKey: config.openaiKey });

/** Turn one or more texts into embedding vectors. */
export async function embed(texts) {
  const input = Array.isArray(texts) ? texts : [texts];
  const res = await openai.embeddings.create({ model: config.embedModel, input });
  return res.data.map((d) => d.embedding);
}

const SYSTEM_PROMPT = `You are a support assistant for the PulseSense motor sensor.
Answer ONLY from the context provided. If the answer is not in the context, say
"I couldn't find that in the documentation." Keep answers short and practical.
When you use a fact, mention the document title in brackets, e.g. [Alerts guide].`;

/** Build the prompt from the retrieved chunks. */
export function buildMessages(question, chunks) {
  const context = chunks
    .map((c, i) => `### Context ${i + 1}: ${c.title}\n${c.text}`)
    .join('\n\n');

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `${context}\n\n### Question\n${question}` },
  ];
}

/** Stream the answer token by token. Pass an AbortSignal to stop when the browser disconnects. */
export async function* streamAnswer(messages, signal) {
  const stream = await openai.chat.completions.create(
    { model: config.chatModel, messages, stream: true, temperature: 0.2 },
    { signal },
  );
  for await (const chunk of stream) {
    const token = chunk.choices[0]?.delta?.content;
    if (token) yield token;
  }
}
