/**
 * Bangladesh Academic & Grading Engine
 * Supports:
 * 1. UGC Uniform Grading System (4.00 Scale - Universities & National University)
 * 2. NCTB Grading System (5.00 Scale - HSC / Secondary & Higher Secondary Colleges)
 */

export const GRADING_SCALES = {
  UGC_4_0: "UGC_4_0",
  NCTB_5_0: "NCTB_5_0",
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

/**
 * Computes SGPA per term and cumulative CGPA across all completed/graded records.
 * Policy:
 * - CGPA = Sum(Course_Credits * Grade_Point) / Sum(Attempted_Credits)
 * - F grades are excluded from Earned Credits while factored into Attempted Credits
 *   until the course is retaken and passed (in which case the passing attempt replaces
 *   the F in cumulative GPA and adds to Earned Credits).
 */
export const computeTranscriptMetrics = (gradeRecords = [], scale = GRADING_SCALES.UGC_4_0) => {
  if (!gradeRecords.length) {
    return {
      semesters: [],
      cgpa: 0,
      earnedCredits: 0,
      attemptedCredits: 0,
      totalQualityPoints: 0,
      hasUnresolvedFailure: false,
    };
  }

  // Group chronologically by semesterOrder (ascending)
  const semesterMap = new Map();
  const sortedRecords = [...gradeRecords].sort(
    (a, b) => (a.semesterOrder || 0) - (b.semesterOrder || 0)
  );

  sortedRecords.forEach((rec) => {
    const total =
      typeof rec.totalMarks === "number"
        ? rec.totalMarks
        : calculateTotalMarks(rec.components);
    const grade = getGradeForMarks(total, scale);
    const credits = Number(rec.credits || 3);

    const enriched = {
      ...rec,
      totalMarks: total,
      letterGrade: grade.letter,
      gradePoint: grade.point,
      remark: grade.remark,
      credits,
      qualityPoints: credits * grade.point,
      isFailed: grade.letter === "F",
    };

    if (!semesterMap.has(rec.semester)) {
      semesterMap.set(rec.semester, {
        semester: rec.semester,
        semesterOrder: rec.semesterOrder || 0,
        courses: [],
      });
    }
    semesterMap.get(rec.semester).courses.push(enriched);
  });

  // Track latest effective attempt per courseCode for cumulative CGPA & retake resolution
  const latestByCourse = new Map();
  const semesters = Array.from(semesterMap.values()).map((sem) => {
    let semAttempted = 0;
    let semEarned = 0;
    let semQualityPoints = 0;

    sem.courses.forEach((c) => {
      semAttempted += c.credits;
      semQualityPoints += c.qualityPoints;
      if (!c.isFailed) {
        semEarned += c.credits;
      }

      const prev = latestByCourse.get(c.courseCode);
      // If retaken and passed (or newer attempt), replace prior F in cumulative credit calc
      if (!prev || prev.isFailed || c.gradePoint >= prev.gradePoint) {
        latestByCourse.set(c.courseCode, c);
      }
    });

    const sgpa = semAttempted > 0 ? semQualityPoints / semAttempted : 0;
    return {
      ...sem,
      sgpa: Number(sgpa.toFixed(2)),
      attemptedCredits: semAttempted,
      earnedCredits: semEarned,
      qualityPoints: Number(semQualityPoints.toFixed(2)),
    };
  });

  let cumulativeAttempted = 0;
  let cumulativeEarned = 0;
  let cumulativeQualityPoints = 0;
  let hasUnresolvedFailure = false;

  latestByCourse.forEach((course) => {
    cumulativeAttempted += course.credits;
    cumulativeQualityPoints += course.qualityPoints;
    if (!course.isFailed) {
      cumulativeEarned += course.credits;
    } else {
      hasUnresolvedFailure = true;
    }
  });

  const cgpa =
    cumulativeAttempted > 0 ? cumulativeQualityPoints / cumulativeAttempted : 0;

  return {
    semesters,
    cgpa: Number(cgpa.toFixed(2)),
    earnedCredits: cumulativeEarned,
    attemptedCredits: cumulativeAttempted,
    totalQualityPoints: Number(cumulativeQualityPoints.toFixed(2)),
    hasUnresolvedFailure,
  };
};
