// Shared MongoDB connection helper.
// MONGODB_URI is read from the environment (loaded by: node --env-file=../.env ...).
const { MongoClient } = require("mongodb");

async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Copy .env.example to .env and fill it in.");
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  return { client, db: client.db() };
}

module.exports = { connect };
