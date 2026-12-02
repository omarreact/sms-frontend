import test from "node:test";
import assert from "node:assert/strict";
import {
  PROGRAM_OUTCOMES,
  COURSE_OUTCOMES,
  computeCourseCOAttainment,
  computeProgramPOAttainment,
} from "./obeEngine";

test("computeCourseCOAttainment evaluates mapped assessment components against threshold", () => {
  const enrollments = [
    {
      id: "e1",
      courseId: "c-obe",
      marks: { quiz: 9, assignment: 8, midterm: 24, final: 42 },
    },
    {
      id: "e2",
      courseId: "c-obe",
      marks: { quiz: 4, assignment: 7, midterm: 15, final: 22 },
    },
  ];
  const assessmentCoMap = {
    quiz: "CO1",
    assignment: "CO2",
    midterm: "CO3",
    final: "CO4",
  };

  const result = computeCourseCOAttainment({
    courseId: "c-obe",
    enrollments,
    assessmentCoMap,
    thresholdPercent: 60,
  });

  assert.deepEqual(Object.keys(result), COURSE_OUTCOMES);
  // Student 1: 9/10=90%, Student 2: 4/10=40% -> 1/2 = 50%
  assert.equal(result.CO1.attainmentPercent, 50);
  assert.equal(result.CO1.attainedCount, 1);
  // Assignment: 80% and 70% -> both >= 60% -> 100%
  assert.equal(result.CO2.attainmentPercent, 100);
  assert.equal(result.CO2.attainedCount, 2);
  // Final: 84% and 44% -> 50%
  assert.equal(result.CO4.attainmentPercent, 50);
});

test("computeCourseCOAttainment handles zero enrollments and unmapped COs cleanly", () => {
  const result = computeCourseCOAttainment({
    courseId: "c-empty",
    enrollments: [],
    assessmentCoMap: { quiz: "CO1" },
    thresholdPercent: 60,
  });

  assert.equal(result.CO1.attainmentPercent, 0);
  assert.equal(result.CO1.totalStudents, 0);
  assert.equal(result.CO2.mappedComponents.length, 0);
});

test("computeProgramPOAttainment computes weighted PO1-PO12 rollups and respects departmentFilter", () => {
  const courses = [
    { id: "c1", courseCode: "CSE-3101", department: "CSE" },
    { id: "c2", courseCode: "EEE-2101", department: "EEE" },
  ];
  const enrollments = [
    {
      id: "e1",
      courseId: "c1",
      marks: { quiz: 9, assignment: 9, midterm: 25, final: 40 },
    },
    {
      id: "e2",
      courseId: "c2",
      marks: { quiz: 3, assignment: 3, midterm: 10, final: 15 },
    },
  ];
  const obeConfigs = {
    c1: {
      assessmentCoMap: { quiz: "CO1", assignment: "CO1", midterm: "CO2", final: "CO3" },
      coPoMatrix: {
        CO1: { PO1: 3, PO2: 2 },
        CO2: { PO1: 1, PO3: 3 },
        CO3: { PO5: 2 },
      },
    },
    c2: {
      assessmentCoMap: { quiz: "CO1", assignment: "CO2", midterm: "CO3", final: "CO4" },
      coPoMatrix: {
        CO1: { PO1: 3 },
      },
    },
  };

  const cseOnly = computeProgramPOAttainment({
    courses,
    enrollments,
    obeConfigs,
    thresholdPercent: 60,
    departmentFilter: "CSE",
  });

  assert.equal(cseOnly.courseBreakdowns.length, 1);
  assert.equal(cseOnly.poChartData.length, PROGRAM_OUTCOMES.length);
  const po1 = cseOnly.poChartData.find((p) => p.code === "PO1");
  const po12 = cseOnly.poChartData.find((p) => p.code === "PO12");
  assert.equal(po1.attainment, 100);
  assert.equal(po1.status, "Attained");
  assert.equal(po1.contributingCourses, 1);
  assert.equal(po12.status, "Unmapped");
  assert.equal(po12.attainment, 0);
});
