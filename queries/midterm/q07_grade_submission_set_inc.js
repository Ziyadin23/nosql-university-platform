// Op 5 — Grade a submission ($set + $inc + bounded $push).
// Business question: an instructor grades the late CS-101 lab of Meruyert Dautova
// with 47/50. Step 1 writes the grade (the source of truth). Steps 2 and 3 update
// the stored copies: the student's dashboard card and the assignment average,
// both recomputed from the graded submissions.
const submissionId = ObjectId("6718a1c2d4e5f60106000a09");
const round1 = x => Math.round(x * 10) / 10;

// 1. The grade itself. The status filter stops a second run from grading twice.
const res = db.submissions.updateOne(
  { _id: submissionId, status: { $in: ["submitted", "late"] } },
  { $set: {
      status: "graded", score: 47,
      feedback: "Late but correct solution; mind the deadline next time.",
      gradedBy: { _id: ObjectId("6718a1c2d4e5f60101000000"), fullName: "Dr. Dias Beketov" },
      gradedAt: new Date("2026-12-10T12:00:00Z")
  } }
);
print(EJSON.stringify(res, { relaxed: true }));

if (res.modifiedCount === 1) {
  const s = db.submissions.findOne({ _id: submissionId });
  // 2. Dashboard card: one more graded work, new average, newest 5 grades.
  const graded = db.submissions.find(
    { "student._id": s.student._id, "course._id": s.course._id, status: "graded" }).toArray();
  const earned = graded.reduce((sum, g) => sum + g.score, 0);
  const possible = graded.reduce((sum, g) => sum + g.assignment.maxPoints, 0);
  const total = db.assignments.countDocuments({ "course._id": s.course._id });
  db.enrollments.updateOne(
    { "student._id": s.student._id, "course._id": s.course._id },
    { $inc: { completedAssignments: 1 },
      $set: { currentGrade: round1(100 * earned / possible), progressPct: Math.round(100 * graded.length / total) },
      $push: { recentGrades: {
        $each: [{ assignmentId: s.assignment._id, title: s.assignment.title, score: s.score,
                  maxPoints: s.assignment.maxPoints, submittedAt: s.submittedAt }],
        $sort: { submittedAt: -1 }, $slice: 5 } } }
  );
  // 3. Assignment statistics.
  const avg = db.submissions.aggregate([
    { $match: { "assignment._id": s.assignment._id, status: "graded" } },
    { $group: { _id: null, avgScore: { $avg: "$score" } } }
  ]).next().avgScore;
  db.assignments.updateOne({ _id: s.assignment._id }, { $set: { "stats.avgScore": round1(avg) } });

  print(EJSON.stringify(db.enrollments.findOne(
    { "student._id": s.student._id, "course._id": s.course._id },
    { _id: 0, "student.fullName": 1, currentGrade: 1, progressPct: 1, completedAssignments: 1,
      "recentGrades.title": 1, "recentGrades.score": 1 }), { relaxed: true }));
  print(EJSON.stringify(db.assignments.findOne({ _id: s.assignment._id }, { _id: 0, title: 1, stats: 1 }), { relaxed: true }));
}
