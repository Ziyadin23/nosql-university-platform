// Write query from the application — workload operation 2: submit an assignment.
// Inserts one self-contained submission document and increments the assignment's
// submission counter (the derived field updated after the durable insert).
// Usage: npm run submit            (student STU-2025-00101, published essay of CS-102)
const { connect } = require("./db");

async function main() {
  const { client, db } = await connect();
  try {
    const student = await db.collection("students").findOne({ studentNo: "STU-2025-00101" });
    if (!student) throw new Error("Student not found");
    // Any published assignment of one of the student's active courses.
    const enrollment = await db.collection("enrollments").findOne({ "student._id": student._id, "course.code": "CS-102", status: "active" });
    if (!enrollment) throw new Error("Enrollment in CS-102 not found");
    const assignment = await db.collection("assignments").findOne({ "course._id": enrollment.course._id, status: "published" });
    if (!assignment) throw new Error("No published assignment found for CS-102");

    const submission = {
      assignment: { _id: assignment._id, title: assignment.title, maxPoints: assignment.maxPoints, dueAt: assignment.dueAt },
      course: { _id: enrollment.course._id, code: enrollment.course.code, title: enrollment.course.title },
      student: { _id: student._id, studentNo: student.studentNo, fullName: student.fullName },
      submittedAt: new Date(),
      status: "submitted",
      content: "Application demo submission: the analysis and the screenshots are in the attached report.",
      attachments: ["https://lms.univ.edu.kz/files/cs102/demo/application_submission.pdf"],
      attempt: 1,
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
