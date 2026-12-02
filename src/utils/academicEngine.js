/**
 * Bangladesh Academic & Grading Engine
 * Supports:
 * 1. UGC Uniform Grading System (4.00 Scale - Universities & National University)
 * 2. NCTB Grading System (5.00 Scale - HSC / Secondary & Higher Secondary Colleges)
 * 3. W (Withdrawn) & I (Incomplete) grade exclusion
 * 4. Retake Policies: best_attempt, latest_attempt, average_attempt
 * 5. NCTB Compulsory Fail Rule & HSC 4th-Subject (Optional) Bonus Rule
 * 6. Prerequisite, Section Capacity & Credit-Limit Registration Validation
 * 7. Class/Group Tabulation Sheet & Merit Rank Calculation
 */

export const GRADING_SCALES = {
  UGC_4_0: "UGC_4_0",
  NCTB_5_0: "NCTB_5_0",
};

export const RETAKE_POLICIES = {
  BEST_ATTEMPT: "best_attempt",
  LATEST_ATTEMPT: "latest_attempt",
  AVERAGE_ATTEMPT: "average_attempt",
};

export const UGC_GRADE_TABLE = [
  { min: 80, max: 100, letter: "A+", point: 4.0, remark: "Outstanding" },
  { min: 75, max: 79, letter: "A", point: 3.75, remark: "Excellent" },
  { min: 70, max: 74, letter: "A-", point: 3.5, remark: "Quite Good" },
  { min: 65, max: 69, letter: "B+", point: 3.25, remark: "Good" },
  { min: 60, max: 64, letter: "B", point: 3.0, remark: "Satisfactory" },
  { min: 55, max: 59, letter: "B-", point: 2.75, remark: "Below Satisfactory" },
  { min: 50, max: 54, letter: "C+", point: 2.5, remark: "Average" },
  { min: 45, max: 49, letter: "C", point: 2.25, remark: "Below Average" },
  { min: 40, max: 44, letter: "D", point: 2.0, remark: "Pass" },
  { min: 0, max: 39, letter: "F", point: 0.0, remark: "Fail" },
];

export const NCTB_GRADE_TABLE = [
  { min: 80, max: 100, letter: "A+", point: 5.0, remark: "Outstanding" },
  { min: 70, max: 79, letter: "A", point: 4.0, remark: "Excellent" },
  { min: 60, max: 69, letter: "A-", point: 3.5, remark: "Very Good" },
  { min: 50, max: 59, letter: "B", point: 3.0, remark: "Good" },
  { min: 40, max: 49, letter: "C", point: 2.0, remark: "Average" },
  { min: 33, max: 39, letter: "D", point: 1.0, remark: "Pass" },
  { min: 0, max: 32, letter: "F", point: 0.0, remark: "Fail" },
];

