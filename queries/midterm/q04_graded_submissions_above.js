// Op 3 — Instructor grading queue.
// Business question: which graded submissions of "Lab 1: Guided Practice — CS-101"
// scored above 35 and at most 50 out of 50 (best first, top 8)? Filters on the
// embedded field assignment._id and uses {assignment._id, status, score}.
db.submissions.find(
  { "assignment._id": ObjectId("6718a1c2d4e5f60104000000"),
    status: "graded",
    score: { $gt: 35, $lte: 50 } },
  { _id: 0, "student.studentNo": 1, "student.fullName": 1, score: 1, submittedAt: 1 }
).sort({ score: -1, submittedAt: 1 }).limit(8)
 .forEach(d => print(EJSON.stringify(d, { relaxed: true })));
