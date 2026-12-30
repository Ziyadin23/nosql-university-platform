// Write query from the application — workload operation 2: submit an assignment.
// Inserts one self-contained submission document and increments the assignment's
// submission counter (the derived field updated after the durable insert).
// Usage: npm run submit            (student STU-2023-00101, open assignments of CS-107)
const { connect } = require("./db");

const MAX_ATTEMPTS = 3; // the same limit as in the submissions validator

async function main() {
  const { client, db } = await connect();
  try {
    const student = await db.collection("students").findOne({ studentNo: "STU-2023-00101" });
    if (!student) throw new Error("Student not found");
    const enrollment = await db.collection("enrollments").findOne({ "student._id": student._id, "course.code": "CS-107", status: "active" });
    if (!enrollment) throw new Error("Enrollment in CS-107 not found");

    // First open assignment of the course (deadline not passed, or late work allowed)
    // where the student still has an attempt left.
    const now = new Date();
    const open = await db.collection("assignments")
      .find({ "course._id": enrollment.course._id, status: "published", $or: [{ dueAt: { $gte: now } }, { allowLate: true }] })
      .sort({ dueAt: 1 }).toArray();
    let assignment = null;
    let attempt = 0;
    for (const a of open) {
      const used = await db.collection("submissions").countDocuments({ "student._id": student._id, "assignment._id": a._id });
      if (used < MAX_ATTEMPTS) { assignment = a; attempt = used + 1; break; }
    }
    if (!assignment) throw new Error("No open assignment with attempts left in CS-107");

    const submission = {
      assignment: { _id: assignment._id, title: assignment.title, maxPoints: assignment.maxPoints, dueAt: assignment.dueAt },
      course: { _id: enrollment.course._id, code: enrollment.course.code, title: enrollment.course.title },
      student: { _id: student._id, studentNo: student.studentNo, fullName: student.fullName },
      submittedAt: now,
      status: now > assignment.dueAt ? "late" : "submitted",
      content: "Application demo submission: the analysis and the screenshots are in the attached report.",
      attachments: ["https://lms.univ.edu.kz/files/cs107/demo/application_submission.pdf"],
      attempt,
      schemaVersion: 1
    };
    const inserted = await db.collection("submissions").insertOne(submission);

    const updated = await db.collection("assignments").updateOne(
      { _id: assignment._id },
      { $inc: { "stats.submissionCount": 1 } }
    );

    console.log(`Inserted submission ${inserted.insertedId}`);
    console.log(`  assignment: ${assignment.title} (${assignment.course.code})`);
    console.log(`  student:    ${student.fullName} (${student.studentNo})`);
    console.log(`  counter:    assignment.stats.submissionCount modified=${updated.modifiedCount}`);
    console.log(`  status:     ${submission.status}, attempt ${submission.attempt}, submittedAt ${submission.submittedAt.toISOString()}`);
  } finally {
    await client.close();
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
