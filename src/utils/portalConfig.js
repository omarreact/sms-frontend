export const PORTAL_DEFINITIONS = [
  {
    slug: "university",
    tenantId: "dmu",
    mode: "University",
    route: "/university",
    accentHex: "#0F766E",
    accentHoverHex: "#0D9488",
    tintBg: "#F0FDFA",
    borderSoft: "#99F6E4",
    en: {
      title: "University Management System",
      institutionName: "Dhaka Metropolitan University",
      badge: "UGC 4.00 CGPA • OBE & IQAC",
      highlights: [
        "Credit-hour course registration & semester CGPA (4.00 scale)",
        "Outcome-Based Education (CO-PO matrix & IQAC analytics)",
        "Departmental faculty workload, admit cards & bKash/Nagad ledger",
      ],
      cta: "Enter University Portal",
    },
    bn: {
      title: "বিশ্ববিদ্যালয় ব্যবস্থাপনা সিস্টেম",
      institutionName: "ঢাকা মেট্রোপলিটন ইউনিভার্সিটি",
      badge: "ইউজিসি ৪.০০ সিজিপিএ • ওবিই ও আইকিউএসি",
      highlights: [
        "ক্রেডিট-আওয়ার কোর্স নিবন্ধন ও সেমিস্টার সিজিপিএ (৪.০০ স্কেল)",
        "আউটকাম-বেজড এডুকেশন (সিও-পিও ম্যাট্রিক্স ও আইকিউএসি বিশ্লেষণ)",
        "বিভাগীয় শিক্ষক বণ্টন, প্রবেশপত্র ও বিকাশ/নগদ আর্থিক লেজার",
      ],
      cta: "বিশ্ববিদ্যালয় পোর্টালে প্রবেশ করুন",
    },
  },
  {
    slug: "school",
    tenantId: "gmhs",
    mode: "School",
    route: "/school",
    accentHex: "#0284C7",
    accentHoverHex: "#0369A1",
    tintBg: "#F0F9FF",
    borderSoft: "#BAE6FD",
    en: {
      title: "School Management System",
      institutionName: "Greenfield Model High School",
      badge: "NCTB Class 1–10 • 5.00 GPA",
      highlights: [
        "Class, Shift (Morning/Day), & Section-based student management",
        "NCTB 5.00 GPA exam grading, merit list & report card generator",
        "Daily roll-call attendance, guardian alerts & monthly tuition fees",
      ],
      cta: "Enter School Portal",
    },
    bn: {
      title: "স্কুল ব্যবস্থাপনা সিস্টেম",
      institutionName: "গ্রিনফিল্ড মডেল হাই স্কুল",
      badge: "এনসিটিবি শ্রেণি ১–১০ • ৫.০০ জিপিএ",
      highlights: [
        "শ্রেণি, শিফট (প্রভাতী/দিবা) এবং শাখাভিত্তিক শিক্ষার্থী ব্যবস্থাপনা",
        "এনসিটিবি ৫.০০ জিপিএ গ্রেডিং, মেধাক্রম ও রিপোর্ট কার্ড তৈরি",
        "দৈনিক রোল-কল উপস্থিতি, অভিভাবক বিজ্ঞপ্তি ও মাসিক বেতন হিসাব",
      ],
      cta: "স্কুল পোর্টালে প্রবেশ করুন",
    },
  },
  {
    slug: "college",
    tenantId: "umsc",
    mode: "College",
    route: "/college",
    accentHex: "#4338CA",
    accentHoverHex: "#4F46E5",
    tintBg: "#EEF2FF",
    borderSoft: "#C7D2FE",
    en: {
      title: "College Management System",
      institutionName: "Uttara Model Science & Commerce College",
      badge: "NCTB HSC (XI–XII) & Honours • 5.00 / 4.00",
      highlights: [
        "Science, Business Studies & Humanities group stream management",
        "Board exam preparation, practical lab marks & 75% attendance gate",
        "Online admission merit pipeline, stipends & fee collection",
      ],
      cta: "Enter College Portal",
    },
    bn: {
      title: "কলেজ ব্যবস্থাপনা সিস্টেম",
      institutionName: "উত্তরা মডেল সায়েন্স অ্যান্ড কমার্স কলেজ",
      badge: "এনসিটিবি এইচএসসি (একাদশ–দ্বাদশ) • ৫.০০ / ৪.০০",
      highlights: [
        "বিজ্ঞান, ব্যবসায় শিক্ষা ও মানবিক বিভাগভিত্তিক একাডেমিক পরিচালনা",
        "বোর্ড পরীক্ষার প্রস্তুতি, ব্যবহারিক ল্যাব নম্বর ও ৭৫% উপস্থিতি শর্ত",
        "অনলাইন ভর্তি মেধা তালিকা, বৃত্তি ও টিউশন ফি সংগ্রহ",
      ],
      cta: "কলেজ পোর্টালে প্রবেশ করুন",
    },
  },
];

export const getPortalBySlug = (slug) =>
  PORTAL_DEFINITIONS.find((p) => p.slug === slug) || PORTAL_DEFINITIONS[0];

