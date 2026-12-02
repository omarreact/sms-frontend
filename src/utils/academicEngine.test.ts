import test from "node:test";
import assert from "node:assert/strict";
import {
  GRADING_SCALES,
  RETAKE_POLICIES,
  calculateTotalMarks,
  computeTranscriptMetrics,
  validateCourseRegistration,
  computeTabulationSheet,
} from "./academicEngine.js";

test("calculateTotalMarks supports both University (quiz/mid/final) and Board (CQ/MCQ/Practical) formats", () => {
  assert.equal(
    calculateTotalMarks({ quiz: 9, assignment: 8, midterm: 25, final: 42 }),
    84
  );
  assert.equal(
    calculateTotalMarks({ markFormat: "cq_mcq", cq: 56, mcq: 24, practical: 15 }),
    95
  );
  assert.equal(
    calculateTotalMarks({ markFormat: "cq_mcq", cq: 70, mcq: 30, practical: 25 }),
    100
  );
});

test("computeTranscriptMetrics excludes W and I grades and honors retake policies", () => {
  const records = [
    {
      id: "r1",
      semester: "Summer 2025",
      semesterOrder: 1,
      courseCode: "CSE-101",
      credits: 3,
      totalMarks: 30, // F (0.0)
    },
    {
      id: "r2",
      semester: "Summer 2025",
      semesterOrder: 1,
      courseCode: "ENG-101",
      credits: 3,
      status: "W", // Withdrawn: excluded
    },
    {
      id: "r3",
      semester: "Fall 2025",
      semesterOrder: 2,
      courseCode: "CSE-101",
      credits: 3,
      totalMarks: 80, // A+ (4.0)
    },
  ];

  const best = computeTranscriptMetrics(records, GRADING_SCALES.UGC_4_0, {
    retakePolicy: RETAKE_POLICIES.BEST_ATTEMPT,
  });
  assert.equal(best.cgpa, 4.0);
  assert.equal(best.attemptedCredits, 3);
  assert.equal(best.earnedCredits, 3);
  assert.equal(best.semesters[0].courses[1].letterGrade, "W");

  const avg = computeTranscriptMetrics(records, GRADING_SCALES.UGC_4_0, {
    retakePolicy: RETAKE_POLICIES.AVERAGE_ATTEMPT,
  });
  // Average of 30 and 80 = 55 -> B- (2.75)
  assert.equal(avg.cgpa, 2.75);
});

test("NCTB 5.00 applies Compulsory Fail rule and HSC 4th-Subject optional bonus", () => {
  const failingCompulsory = computeTranscriptMetrics(
    [
      { id: "1", semester: "HSC", semesterOrder: 1, courseCode: "PHY", credits: 1, totalMarks: 85 }, // 5.0
      { id: "2", semester: "HSC", semesterOrder: 1, courseCode: "CHM", credits: 1, totalMarks: 25 }, // F
    ],
    GRADING_SCALES.NCTB_5_0
  );
  assert.equal(failingCompulsory.cgpa, 0);
  assert.equal(failingCompulsory.hasUnresolvedFailure, true);

  const fourthSubjectBoost = computeTranscriptMetrics(
    [
      { id: "1", semester: "HSC", semesterOrder: 1, courseCode: "PHY", credits: 1, totalMarks: 72 }, // A = 4.0
      { id: "2", semester: "HSC", semesterOrder: 1, courseCode: "CHM", credits: 1, totalMarks: 72 }, // A = 4.0
      { id: "3", semester: "HSC", semesterOrder: 1, courseCode: "BIO", credits: 1, totalMarks: 85, isOptional: true }, // A+ = 5.0 -> +3.0 bonus!
    ],
    GRADING_SCALES.NCTB_5_0
  );
  // (4.0 + 4.0 + 3.0) / 2 = 5.5 -> capped at 5.00
  assert.equal(fourthSubjectBoost.cgpa, 5.0);
  assert.equal(fourthSubjectBoost.hasUnresolvedFailure, false);
});

test("validateCourseRegistration enforces prerequisite, section capacity, and credit limit", () => {
  const course = {
    id: "c2",
    courseCode: "CSE-3205",
    credits: 3,
    prerequisite: "CSE-2201",
    capacity: 1,
    section: "A",
  };
  const check = validateCourseRegistration({
    studentId: "stu-1",
    course,
    allEnrollments: [
      { id: "e-other", studentId: "stu-2", courseId: "c2", credits: 3 },
      { id: "e-1", studentId: "stu-1", courseId: "c1", credits: 16 },
    ],
    completedCodes: [],
    maxCreditsPerTerm: 18,
  });

  assert.equal(check.valid, false);
  assert.equal(check.errors.length, 3);
});

test("computeTabulationSheet ranks passing students by GPA then total marks and leaves fails unranked", () => {
  const sheet = computeTabulationSheet({
    students: [
      { id: "s1", idNumber: "01", name: "A", department: "Class 10" },
      { id: "s2", idNumber: "02", name: "B", department: "Class 10" },
      { id: "s3", idNumber: "03", name: "C", department: "Class 10" },
    ],
    courses: [
      { id: "m10", courseCode: "MATH-10", courseName: "Math", credits: 1 },
    ],
    enrollments: [
      { id: "e1", studentId: "s1", courseId: "m10", marks: { quiz: 8, assignment: 8, midterm: 24, final: 42 } }, // 82 -> 5.0
      { id: "e2", studentId: "s2", courseId: "m10", marks: { quiz: 9, assignment: 9, midterm: 27, final: 46 } }, // 91 -> 5.0
      { id: "e3", studentId: "s3", courseId: "m10", marks: { quiz: 2, assignment: 2, midterm: 5, final: 10 } }, // 19 -> F
    ],
    scale: GRADING_SCALES.NCTB_5_0,
  });

  assert.equal(sheet[0].studentId, "s2");
  assert.equal(sheet[0].meritRank, 1);
  assert.equal(sheet[1].studentId, "s1");
  assert.equal(sheet[1].meritRank, 2);
  assert.equal(sheet[2].studentId, "s3");
  assert.equal(sheet[2].passed, false);
  assert.equal(sheet[2].meritRank, null);
});
