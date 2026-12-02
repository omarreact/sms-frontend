/**
 * Institution Operations Utilities
 * - Bangladesh Sun–Thu / Sat–Thu Weekly Routine Parser & Conflict Detector
 * - CSV Export & Bulk Import Parser (Students, Teachers, Marks)
 * - JSON Tenant Backup Exporter & Validator
 */

export const ROUTINE_DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"];

const DAY_ALIASES = {
  sat: "Sat",
  saturday: "Sat",
  sun: "Sun",
  sunday: "Sun",
  mon: "Mon",
  monday: "Mon",
  tue: "Tue",
  tuesday: "Tue",
  wed: "Wed",
  wednesday: "Wed",
  thu: "Thu",
  thursday: "Thu",
};

const parseTimeToMinutes = (timeStr = "") => {
  const cleaned = String(timeStr).trim().toUpperCase();
  const match = cleaned.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridian = match[3];
  if (meridian === "PM" && hours < 12) hours += 12;
  if (meridian === "AM" && hours === 12) hours = 0;
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
};

const expandDayToken = (token = "") => {
  const normalized = token.trim().toLowerCase();
  if (!normalized) return [];
  if (normalized.includes("-")) {
    const [startRaw, endRaw] = normalized.split("-").map((s) => DAY_ALIASES[s.trim()]);
    const startIdx = ROUTINE_DAYS.indexOf(startRaw);
    const endIdx = ROUTINE_DAYS.indexOf(endRaw);
    if (startIdx >= 0 && endIdx >= startIdx) {
      return ROUTINE_DAYS.slice(startIdx, endIdx + 1);
    }
  }
  const single = DAY_ALIASES[normalized];
  return single ? [single] : [];
};

/**
 * Parses schedule strings like "Sun/Tue 09:30-11:00" or "Sun-Thu 08:00-08:45"
 */
export const parseScheduleString = (scheduleStr = "") => {
  const raw = String(scheduleStr || "").trim();
  if (!raw) return [];

  const timeMatch = raw.match(/(\d{1,2}:\d{2}(?:\s*[AP]M)?)\s*-\s*(\d{1,2}:\d{2}(?:\s*[AP]M)?)/i);
  if (!timeMatch) return [];

  const startMin = parseTimeToMinutes(timeMatch[1]);
  const endMin = parseTimeToMinutes(timeMatch[2]);
  if (startMin === null || endMin === null || endMin <= startMin) return [];

  const dayPart = raw.slice(0, timeMatch.index).trim();
  const tokens = dayPart.split(/[/,&]+/).map((t) => t.trim()).filter(Boolean);
  const daysSet = new Set();
  tokens.forEach((tok) => {
    expandDayToken(tok).forEach((d) => daysSet.add(d));
  });

  const days = Array.from(daysSet);
  if (days.length === 0) return [];

  const timeLabel = `${timeMatch[1].trim()}–${timeMatch[2].trim()}`;
  return days.map((day) => ({
    day,
    startMin,
    endMin,
    timeLabel,
  }));
};

/**
 * Detects Teacher, Room, and Class/Section schedule clashes across courses.
 */
