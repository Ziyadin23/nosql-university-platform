// Referential integrity check: every reference must point to an existing document.
// Run:  mongosh "$MONGODB_URI" --file data/check_references.js
// Each check is a $lookup followed by a count of references with an empty match.
// References inside an array are unwound first, so every array element is checked.

const appDb = process.env.MONGODB_DB ? db.getSiblingDB(process.env.MONGODB_DB) : db;

function orphans(collection, localField, foreignCollection, foreignField, unwind) {
  // Skip documents without the reference (for example a submission that is not graded yet).
  const pipeline = [{ $match: { [localField]: { $exists: true } } }];
  if (unwind) pipeline.push({ $unwind: "$" + unwind });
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
  ["courses.announcements._id -> announcements", "courses", "announcements._id", "announcements", "_id", "announcements"],
  ["enrollments.recentGrades.assignmentId -> assignments", "enrollments", "recentGrades.assignmentId", "assignments", "_id", "recentGrades"],
  ["announcements.author._id -> instructors", "announcements", "author._id", "instructors", "_id"],
  ["submissions.gradedBy._id -> instructors", "submissions", "gradedBy._id", "instructors", "_id"]
];

let total = 0;
print("Reference check (orphans = references whose $lookup found nothing):");
for (const [label, coll, local, foreign, ffield, unwind] of checks) {
  const n = orphans(coll, local, foreign, ffield, unwind);
  total += n;
  print("  " + String(n).padStart(5) + "  " + label);
}
print("TOTAL ORPHANS: " + total);

// Summary of collection sizes.
print("\nCollection counts:");
appDb.getCollectionNames().sort().forEach((c) => print("  " + c + ": " + appDb.getCollection(c).countDocuments({})));
