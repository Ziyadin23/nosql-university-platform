// Op 3 — Instructor grading queue.
// Business question: which submissions of "Course Project: Proposal — CS-101"
// have waited for a grade for a week or longer (today is 10 December), oldest
// first, first 10? Filters on the embedded field assignment._id; the index
// {assignment._id, status, submittedAt} gives both the filter and the order.
db.submissions.find(
  { "assignment._id": ObjectId("6718a1c2d4e5f60104000006"),
    status: { $in: ["submitted", "late"] },
    submittedAt: { $lte: new Date("2026-12-03T12:00:00Z") } },
  { _id: 0, "student.studentNo": 1, "student.fullName": 1, status: 1, submittedAt: 1 }
).sort({ submittedAt: 1 }).limit(10)
 .forEach(d => print(EJSON.stringify(d, { relaxed: true })));
