// Loads data/import/submissions.json with insertMany (Extended JSON -> BSON).
// Run from the repository root:
//   mongosh "$MONGODB_URI" --file data/load_submissions_insert_many.js
// Uses the mongosh built-in EJSON parser, so dates and ObjectIds arrive as
// BSON Date / ObjectId and pass the strict $jsonSchema validator.

const fs = require("fs");
const path = require("path");

const appDb = process.env.MONGODB_DB ? db.getSiblingDB(process.env.MONGODB_DB) : db;
const file = path.join(process.cwd(), "data", "import", "submissions.json");
const docs = EJSON.parse(fs.readFileSync(file, "utf8"), { relaxed: true });

// Clean slate so the script can be re-run safely.
appDb.submissions.deleteMany({});
const result = appDb.submissions.insertMany(docs, { ordered: false });
print("insertMany (submissions): " + (result.insertedCount !== undefined ? result.insertedCount : docs.length) + " documents inserted");
print("submissions count: " + appDb.submissions.countDocuments({}));
