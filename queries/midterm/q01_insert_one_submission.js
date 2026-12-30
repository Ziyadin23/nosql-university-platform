// Op 2 — Submit an assignment (insertOne).
// Business question: student STU-2023-00101 submits the essay of CS-107. The
// submission must be stored as one self-contained document (so it is never
// lost) and the assignment's submission counter grows by one.
// Run once on a freshly rebuilt database: the _id is fixed for repeatable output.
const assignmentId = ObjectId("6718a1c2d4e5f60104000034");
const submissionId = ObjectId("6718a1c2d4e5f60106ff0001");

const result = db.submissions.insertOne({
  _id: submissionId,
  assignment: {
    _id: assignmentId, title: "Reflection Essay — CS-107", maxPoints: 50,
    dueAt: new Date("2026-12-21T16:00:00Z")
  },
  course: { _id: ObjectId("6718a1c2d4e5f60103000006"), code: "CS-107", title: "Web Application Development" },
  student: { _id: ObjectId("6718a1c2d4e5f60102000000"), studentNo: "STU-2023-00101", fullName: "Aruzhan Kassenova" },
  submittedAt: new Date("2026-12-10T12:00:00Z"),
  status: "submitted",
  content: "I compare how document and relational models shape a web application and what I would change next time.",
  attachments: ["https://lms.univ.edu.kz/files/cs107/reflection/aruzhan_kassenova.pdf"],
  attempt: 1,
  schemaVersion: 1
});
print(EJSON.stringify(result, { relaxed: true }));
print(EJSON.stringify(db.assignments.updateOne(
  { _id: assignmentId },
  { $inc: { "stats.submissionCount": 1 } }
), { relaxed: true }));
print(EJSON.stringify(db.submissions.findOne(
  { _id: submissionId },
  { _id: 1, status: 1, "student.fullName": 1, submittedAt: 1 }
), { relaxed: true }));
