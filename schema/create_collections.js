// =============================================================================
// University Learning Platform — Midterm schema
// Creates all collections with $jsonSchema validators and indexes.
//
// Run:   mongosh "$MONGODB_URI" --file schema/create_collections.js
// Re-running the script drops the existing collections of the database and
// recreates them empty (useful for a clean rebuild from the README).
//
// Design limits promised in Assignment 3 are enforced here:
//   courses.announcements      maxItems 5   (Subset)
//   enrollments.recentGrades   maxItems 5   (Subset)
//   submissions.attachments    maxItems 5
// Numeric fields use bsonType "number" (int/double/long/decimal are accepted);
// whole numbers (credits, year, counters, attempt) also use multipleOf: 1.
// The rule score <= assignment.maxPoints compares two fields, which $jsonSchema
// cannot do, so the submissions validator adds an $expr next to it.
// =============================================================================

const appDb = process.env.MONGODB_DB ? db.getSiblingDB(process.env.MONGODB_DB) : db;

const DEPARTMENTS = ["Computer Science", "Mathematics", "Physics", "Economics", "Humanities", "Engineering"];
const PROGRAMS = ["Software Engineering", "Computer Science", "Data Science", "Information Systems"];
const TITLES = ["Professor", "Associate Professor", "Senior Lecturer", "Lecturer", "Assistant"];
const SEMESTER_PATTERN = "^[0-9]{4}-(Fall|Spring|Summer)$";
const EMAIL_PATTERN = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$";

// Drop what exists so the script can be re-run on a dirty database as well.
appDb.getCollectionNames().forEach((name) => appDb.getCollection(name).drop());