export const detectRoutineConflicts = (courses = []) => {
  const expanded = [];

  courses.forEach((course) => {
    const slots = parseScheduleString(course.schedule);
    slots.forEach((slot) => {
      expanded.push({
        ...slot,
        courseId: course.id,
        courseCode: course.courseCode,
        courseName: course.courseName,
        facultyId: course.facultyId || "",
        facultyName: course.facultyName || "",
        room: (course.room || "").trim(),
        department: course.department || "",
        semester: course.semester || "",
        section: course.section || "A",
      });
    });
  });

  const conflicts = [];
  const seenPairs = new Set();

  for (let i = 0; i < expanded.length; i += 1) {
    for (let j = i + 1; j < expanded.length; j += 1) {
      const a = expanded[i];
      const b = expanded[j];
      if (a.courseId === b.courseId || a.day !== b.day) continue;

      const overlaps = a.startMin < b.endMin && b.startMin < a.endMin;
      if (!overlaps) continue;

      const sameTeacher =
        (a.facultyId && b.facultyId && a.facultyId === b.facultyId) ||
        (!a.facultyId && !b.facultyId && a.facultyName && b.facultyName && a.facultyName === b.facultyName);
      const sameRoom =
        a.room &&
        b.room &&
        a.room.toLowerCase() !== "tba" &&
        a.room.toLowerCase() === b.room.toLowerCase();
      const sameSection =
        a.department &&
        b.department &&
        a.department === b.department &&
        a.semester === b.semester &&
        a.section === b.section;

      const pairBase = [a.courseId, b.courseId].sort().join("::") + `::${a.day}`;
      if (sameTeacher) {
        const key = `teacher::${pairBase}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          conflicts.push({
            type: "teacher",
            day: a.day,
            timeOverlap: `${a.timeLabel} vs ${b.timeLabel}`,
            courseA: a.courseCode,
            courseB: b.courseCode,
            message: `Teacher clash on ${a.day}: ${a.facultyName || a.facultyId} assigned to both ${a.courseCode} and ${b.courseCode} (${a.timeLabel})`,
          });
        }
      }
      if (sameRoom) {
        const key = `room::${pairBase}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          conflicts.push({
            type: "room",
            day: a.day,
            timeOverlap: `${a.timeLabel} vs ${b.timeLabel}`,
            courseA: a.courseCode,
            courseB: b.courseCode,
            message: `Room clash on ${a.day}: Room ${a.room} double-booked for ${a.courseCode} and ${b.courseCode}`,
          });
        }
      }
      if (sameSection) {
        const key = `section::${pairBase}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          conflicts.push({
            type: "section",
            day: a.day,
            timeOverlap: `${a.timeLabel} vs ${b.timeLabel}`,
            courseA: a.courseCode,
            courseB: b.courseCode,
            message: `Section clash on ${a.day}: ${a.department} Sec ${a.section} has overlapping ${a.courseCode} and ${b.courseCode}`,
          });
        }
      }
    }
  }

  return {
    hasConflicts: conflicts.length > 0,
    conflicts,
  };
};

export const escapeCsvCell = (value) => {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const exportRowsToCsv = (headers = [], rows = []) => {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) =>
    headers.map((h) => escapeCsvCell(Array.isArray(row) ? row[headers.indexOf(h)] : row[h])).join(",")
  );
  return [headerLine, ...bodyLines].join("\n");
};

export const parseCsvText = (csvText = "") => {
  const rows = [];
  let row = [];
  let current = "";
  let inQuotes = false;

  const text = String(csvText || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(current.trim());
      current = "";
    } else if (ch === "\n") {
      row.push(current.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.length > 0 || row.length > 0) {
    row.push(current.trim());
    if (row.some((cell) => cell !== "")) rows.push(row);
  }

  if (rows.length === 0) return { headers: [], records: [] };
  const headers = rows[0].map((h) => h.trim());
  const records = rows.slice(1).map((cells) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cells[idx] ?? "";
    });
    return obj;
  });
  return { headers, records };
};

export const CSV_TEMPLATES = {
  students:
    "name,idNumber,department,batch,email,phone,scholarshipPercent\n" +
    "Mehedi Hasan,261-0201,CSE,Batch 261,mehedi@example.edu.bd,01711223344,25\n" +
    "Anika Tabassum,261-0202,CSE,Batch 261,anika@example.edu.bd,01811223345,0",
  teachers:
    "name,idNumber,department,designation,email,phone\n" +
    "Dr. Tareq Mahmud,FAC-201,CSE,Associate Professor,tareq@example.edu.bd,01799887766",
  marks:
    "idNumber,courseCode,quiz,assignment,midterm,final,status\n" +
    "DMU-241-0101,CSE-3101,9,9,26,45,",
};

export const parseBulkImportRows = (kind, csvText, tenantId) => {
  const { headers, records } = parseCsvText(csvText);
  if (!headers.length || !records.length) {
    return { validRows: [], errors: ["CSV file has no data rows."] };
  }

  const validRows = [];
  const errors = [];

  records.forEach((rec, idx) => {
    const lineNum = idx + 2;
    if (kind === "students" || kind === "teachers") {
      if (!rec.name || !rec.idNumber || !rec.department) {
        errors.push(`Row ${lineNum}: name, idNumber, and department are required.`);
        return;
      }
      if (rec.phone && !/^01[3-9]\d{8}$/.test(rec.phone.trim())) {
        errors.push(`Row ${lineNum}: phone "${rec.phone}" must be a valid 11-digit BD mobile (01XXXXXXXXX).`);
        return;
      }
      validRows.push({
        tenantId,
        role: kind === "teachers" ? "teacher" : "student",
        name: rec.name.trim(),
        idNumber: rec.idNumber.trim(),
        department: rec.department.trim(),
        batch: rec.batch?.trim() || (kind === "students" ? "2026 Cohort" : undefined),
        designation: rec.designation?.trim() || (kind === "teachers" ? "Lecturer" : undefined),
        email: rec.email?.trim() || "",
        phone: rec.phone?.trim() || "",
        scholarshipPercent: Math.max(0, Math.min(100, Number(rec.scholarshipPercent || 0))),
        status: "Active",
      });
    } else if (kind === "marks") {
      if (!rec.idNumber || !rec.courseCode) {
        errors.push(`Row ${lineNum}: idNumber and courseCode are required.`);
        return;
      }
      validRows.push({
        idNumber: rec.idNumber.trim(),
        courseCode: rec.courseCode.trim(),
        marks: {
          quiz: Math.max(0, Math.min(10, Number(rec.quiz || 0))),
          assignment: Math.max(0, Math.min(10, Number(rec.assignment || 0))),
          midterm: Math.max(0, Math.min(30, Number(rec.midterm || 0))),
          final: Math.max(0, Math.min(50, Number(rec.final || 0))),
        },
        status: ["W", "I"].includes((rec.status || "").trim()) ? rec.status.trim() : undefined,
      });
    }
  });

  return { validRows, errors };
};

export const createTenantBackupPayload = (tenantId, state) => {
  const filterByTenant = (arr = []) => arr.filter((item) => item.tenantId === tenantId);
  const tenant = (state.tenants || []).find((t) => t.id === tenantId) || null;
  const tenantCourses = filterByTenant(state.courses);
  const courseIds = new Set(tenantCourses.map((c) => c.id));
  const obeConfigs = {};
  Object.entries(state.obeConfigs || {}).forEach(([cid, cfg]) => {
    if (courseIds.has(cid)) obeConfigs[cid] = cfg;
  });

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    tenantId,
    tenant,
    data: {
      users: filterByTenant(state.users),
      courses: tenantCourses,
      enrollments: filterByTenant(state.enrollments),
      pastGrades: filterByTenant(state.pastGrades),
      attendanceSessions: filterByTenant(state.attendanceSessions),
      attendanceWaivers: filterByTenant(state.attendanceWaivers),
      ledgerEntries: filterByTenant(state.ledgerEntries),
      admissions: filterByTenant(state.admissions),
      notices: filterByTenant(state.notices),
      leaveRequests: filterByTenant(state.leaveRequests),
      expenses: filterByTenant(state.expenses),
      auditLogs: filterByTenant(state.auditLogs),
      obeConfigs,
    },
  };
};

export const validateTenantBackupPayload = (rawInput, expectedTenantId) => {
  let parsed = rawInput;
  if (typeof rawInput === "string") {
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return { valid: false, error: "Invalid JSON syntax." };
    }
  }
  if (!parsed || typeof parsed !== "object" || !parsed.data) {
    return { valid: false, error: "Backup file is missing required data payload." };
  }
  if (expectedTenantId && parsed.tenantId && parsed.tenantId !== expectedTenantId) {
    return {
      valid: false,
      error: `Backup belongs to tenant "${parsed.tenantId}", not "${expectedTenantId}".`,
    };
  }
  const requiredArrays = ["users", "courses", "enrollments", "ledgerEntries"];
  for (const key of requiredArrays) {
    if (!Array.isArray(parsed.data[key])) {
      return { valid: false, error: `Backup payload is missing "${key}" array.` };
    }
  }
  return { valid: true, payload: parsed };
};
