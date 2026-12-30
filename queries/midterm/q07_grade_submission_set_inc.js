// Op 5 — Grade a submission ($set + $inc).
// Business question: an instructor grades the late CS-101 lab of Gulnara
// Zhaksylykova with 47/50; the submission changes with $set and the enrollment
// advances by one graded assignment with $inc (the new average 82.3 is
// recomputed by the grading service from the graded submissions).
const now = new Date("2026-12-10T12:00:00Z");
const submissionId = ObjectId("6718a1c2d4e5f6010600014d");
print(EJSON.stringify(db.submissions.updateOne(
  { _id: submissionId, status: { $in: ["submitted", "late"] } },
  { $set: {
      status: "graded", score: 47,
      feedback: "Late but correct solution; mind the deadline next time.",
      gradedBy: { _id: ObjectId("6718a1c2d4e5f60101000000"), fullName: "Dr. Dias Beketov" },
      gradedAt: now
  } }
), { relaxed: true }));
print(EJSON.stringify(db.enrollments.updateOne(
  { "student._id": ObjectId("6718a1c2d4e5f6010200000a"), "course._id": ObjectId("6718a1c2d4e5f60103000000") },
  { $inc: { completedAssignments: 1 }, $set: { progressPct: 75, currentGrade: 82.3 } }
), { relaxed: true }));
print(EJSON.stringify(db.submissions.findOne({ _id: submissionId },
  { _id: 1, status: 1, score: 1, "gradedBy.fullName": 1, gradedAt: 1 }), { relaxed: true }));