export const getPortalByTenantId = (tenantId, customTenants = []) => {
  const builtin = PORTAL_DEFINITIONS.find((p) => p.tenantId === tenantId);
  if (builtin) return builtin;

  const custom = (customTenants || []).find((t) => t.id === tenantId);
  if (custom) {
    const modeTemplate =
      PORTAL_DEFINITIONS.find((p) => p.mode === custom.mode) || PORTAL_DEFINITIONS[0];
    return {
      slug: custom.id,
      tenantId: custom.id,
      mode: custom.mode || "University",
      route: `/portal/${custom.id}`,
      accentHex: custom.accentHex || modeTemplate.accentHex,
      accentHoverHex: custom.accentHoverHex || modeTemplate.accentHoverHex,
      tintBg: custom.tintBg || modeTemplate.tintBg,
      borderSoft: custom.borderSoft || modeTemplate.borderSoft,
      isCustom: true,
      en: {
        title: `${custom.mode || "Academic"} Portal`,
        institutionName: custom.name || "Custom Institution",
        badge: custom.boardOrAuthority || modeTemplate.en.badge,
        highlights: modeTemplate.en.highlights,
        cta: `Enter ${custom.shortCode || custom.name} Portal`,
      },
      bn: {
        title: modeTemplate.bn.title,
        institutionName: custom.bengaliName || custom.name || "প্রতিষ্ঠান",
        badge: custom.boardOrAuthority || modeTemplate.bn.badge,
        highlights: modeTemplate.bn.highlights,
        cta: "পোর্টালে প্রবেশ করুন",
      },
    };
  }

  return PORTAL_DEFINITIONS[0];
};

export const getPortalDomainVocabulary = (tenantOrMode) => {
  const mode =
    typeof tenantOrMode === "string"
      ? tenantOrMode
      : tenantOrMode?.mode || "University";

  if (mode === "School") {
    return {
      portalSlug: "school",
      unitLabel: "Class",
      unitPlural: "Classes (6–10)",
      termLabel: "Term Exam",
      metricLabel: "GPA",
      termMetricLabel: "Term GPA",
      courseLabel: "Subject",
      coursePlural: "Subjects",
      creditUnitLabel: "Weight",
      creditUnitPlural: "Papers",
      attendanceTitle: "Daily Class Attendance",
      attendanceSubtitle: "Morning & Day Shift Roll-Call Attendance Sheet",
      marksCol1: "Classwork (10)",
      marksCol2: "Homework / CT (10)",
      marksCol3: "Half-Yearly (30)",
      marksCol4: "Annual Exam (50)",
      transcriptNavLabel: "Student Report Card",
      transcriptTitle: "Official Student Report Card",
      transcriptSubtitle: "NCTB 5.00 GPA Grading & Class Merit Standing",
      admitTitle: "Term Exam Admit Card",
      feeCycleLabel: "Monthly Tuition & Exam Fees",
      curriculumNavLabel: "Classes & Subjects",
      facultyNavLabel: "Teachers & Waivers",
      peopleNavLabel: "Students & Teachers",
      chartTitle: "Class Enrollment & Subject Load",
      chartSubtitle: "Active students & subjects by class level",
      gateSubtitle: "Daily attendance >= 75% & monthly tuition cleared",
    };
  }

  if (mode === "College") {
    return {
      portalSlug: "college",
      unitLabel: "Academic Group",
      unitPlural: "Academic Groups",
      termLabel: "Academic Year",
      metricLabel: "GPA",
      termMetricLabel: "Year GPA",
      courseLabel: "Subject / Practical",
      coursePlural: "Subjects & Practicals",
      creditUnitLabel: "Paper",
      creditUnitPlural: "Papers",
      attendanceTitle: "HSC Attendance & Practical Sheet",
      attendanceSubtitle: "Board Exam 75% Attendance & Lab Attendance Tracker",
      marksCol1: "Class Test (10)",
      marksCol2: "Assignment (10)",
      marksCol3: "Pre-Test / Mid (30)",
      marksCol4: "Theory + Practical Lab (50)",
      transcriptNavLabel: "Academic Transcript",
      transcriptTitle: "Official HSC Academic Transcript",
      transcriptSubtitle: "NCTB 5.00 GPA Board Preparation & Practical Lab Record",
      admitTitle: "Board / Test Exam Admit Card",
      feeCycleLabel: "Session, Lab & Board Fees",
      curriculumNavLabel: "Groups & Subjects",
      facultyNavLabel: "Lecturers & Waivers",
      peopleNavLabel: "Students & Lecturers",
      chartTitle: "Academic Group Enrollment & Subject Load",
      chartSubtitle: "Science, Business Studies & Humanities headcount",
      gateSubtitle: "Board exam eligibility (>= 75% class/lab attendance & ৳0 dues)",
    };
  }

  return {
    portalSlug: "university",
    unitLabel: "Department",
    unitPlural: "Departments",
    termLabel: "Semester",
    metricLabel: "CGPA",
    termMetricLabel: "SGPA",
    courseLabel: "Course",
    coursePlural: "Courses",
    creditUnitLabel: "Credit",
    creditUnitPlural: "Credits",
    attendanceTitle: "Interactive Attendance Sheet",
    attendanceSubtitle: "Credit-Hour Course Attendance & 75% Eligibility Tracker",
    marksCol1: "Quiz (10)",
    marksCol2: "Assign. (10)",
    marksCol3: "Midterm (30)",
    marksCol4: "Final (50)",
    transcriptNavLabel: "Academic Transcript",
    transcriptTitle: "Official Academic Transcript",
    transcriptSubtitle: "UGC 4.00 CGPA Scale & Retake Grade Resolution",
    admitTitle: "Exam Admit Card",
    feeCycleLabel: "Semester Tuition & Credit Fees",
    curriculumNavLabel: "Courses & Curriculum",
    facultyNavLabel: "Faculty & Waivers",
    peopleNavLabel: "Students & Faculty",
    chartTitle: "Departmental Enrollment & Course Load",
    chartSubtitle: "Active student headcount vs offered sections",
    gateSubtitle: "2-Step Clearance Gate: >= 75% attendance & ৳0 ledger dues",
  };
};
