// Referential integrity check: every reference must point to an existing document.
// Run:  mongosh "$MONGODB_URI" --file data/check_references.js
// Each check is a $lookup followed by a count of documents with an empty match.

const appDb = process.env.MONGODB_DB ? db.getSiblingDB(process.env.MONGODB_DB) : db;

function orphans(collection, localField, foreignCollection, foreignField, preMatch) {
  const pipeline = [];
  if (preMatch) pipeline.push({ $match: preMatch });
  const res = appDb.getCollection(collection).aggregate([
    ...pipeline,
    { $lookup: { from: foreignCollection, localField: localField, foreignField: foreignField, as: "ref" } },
    { $match: { ref: { $size: 0 } } },
    { $count: "n" }
  ]).toArray();
  return res.length ? res[0].n : 0;
}

const checks = [
  ["courses.instructor._id -> instructors", "courses", "instructor._id", "instructors", "_id"],
  ["assignments.course._id -> courses", "assignments", "course._id", "courses", "_id"],
  ["enrollments.student._id -> students", "enrollments", "student._id", "students", "_id"],
  ["enrollments.course._id -> courses", "enrollments", "course._id", "courses", "_id"],
  ["submissions.assignment._id -> assignments", "submissions", "assignment._id", "assignments", "_id"],
  ["submissions.course._id -> courses", "submissions", "course._id", "courses", "_id"],
  ["submissions.student._id -> students", "submissions", "student._id", "students", "_id"],
  ["announcements.course._id -> courses", "announcements", "course._id", "courses", "_id"],
  ["courses.announcements._id -> announcements", "courses", "announcements._id", "announcements", "_id"],
  ["enrollments.recentGrades.assignmentId -> assignments", "enrollments", "recentGrades.assignmentId", "assignments", "_id", { "recentGrades.0": { $exists: true } }],
];

let total = 0;
print("Reference check (orphans = documents whose $lookup found nothing):");
for (const [label, coll, local, foreign, ffield, preMatch] of checks) {
  const n = orphans(coll, local, foreign, ffield, preMatch);
  total += n;
  print("  " + String(n).padStart(5) + "  " + label);
}
print("TOTAL ORPHANS: " + total);

// Summary of collection sizes.
print("\nCollection counts:");
appDb.getCollectionNames().sort().forEach((c) => print("  " + c + ": " + appDb.getCollection(c).countDocuments({})));
