/**
 * OBE / IQAC Attainment Engine
 * Implements CO1-CO4 to PO1-PO12 correlation matrix (weights 0-3)
 * and assessment component CO attainment rollups.
 */

export const PROGRAM_OUTCOMES = [
  { code: "PO1", title: "Engineering / Domain Knowledge", short: "Knowledge" },
  { code: "PO2", title: "Problem Analysis", short: "Analysis" },
  { code: "PO3", title: "Design & Development of Solutions", short: "Design" },
  { code: "PO4", title: "Investigation of Complex Problems", short: "Investigation" },
  { code: "PO5", title: "Modern Tool Usage", short: "Modern Tools" },
  { code: "PO6", title: "The Professional & Society", short: "Society" },
  { code: "PO7", title: "Environment & Sustainability", short: "Sustainability" },
  { code: "PO8", title: "Professional Ethics", short: "Ethics" },
  { code: "PO9", title: "Individual & Team Work", short: "Teamwork" },
  { code: "PO10", title: "Communication", short: "Communication" },
  { code: "PO11", title: "Project Management & Finance", short: "Management" },
  { code: "PO12", title: "Lifelong Learning", short: "Lifelong Learn" },
];

export const COURSE_OUTCOMES = ["CO1", "CO2", "CO3", "CO4"];

export const ASSESSMENT_COMPONENT_MAX = {
  quiz: 10,
  assignment: 10,
  midterm: 30,
  final: 50,
};

export const CORRELATION_LABELS = {
  0: "None",
  1: "Low (1)",
  2: "Medium (2)",
  3: "High (3)",
};

/**
 * Compute CO1..CO4 attainment % for a single course based on enrolled student marks
 * and the course's assessment-to-CO mapping.
 * A student attains a CO if their weighted score across components mapped to that CO
 * is >= thresholdPercent (default 60%).
 */
export const computeCourseCOAttainment = ({
  courseId,
  enrollments = [],
  assessmentCoMap = {},
  thresholdPercent = 60,
}) => {
  const courseEnrollments = enrollments.filter((e) => e.courseId === courseId);
  const coResults = {};

  COURSE_OUTCOMES.forEach((co) => {
    const mappedComponents = Object.entries(assessmentCoMap)
      .filter(([, mappedCo]) => mappedCo === co)
      .map(([comp]) => comp);

    if (courseEnrollments.length === 0 || mappedComponents.length === 0) {
      coResults[co] = {
        co,
        attainmentPercent: 0,
        attainedCount: 0,
        totalStudents: courseEnrollments.length,
        mappedComponents,
        avgScorePercent: 0,
      };
      return;
    }

    let attainedCount = 0;
    let sumPercent = 0;

    courseEnrollments.forEach((enr) => {
      let earned = 0;
      let maxPossible = 0;
      mappedComponents.forEach((comp) => {
        earned += Number(enr.marks?.[comp] || 0);
        maxPossible += ASSESSMENT_COMPONENT_MAX[comp] || 0;
      });
      const pct = maxPossible > 0 ? (earned / maxPossible) * 100 : 0;
      sumPercent += pct;
      if (pct >= thresholdPercent) {
        attainedCount += 1;
      }
    });

    coResults[co] = {
      co,
      attainmentPercent: Number(
        ((attainedCount / courseEnrollments.length) * 100).toFixed(1)
      ),
      attainedCount,
      totalStudents: courseEnrollments.length,
      mappedComponents,
      avgScorePercent: Number((sumPercent / courseEnrollments.length).toFixed(1)),
    };
  });

  return coResults;
};

/**
 * Roll up CO attainment across selected courses into PO1..PO12 weighted averages.
 */
export const computeProgramPOAttainment = ({
  courses = [],
  enrollments = [],
  obeConfigs = {},
  thresholdPercent = 60,
  departmentFilter = "ALL",
}) => {
  const targetCourses = courses.filter((c) =>
    departmentFilter === "ALL" ? true : c.department === departmentFilter
  );

  const poAggregates = {};
  PROGRAM_OUTCOMES.forEach((po) => {
    poAggregates[po.code] = {
      code: po.code,
      title: po.title,
      short: po.short,
      weightedSum: 0,
      weightTotal: 0,
      attainment: 0,
      target: thresholdPercent,
      contributingCourses: 0,
    };
  });

  const courseBreakdowns = targetCourses.map((course) => {
    const config = obeConfigs[course.id] || {
      assessmentCoMap: {
        quiz: "CO1",
        assignment: "CO2",
        midterm: "CO3",
        final: "CO4",
      },
      coPoMatrix: {},
    };

    const coAttainment = computeCourseCOAttainment({
      courseId: course.id,
      enrollments,
      assessmentCoMap: config.assessmentCoMap,
      thresholdPercent,
    });

    const courseMatchedPos = new Set();

    COURSE_OUTCOMES.forEach((co) => {
      const coScore = coAttainment[co]?.attainmentPercent || 0;
      const coTotalStudents = coAttainment[co]?.totalStudents || 0;
      if (coTotalStudents === 0) return;

      const rowWeights = config.coPoMatrix?.[co] || {};
      PROGRAM_OUTCOMES.forEach((po) => {
        const weight = Number(rowWeights[po.code] || 0);
        if (weight > 0) {
          poAggregates[po.code].weightedSum += coScore * weight;
          poAggregates[po.code].weightTotal += weight;
          courseMatchedPos.add(po.code);
        }
      });
    });

    courseMatchedPos.forEach((poCode) => {
      poAggregates[poCode].contributingCourses += 1;
    });

    return {
      course,
      coAttainment,
      config,
    };
  });

  const poChartData = PROGRAM_OUTCOMES.map((po) => {
    const agg = poAggregates[po.code];
    const attainment =
      agg.weightTotal > 0
        ? Number((agg.weightedSum / agg.weightTotal).toFixed(1))
        : 0;
    return {
      code: po.code,
      title: po.title,
      short: po.short,
      attainment,
      target: thresholdPercent,
      status:
        agg.weightTotal === 0
          ? "Unmapped"
          : attainment >= thresholdPercent
          ? "Attained"
          : "Below Benchmark",
      contributingCourses: agg.contributingCourses,
    };
  });

  return {
    poChartData,
    courseBreakdowns,
  };
};
