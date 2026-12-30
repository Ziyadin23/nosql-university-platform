// Read query from the application — workload operation 1: student dashboard.
// Usage: npm run dashboard            (uses student STU-2025-00101)
//        npm run dashboard -- <studentObjectId>
const { connect } = require("./db");

function printDashboard(student, enrollments) {
  console.log(`Dashboard for ${student.fullName} (${student.studentNo}, group ${student.group})`);
  console.log("-".repeat(96));
  if (enrollments.length === 0) {
    console.log("No active courses.");
    return;
  }
  for (const e of enrollments) {
    const latest = e.recentGrades && e.recentGrades.length ? e.recentGrades[0] : null;
    const latestText = latest ? `${latest.score}/${latest.maxPoints} ${latest.title}` : "no grades yet";
    console.log(
      `${e.course.code.padEnd(9)} ${e.course.title.slice(0, 34).padEnd(35)} ` +
      `progress ${String(e.progressPct).padStart(3)}%  grade ${String(e.currentGrade).padStart(5)}  latest: ${latestText}`
    );
  }
}

async function main() {
  const { client, db } = await connect();
  try {
    let student;
    if (process.argv[2]) {
      const { ObjectId } = require("mongodb");
      student = await db.collection("students").findOne({ _id: new ObjectId(process.argv[2]) });
    } else {
      student = await db.collection("students").findOne({ studentNo: "STU-2025-00101" });
    }
    if (!student) throw new Error("Student not found");

    // The dashboard read: one indexed find on enrollments, no $lookup.
    const enrollments = await db.collection("enrollments")
      .find({ "student._id": student._id, status: "active" })
      .project({ _id: 0, course: 1, progressPct: 1, currentGrade: 1, recentGrades: 1 })
      .sort({ currentGrade: -1 })
      .toArray();

    printDashboard(student, enrollments);
    console.log(`\n${enrollments.length} active enrollment document(s) read from MongoDB.`);
  } finally {
    await client.close();
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
