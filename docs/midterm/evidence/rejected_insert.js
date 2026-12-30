// Rejected insert #1: six embedded announcements violate maxItems: 5
try {
  db.courses.insertOne({
    code: "CS-999", title: "Distributed Systems Seminar", department: "Computer Science",
    semester: "2026-Fall", credits: 4, status: "published",
    instructor: { _id: ObjectId("6718a1c2d4e5f60101000000"), fullName: "Dr. Dias Beketov", title: "Professor" },
    announcements: [1,2,3,4,5,6].map(i => ({ _id: new ObjectId(), title: "Announcement " + i,
      body: "Body of announcement " + i, publishedAt: new Date("2026-11-0" + i + "T09:00:00Z") })),
    enrolledCount: 0, ratingAvg: 0, ratingCount: 0, updatedAt: new Date(), schemaVersion: 1
  });
  print("UNEXPECTED: insert succeeded");
} catch (e) {
  print("REJECTED INSERT 1: " + e.message);
  print(JSON.stringify(e.errInfo, null, 1));
}

// Rejected insert #2: an enrollment with a grade above 100 and an invalid status
try {
  db.enrollments.insertOne({
    student: { _id: ObjectId("6718a1c2d4e5f60200000000"), studentNo: "STU-2024-00101", fullName: "Dias Nurgaliyev" },
    course: { _id: ObjectId("6718a1c2d4e5f60103000000"), code: "CS-101", title: "Database Systems" },
    semester: "2026-Fall", status: "enrolled", currentGrade: 120, progressPct: 50,
    completedAssignments: 2, recentGrades: [], enrolledAt: new Date()
  });
  print("UNEXPECTED: insert succeeded");
} catch (e) {
  print("REJECTED INSERT 2: " + e.message);
  print(JSON.stringify(e.errInfo, null, 1));
}