// ---------------------------------------------------------------------------
// courses
// ---------------------------------------------------------------------------
appDb.createCollection("courses", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["code", "title", "department", "semester", "credits", "status",
                 "instructor", "enrolledCount", "ratingAvg", "ratingCount",
                 "updatedAt", "schemaVersion"],
      additionalProperties: false,
      properties: {
        _id: { bsonType: "objectId" },
        code: { bsonType: "string", pattern: "^[A-Z]{2,4}-[0-9]{3}$" },
        title: { bsonType: "string", minLength: 3, maxLength: 120 },
        department: { enum: DEPARTMENTS },
        semester: { bsonType: "string", pattern: SEMESTER_PATTERN },
        credits: { bsonType: "number", multipleOf: 1, minimum: 2, maximum: 8 },
        description: { bsonType: "string", maxLength: 1000 },
        status: { enum: ["draft", "published", "archived"] },
        instructor: {
          bsonType: "object",
          required: ["_id", "fullName", "title"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            fullName: { bsonType: "string", minLength: 3, maxLength: 100 },
            title: { enum: TITLES }
          }
        },
        announcements: {
          bsonType: "array",
          maxItems: 5,                       // Subset: last 5 only
          items: {
            bsonType: "object",
            required: ["_id", "title", "body", "publishedAt"],
            additionalProperties: false,
            properties: {
              _id: { bsonType: "objectId" },
              title: { bsonType: "string", minLength: 3, maxLength: 120 },
              body: { bsonType: "string", minLength: 1, maxLength: 2000 },
              publishedAt: { bsonType: "date" }
            }
          }
        },
        enrolledCount: { bsonType: "number", multipleOf: 1, minimum: 0 },
        ratingAvg: { bsonType: "number", minimum: 0, maximum: 5 },
        ratingCount: { bsonType: "number", multipleOf: 1, minimum: 0 },
        updatedAt: { bsonType: "date" },
        schemaVersion: { bsonType: "number", minimum: 1, maximum: 1 }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
appDb.courses.createIndex({ code: 1, semester: 1 }, { unique: true });   // the same code runs again next semester
appDb.courses.createIndex({ department: 1, semester: 1, status: 1 });
appDb.courses.createIndex({ "instructor._id": 1 });

// ---------------------------------------------------------------------------
// students
// ---------------------------------------------------------------------------
appDb.createCollection("students", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["studentNo", "fullName", "email", "program", "year", "group", "createdAt"],
      additionalProperties: false,
      properties: {
        _id: { bsonType: "objectId" },
        studentNo: { bsonType: "string", pattern: "^STU-[0-9]{4}-[0-9]{5}$" },
        fullName: { bsonType: "string", minLength: 3, maxLength: 100 },
        email: { bsonType: "string", pattern: EMAIL_PATTERN, maxLength: 120 },
        program: { enum: PROGRAMS },
        year: { bsonType: "number", multipleOf: 1, minimum: 1, maximum: 5 },
        group: { bsonType: "string", pattern: "^[A-Z]{2}-[0-9]{4}$" },
        createdAt: { bsonType: "date" }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
appDb.students.createIndex({ studentNo: 1 }, { unique: true });
appDb.students.createIndex({ email: 1 }, { unique: true });

// ---------------------------------------------------------------------------
// instructors
// ---------------------------------------------------------------------------
appDb.createCollection("instructors", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["employeeId", "fullName", "email", "department", "title"],
      additionalProperties: false,
      properties: {
        _id: { bsonType: "objectId" },
        employeeId: { bsonType: "string", pattern: "^EMP-[0-9]{4}$" },
        fullName: { bsonType: "string", minLength: 3, maxLength: 100 },
        email: { bsonType: "string", pattern: EMAIL_PATTERN, maxLength: 120 },
        department: { enum: DEPARTMENTS },
        title: { enum: TITLES },
        officeHours: { bsonType: "string", maxLength: 120 }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
appDb.instructors.createIndex({ employeeId: 1 }, { unique: true });
appDb.instructors.createIndex({ email: 1 }, { unique: true });

// ---------------------------------------------------------------------------
// assignments
// ---------------------------------------------------------------------------
appDb.createCollection("assignments", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["course", "title", "type", "maxPoints", "dueAt", "status",
                 "allowLate", "stats", "createdAt", "schemaVersion"],
      additionalProperties: false,
      properties: {
        _id: { bsonType: "objectId" },
        course: {
          bsonType: "object",
          required: ["_id", "code", "title"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            code: { bsonType: "string", pattern: "^[A-Z]{2,4}-[0-9]{3}$" },
            title: { bsonType: "string", minLength: 3, maxLength: 120 }
          }
        },
        title: { bsonType: "string", minLength: 3, maxLength: 120 },
        description: { bsonType: "string", maxLength: 2000 },
        type: { enum: ["quiz", "homework", "lab", "project", "exam", "essay"] },
        maxPoints: { bsonType: "number", multipleOf: 1, minimum: 1, maximum: 200 },
        dueAt: { bsonType: "date" },
        publishedAt: { bsonType: "date" },
        status: { enum: ["draft", "published", "closed"] },
        allowLate: { bsonType: "bool" },
        stats: {
          bsonType: "object",
          required: ["submissionCount"],
          additionalProperties: false,
          properties: {
            submissionCount: { bsonType: "number", multipleOf: 1, minimum: 0 },
            avgScore: { bsonType: "number", minimum: 0, maximum: 200 }
          }
        },
        createdAt: { bsonType: "date" },
        schemaVersion: { bsonType: "number", minimum: 1, maximum: 1 }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
appDb.assignments.createIndex({ "course._id": 1, dueAt: 1 });

// ---------------------------------------------------------------------------
// enrollments
// ---------------------------------------------------------------------------
appDb.createCollection("enrollments", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["student", "course", "semester", "status", "currentGrade",
                 "progressPct", "completedAssignments", "recentGrades", "enrolledAt"],
      additionalProperties: false,
      properties: {
        _id: { bsonType: "objectId" },
        student: {
          bsonType: "object",
          required: ["_id", "studentNo", "fullName"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            studentNo: { bsonType: "string", pattern: "^STU-[0-9]{4}-[0-9]{5}$" },
            fullName: { bsonType: "string", minLength: 3, maxLength: 100 }
          }
        },
        course: {
          bsonType: "object",
          required: ["_id", "code", "title"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            code: { bsonType: "string", pattern: "^[A-Z]{2,4}-[0-9]{3}$" },
            title: { bsonType: "string", minLength: 3, maxLength: 120 }
          }
        },
        semester: { bsonType: "string", pattern: SEMESTER_PATTERN },
        status: { enum: ["active", "completed", "dropped"] },
        currentGrade: { bsonType: "number", minimum: 0, maximum: 100 },
        progressPct: { bsonType: "number", minimum: 0, maximum: 100 },
        completedAssignments: { bsonType: "number", multipleOf: 1, minimum: 0 },
        recentGrades: {
          bsonType: "array",
          maxItems: 5,                       // Subset: last 5 grades only
          items: {
            bsonType: "object",
            required: ["assignmentId", "title", "score", "maxPoints", "submittedAt"],
            additionalProperties: false,
            properties: {
              assignmentId: { bsonType: "objectId" },
              title: { bsonType: "string", minLength: 3, maxLength: 120 },
              score: { bsonType: "number", minimum: 0, maximum: 200 },
              maxPoints: { bsonType: "number", multipleOf: 1, minimum: 1, maximum: 200 },
              submittedAt: { bsonType: "date" }
            }
          }
        },
        enrolledAt: { bsonType: "date" }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
appDb.enrollments.createIndex({ "student._id": 1, "course._id": 1 }, { unique: true });
appDb.enrollments.createIndex({ "student._id": 1, status: 1 });
appDb.enrollments.createIndex({ "course._id": 1, status: 1 });

// ---------------------------------------------------------------------------
// submissions
// ---------------------------------------------------------------------------
appDb.createCollection("submissions", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["assignment", "course", "student", "submittedAt", "status",
                 "content", "attempt", "schemaVersion"],
      additionalProperties: false,
      properties: {
        _id: { bsonType: "objectId" },
        assignment: {
          bsonType: "object",
          required: ["_id", "title", "maxPoints", "dueAt"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            title: { bsonType: "string", minLength: 3, maxLength: 120 },
            maxPoints: { bsonType: "number", multipleOf: 1, minimum: 1, maximum: 200 },
            dueAt: { bsonType: "date" }
          }
        },
        course: {
          bsonType: "object",
          required: ["_id", "code", "title"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            code: { bsonType: "string", pattern: "^[A-Z]{2,4}-[0-9]{3}$" },
            title: { bsonType: "string", minLength: 3, maxLength: 120 }
          }
        },
        student: {
          bsonType: "object",
          required: ["_id", "studentNo", "fullName"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            studentNo: { bsonType: "string", pattern: "^STU-[0-9]{4}-[0-9]{5}$" },
            fullName: { bsonType: "string", minLength: 3, maxLength: 100 }
          }
        },
        submittedAt: { bsonType: "date" },
        status: { enum: ["submitted", "late", "graded", "returned"] },
        content: { bsonType: "string", minLength: 1, maxLength: 5000 },
        attachments: {
          bsonType: "array",
          maxItems: 5,
          items: { bsonType: "string", pattern: "^https://", maxLength: 300 }
        },
        score: { bsonType: "number", minimum: 0, maximum: 200 },
        feedback: { bsonType: "string", maxLength: 1000 },
        gradedBy: {
          bsonType: "object",
          required: ["_id", "fullName"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            fullName: { bsonType: "string", minLength: 3, maxLength: 100 }
          }
        },
        gradedAt: { bsonType: "date" },
        attempt: { bsonType: "number", multipleOf: 1, minimum: 1, maximum: 3 },
        schemaVersion: { bsonType: "number", minimum: 1, maximum: 1 }
      }
    },
    // A missing score sorts below every number, so ungraded work passes.
    $expr: { $lte: ["$score", "$assignment.maxPoints"] }
  },
  validationLevel: "strict",
  validationAction: "error"
});
appDb.submissions.createIndex({ "assignment._id": 1, status: 1, submittedAt: 1 });   // grading queue, oldest first
appDb.submissions.createIndex({ "student._id": 1, submittedAt: -1 });
appDb.submissions.createIndex({ "course._id": 1, submittedAt: -1 });

// ---------------------------------------------------------------------------
// announcements
// ---------------------------------------------------------------------------
appDb.createCollection("announcements", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["course", "title", "body", "author", "publishedAt", "pinned"],
      additionalProperties: false,
      properties: {
        _id: { bsonType: "objectId" },
        course: {
          bsonType: "object",
          required: ["_id", "code"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            code: { bsonType: "string", pattern: "^[A-Z]{2,4}-[0-9]{3}$" }
          }
        },
        title: { bsonType: "string", minLength: 3, maxLength: 120 },
        body: { bsonType: "string", minLength: 1, maxLength: 2000 },
        author: {
          bsonType: "object",
          required: ["_id", "fullName"],
          additionalProperties: false,
          properties: {
            _id: { bsonType: "objectId" },
            fullName: { bsonType: "string", minLength: 3, maxLength: 100 }
          }
        },
        publishedAt: { bsonType: "date" },
        pinned: { bsonType: "bool" }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
appDb.announcements.createIndex({ "course._id": 1, publishedAt: -1 });

// Summary
print("Collections and validators created in database: " + appDb.getName());
appDb.getCollectionNames().sort().forEach((c) => print("  " + c + " (" + appDb.getCollection(c).countDocuments({}) + " docs)"));
