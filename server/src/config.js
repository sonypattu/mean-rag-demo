import 'dotenv/config';

function required(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  mongoUri: required('MONGODB_URI'),
  dbName: process.env.DB_NAME ?? 'rag_demo',
  collection: process.env.COLLECTION ?? 'kb_chunks',
  vectorIndex: process.env.VECTOR_INDEX ?? 'vector_index',
  openaiKey: required('OPENAI_API_KEY'),
  embedModel: process.env.EMBED_MODEL ?? 'text-embedding-3-small',
  // Must match the embedding model's output size (text-embedding-3-small = 1536)
  embedDims: Number(process.env.EMBED_DIMS ?? 1536),
  chatModel: process.env.CHAT_MODEL ?? 'gpt-4o-mini',
  topK: Number(process.env.TOP_K ?? 4),
};
