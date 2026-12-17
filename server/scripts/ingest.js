/**
 * Load the markdown files in /data, chunk them, embed them, store them in
 * MongoDB, and create the Atlas Vector Search index.
 *
 * Run: npm run ingest
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../src/config.js';
import { getCollection, closeDb } from '../src/db.js';
import { embed } from '../src/ai.js';
import { chunkMarkdown } from '../src/chunk.js';

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');

async function main() {
  const col = await getCollection();
  const files = (await readdir(dataDir)).filter((f) => f.endsWith('.md'));

  const docs = [];
  for (const file of files) {
    const markdown = await readFile(path.join(dataDir, file), 'utf8');
    const title = markdown.match(/^#\s+(.+)/m)?.[1] ?? file;
    const source = file.replace(/\.md$/, '');
    chunkMarkdown(markdown).forEach((text, i) =>
      docs.push({ source, title, chunk: i, text, updatedAt: new Date() }),
    );
  }
  console.log(`Chunked ${files.length} files into ${docs.length} chunks.`);

  // Embed in one batch (fine for small demos; batch by ~100 for big corpora)
  const vectors = await embed(docs.map((d) => d.text));
  docs.forEach((d, i) => (d.embedding = vectors[i]));

  await col.deleteMany({});
  await col.insertMany(docs);
  console.log(`Stored ${docs.length} chunks in ${config.dbName}.${config.collection}.`);

  // Create the vector index once (Atlas builds it in the background)
  const existing = await col.listSearchIndexes(config.vectorIndex).toArray();
  if (existing.length === 0) {
    await col.createSearchIndex({
      name: config.vectorIndex,
      type: 'vectorSearch',
      definition: {
        fields: [
          { type: 'vector', path: 'embedding', numDimensions: config.embedDims, similarity: 'cosine' },
          { type: 'filter', path: 'source' },
        ],
      },
    });
    console.log(`Creating vector index "${config.vectorIndex}"… wait about a minute before asking questions.`);
  } else {
    console.log(`Vector index "${config.vectorIndex}" already exists.`);
  }

  await closeDb();
}

main().catch(async (err) => {
  console.error(err);
  await closeDb();
  process.exit(1);
});
