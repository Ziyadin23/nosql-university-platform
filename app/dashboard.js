// Read query from the application — workload operation 1: student dashboard.
// One find on enrollments: the student name, course title, progress and latest
// grades are all stored in the enrollment, so no second query is needed.
// Usage: npm run dashboard            (student STU-2023-00101)
//        npm run dashboard -- <studentObjectId>
const { ObjectId } = require("mongodb");
const { connect } = require("./db");

const DEFAULT_STUDENT_ID = "6718a1c2d4e5f60102000000"; // in the real app: from the login session

function printDashboard(enrollments) {
  if (enrollments.length === 0) {
    console.log("No active courses.");
    return;
  }
  const { fullName, studentNo } = enrollments[0].student;
  console.log(`Dashboard for ${fullName} (${studentNo})`);
  console.log("-".repeat(96));
  for (const e of enrollments) {
    const latest = e.recentGrades[0];
    const latestText = latest ? `${latest.score}/${latest.maxPoints} ${latest.title}` : "no grades yet";
    console.log(
      `${e.course.code.padEnd(9)} ${e.course.title.slice(0, 34).padEnd(35)} ` +
      `progress ${String(e.progressPct).padStart(3)}%  grade ${String(e.currentGrade).padStart(5)}  latest: ${latestText}`
    );
  }
}

async function main() {
  const studentId = new ObjectId(process.argv[2] || DEFAULT_STUDENT_ID);
  const { client, db } = await connect();
  try {
    const enrollments = await db.collection("enrollments")
      .find({ "student._id": studentId, status: "active" })
      .project({ _id: 0, student: 1, course: 1, progressPct: 1, currentGrade: 1, recentGrades: 1 })
      .sort({ currentGrade: -1 })
      .toArray();

    printDashboard(enrollments);
    console.log(`\n${enrollments.length} active enrollment document(s) read with one query.`);
  } finally {
    await client.close();
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