export const clampMarks = (marks) => {
  const num = Number(marks);
  if (Number.isNaN(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
};

export const calculateTotalMarks = (components = {}) => {
  const hasBoardComponents =
    components.markFormat === "cq_mcq" ||
    components.cq !== undefined ||
    components.mcq !== undefined ||
    components.practical !== undefined;

  if (hasBoardComponents) {
    const cq = Number(components.cq || 0);
    const mcq = Number(components.mcq || 0);
    const practical = Number(components.practical || 0);
    return clampMarks(cq + mcq + practical);
  }

  const quiz = Number(components.quiz || 0);
  const assignment = Number(components.assignment || 0);
  const midterm = Number(components.midterm || 0);
  const final = Number(components.final || 0);
  return clampMarks(quiz + assignment + midterm + final);
};

export const getGradeForMarks = (marks, scale = GRADING_SCALES.UGC_4_0) => {
  const score = clampMarks(marks);
  const table = scale === GRADING_SCALES.NCTB_5_0 ? NCTB_GRADE_TABLE : UGC_GRADE_TABLE;
  const matched = table.find((row) => score >= row.min && score <= row.max);
  return matched || table[table.length - 1];
};

const enrichGradeRecord = (rec, scale) => {
  const specialStatus = rec.status === "W" || rec.status === "I" ? rec.status : null;
  const total =
    typeof rec.totalMarks === "number"
      ? clampMarks(rec.totalMarks)
      : calculateTotalMarks(rec.components || rec.marks);
  const credits = Number(rec.credits || 3);
  const isOptional = Boolean(rec.isOptional || rec.isFourthSubject);

  if (specialStatus) {
    return {
      ...rec,
      totalMarks: null,
      letterGrade: specialStatus,
      gradePoint: 0,
      remark: specialStatus === "W" ? "Withdrawn" : "Incomplete",
      credits,
      qualityPoints: 0,
      isFailed: false,
      isExcludedFromGpa: true,
      isOptional,
    };
  }

  const grade = getGradeForMarks(total, scale);
  return {
    ...rec,
    totalMarks: total,
    letterGrade: grade.letter,
    gradePoint: grade.point,
    remark: grade.remark,
    credits,
    qualityPoints: credits * grade.point,
    isFailed: grade.letter === "F",
    isExcludedFromGpa: false,
    isOptional,
  };
};

/**
 * Computes SGPA / CGPA across an array of enriched courses under either UGC 4.00 or NCTB 5.00 rules.
 */
const computeGroupGpa = (courses, scale) => {
  const graded = courses.filter((c) => !c.isExcludedFromGpa);
  if (!graded.length) {
    return {
      gpa: 0,
      attemptedCredits: 0,
      earnedCredits: 0,
      qualityPoints: 0,
      hasUnresolvedFailure: false,
    };
  }

  if (scale === GRADING_SCALES.NCTB_5_0) {
    const compulsory = graded.filter((c) => !c.isOptional);
    const optional = graded.filter((c) => c.isOptional);
    const targetSubjects = compulsory.length > 0 ? compulsory : graded;

    const hasCompulsoryFail = targetSubjects.some((c) => c.isFailed);
    let attemptedCredits = 0;
    let earnedCredits = 0;
    let totalWeightedGp = 0;

    targetSubjects.forEach((c) => {
      attemptedCredits += c.credits;
      totalWeightedGp += c.gradePoint * c.credits;
      if (!c.isFailed) earnedCredits += c.credits;
    });

    // HSC / NCTB 4th Subject Bonus: GP above 2.00 boosts total GP without increasing compulsory divisor
    let bonusPoints = 0;
    optional.forEach((c) => {
      if (!c.isFailed && c.gradePoint > 2.0) {
        bonusPoints += (c.gradePoint - 2.0) * c.credits;
      }
      if (!c.isFailed) {
        earnedCredits += c.credits;
      }
    });

    const rawGpa =
      hasCompulsoryFail || attemptedCredits === 0
        ? 0
        : Math.min(5.0, (totalWeightedGp + bonusPoints) / attemptedCredits);

    return {
      gpa: Number(rawGpa.toFixed(2)),
      attemptedCredits,
      earnedCredits,
      qualityPoints: Number((totalWeightedGp + bonusPoints).toFixed(2)),
      hasUnresolvedFailure: hasCompulsoryFail,
    };
  }

  let attemptedCredits = 0;
  let earnedCredits = 0;
  let qualityPoints = 0;
  let hasUnresolvedFailure = false;

  graded.forEach((c) => {
    attemptedCredits += c.credits;
    qualityPoints += c.qualityPoints;
    if (!c.isFailed) {
      earnedCredits += c.credits;
    } else {
      hasUnresolvedFailure = true;
    }
  });

  const rawGpa = attemptedCredits > 0 ? qualityPoints / attemptedCredits : 0;
  return {
    gpa: Number(rawGpa.toFixed(2)),
    attemptedCredits,
    earnedCredits,
    qualityPoints: Number(qualityPoints.toFixed(2)),
    hasUnresolvedFailure,
  };
};

export const computeTranscriptMetrics = (
  gradeRecords = [],
  scale = GRADING_SCALES.UGC_4_0,
  options = {}
) => {
  const retakePolicy = options.retakePolicy || RETAKE_POLICIES.BEST_ATTEMPT;

  if (!gradeRecords.length) {
    return {
      semesters: [],
      cgpa: 0,
      earnedCredits: 0,
      attemptedCredits: 0,
      totalQualityPoints: 0,
      hasUnresolvedFailure: false,
      retakePolicy,
    };
  }

  const semesterMap = new Map();
  const sortedRecords = [...gradeRecords].sort(
    (a, b) => (a.semesterOrder || 0) - (b.semesterOrder || 0)
  );

  const attemptsByCourse = new Map();

  sortedRecords.forEach((rec) => {
    const enriched = enrichGradeRecord(rec, scale);

    if (!semesterMap.has(rec.semester)) {
      semesterMap.set(rec.semester, {
        semester: rec.semester,
        semesterOrder: rec.semesterOrder || 0,
        courses: [],
      });
    }
    semesterMap.get(rec.semester).courses.push(enriched);

    if (!enriched.isExcludedFromGpa) {
      const code = enriched.courseCode || enriched.courseId || enriched.id;
      if (!attemptsByCourse.has(code)) {
        attemptsByCourse.set(code, []);
      }
      attemptsByCourse.get(code).push(enriched);
    }
  });

  const semesters = Array.from(semesterMap.values()).map((sem) => {
    const summary = computeGroupGpa(sem.courses, scale);
    return {
      ...sem,
      sgpa: summary.gpa,
      attemptedCredits: summary.attemptedCredits,
      earnedCredits: summary.earnedCredits,
      qualityPoints: summary.qualityPoints,
      hasCompulsoryFailure: summary.hasUnresolvedFailure,
    };
  });

  const resolvedCourses = [];
  attemptsByCourse.forEach((attempts) => {
    if (attempts.length === 1) {
      resolvedCourses.push(attempts[0]);
      return;
    }

    if (retakePolicy === RETAKE_POLICIES.LATEST_ATTEMPT) {
      resolvedCourses.push(attempts[attempts.length - 1]);
      return;
    }

    if (retakePolicy === RETAKE_POLICIES.AVERAGE_ATTEMPT) {
      const latest = attempts[attempts.length - 1];
      const avgMarks = clampMarks(
        attempts.reduce((sum, a) => sum + a.totalMarks, 0) / attempts.length
      );
      const avgGrade = getGradeForMarks(avgMarks, scale);
      resolvedCourses.push({
        ...latest,
        totalMarks: avgMarks,
        letterGrade: avgGrade.letter,
        gradePoint: avgGrade.point,
        qualityPoints: latest.credits * avgGrade.point,
        isFailed: avgGrade.letter === "F",
      });
      return;
    }

    // Default: best_attempt (highest gradePoint, tie-broken by latest attempt)
    let best = attempts[0];
    for (let i = 1; i < attempts.length; i += 1) {
      if (attempts[i].gradePoint >= best.gradePoint) {
        best = attempts[i];
      }
    }
    resolvedCourses.push(best);
  });

  const cumulative = computeGroupGpa(resolvedCourses, scale);

  return {
    semesters,
    cgpa: cumulative.gpa,
    earnedCredits: cumulative.earnedCredits,
    attemptedCredits: cumulative.attemptedCredits,
    totalQualityPoints: cumulative.qualityPoints,
    hasUnresolvedFailure: cumulative.hasUnresolvedFailure,
    retakePolicy,
  };
};

/**
 * Validates whether a student can add a course given prerequisites, section capacity, and credit limit.
 */
export const validateCourseRegistration = ({
  studentId,
  course,
  allEnrollments = [],
  completedCodes = [],
  maxCreditsPerTerm = 18,
}) => {
  const errors = [];
  if (!course) {
    return { valid: false, errors: ["Course not found."], projectedCredits: 0 };
  }

  const studentEnrollments = allEnrollments.filter((e) => e.studentId === studentId);
  const alreadyEnrolled = studentEnrollments.some((e) => e.courseId === course.id);
  if (alreadyEnrolled) {
    errors.push(`Already enrolled in ${course.courseCode}.`);
  }

  if (
    course.prerequisite &&
    course.prerequisite !== "None" &&
    !completedCodes.includes(course.prerequisite)
  ) {
    errors.push(`Prerequisite ${course.prerequisite} has not been completed yet.`);
  }

  const capacityLimit = Number(course.capacity || 45);
  const capacityUsed = allEnrollments.filter((e) => e.courseId === course.id).length;
  if (capacityUsed >= capacityLimit) {
    errors.push(`${course.courseCode} section ${course.section || "A"} is full (${capacityUsed}/${capacityLimit}).`);
  }

  const currentCredits = studentEnrollments.reduce(
    (sum, enr) => sum + Number(enr.credits || course.credits || 3),
    0
  );
  const courseCredits = Number(course.credits || 3);
  const projectedCredits = currentCredits + (alreadyEnrolled ? 0 : courseCredits);
  const maxLimit = Number(maxCreditsPerTerm || 18);

  if (!alreadyEnrolled && projectedCredits > maxLimit) {
    errors.push(
      `Exceeds semester credit limit (${projectedCredits} > ${maxLimit} credits).`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    projectedCredits,
    capacityUsed,
    capacityLimit,
  };
};

/**
 * Generates an institutional Tabulation Sheet & Merit List for a cohort/class/department.
 */
export const computeTabulationSheet = ({
  students = [],
  enrollments = [],
  courses = [],
  scale = GRADING_SCALES.NCTB_5_0,
  departmentFilter = "",
}) => {
  const filteredStudents = departmentFilter
    ? students.filter((s) => s.department === departmentFilter)
    : students;

  const rows = filteredStudents.map((stu) => {
    const stuEnrollments = enrollments.filter((e) => e.studentId === stu.id);
    const subjects = stuEnrollments.map((enr) => {
      const course = courses.find((c) => c.id === enr.courseId);
      const enriched = enrichGradeRecord(
        {
          id: enr.id,
          courseCode: course?.courseCode || enr.courseId,
          courseName: course?.courseName || "Subject",
          credits: course?.credits || 1,
          components: enr.marks,
          status: enr.status,
          isOptional: enr.isOptional || course?.isOptional,
        },
        scale
      );
      return enriched;
    });

    const summary = computeGroupGpa(subjects, scale);
    const totalMarksSum = subjects.reduce((sum, s) => sum + (s.totalMarks || 0), 0);
    const gradedCount = subjects.filter((s) => !s.isExcludedFromGpa).length;
    const passed = gradedCount > 0 && !summary.hasUnresolvedFailure;

    return {
      studentId: stu.id,
      idNumber: stu.idNumber,
      name: stu.name,
      department: stu.department,
      batch: stu.batch || "",
      subjects,
      totalMarksSum,
      gpa: summary.gpa,
      passed,
      meritRank: null,
    };
  });

  const passingSorted = rows
    .filter((r) => r.passed)
    .sort((a, b) => {
      if (b.gpa !== a.gpa) return b.gpa - a.gpa;
      if (b.totalMarksSum !== a.totalMarksSum) return b.totalMarksSum - a.totalMarksSum;
      return String(a.idNumber || "").localeCompare(String(b.idNumber || ""));
    });

  passingSorted.forEach((row, idx) => {
    if (
      idx > 0 &&
      row.gpa === passingSorted[idx - 1].gpa &&
      row.totalMarksSum === passingSorted[idx - 1].totalMarksSum
    ) {
      row.meritRank = passingSorted[idx - 1].meritRank;
    } else {
      row.meritRank = idx + 1;
    }
  });

  return rows.sort((a, b) => {
    if (a.meritRank !== null && b.meritRank !== null) return a.meritRank - b.meritRank;
    if (a.meritRank !== null) return -1;
    if (b.meritRank !== null) return 1;
    return b.totalMarksSum - a.totalMarksSum;
  });
};
