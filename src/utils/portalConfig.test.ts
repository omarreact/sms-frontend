import test from "node:test";
import assert from "node:assert/strict";
import {
  PORTAL_DEFINITIONS,
  getPortalBySlug,
  getPortalByTenantId,
  getPortalDomainVocabulary,
} from "./portalConfig";

test("PORTAL_DEFINITIONS exposes university, school, and college portals with unique routes and tenants", () => {
  assert.equal(PORTAL_DEFINITIONS.length, 3);
  const slugs = PORTAL_DEFINITIONS.map((p) => p.slug);
  const tenants = PORTAL_DEFINITIONS.map((p) => p.tenantId);
  assert.deepEqual(slugs, ["university", "school", "college"]);
  assert.deepEqual(tenants, ["dmu", "gmhs", "umsc"]);
});

test("getPortalBySlug and getPortalByTenantId resolve matching institutional portals", () => {
  assert.equal(getPortalBySlug("school").tenantId, "gmhs");
  assert.equal(getPortalBySlug("college").tenantId, "umsc");
  assert.equal(getPortalBySlug("university").tenantId, "dmu");
  assert.equal(getPortalByTenantId("gmhs").route, "/school");
  assert.equal(getPortalByTenantId("umsc").accentHex, "#4338CA");
});

test("getPortalDomainVocabulary adapts labels cleanly across University, School, and College", () => {
  const uni = getPortalDomainVocabulary("University");
  const school = getPortalDomainVocabulary("School");
  const college = getPortalDomainVocabulary("College");

  assert.equal(uni.unitLabel, "Department");
  assert.equal(uni.metricLabel, "CGPA");
  assert.equal(school.unitLabel, "Class");
  assert.equal(school.termLabel, "Term Exam");
  assert.equal(school.transcriptNavLabel, "Student Report Card");
  assert.equal(college.unitLabel, "Academic Group");
  assert.match(college.marksCol4, /Practical Lab/);
});
