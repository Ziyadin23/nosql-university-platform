// Op 10 — Student submission history.
// Business question: what are the 10 latest submissions of student STU-2023-00101,
// newest first, with the assignment title and course code already stored inside
// each submission? Follows the reference student._id with the index on
// {student._id, submittedAt: -1}.
db.submissions.find(
  { "student._id": ObjectId("6718a1c2d4e5f60102000000") },
  { _id: 0, "assignment.title": 1, "course.code": 1, status: 1, score: 1, submittedAt: 1 }
).sort({ submittedAt: -1 }).limit(10)
 .forEach(d => print(EJSON.stringify(d, { relaxed: true })));
