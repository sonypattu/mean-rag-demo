import { MongoClient } from 'mongodb';
import { config } from './config.js';

const client = new MongoClient(config.mongoUri);
let collection;

export async function getCollection() {
  if (!collection) {
    await client.connect();
    collection = client.db(config.dbName).collection(config.collection);
  }
  return collection;
}

export async function closeDb() {
  await client.close();
}

/**
 * Semantic search with Atlas Vector Search.
 * `source` is optional: it pre-filters to one document before the vector search runs.
 */
export async function searchChunks(queryVector, { source, limit = config.topK } = {}) {
  const col = await getCollection();

  const vectorStage = {
    index: config.vectorIndex,
    path: 'embedding',
    queryVector,
    numCandidates: limit * 25, // look at more candidates than we return, for better recall
    limit,
  };
  if (source) vectorStage.filter = { source };

  return col
    .aggregate([
      { $vectorSearch: vectorStage },
      {
        $project: {
          _id: 0,
          text: 1,
          source: 1,
          title: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ])
    .toArray();
}
