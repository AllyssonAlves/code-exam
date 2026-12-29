import defaultCatalog from '../data/exams.json';
import defaultStudentsData from '../data/students.json';
import {
  APP_CONFIG,
  SUBMIT_WEBHOOK_URL,
  TEACHER_DEFAULT_EMAIL,
  TEACHER_DEFAULT_PASSWORD_HASH,
} from '../config';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignora erros de cota
  }
}

export function loadCatalog() {
  const stored = readJson(APP_CONFIG.catalogStorageKey, null);
  if (stored && Array.isArray(stored.years) && Array.isArray(stored.exams)) {
    return stored;
  }
  return {
    years: defaultCatalog.years ?? [],
    exams: (defaultCatalog.exams ?? []).map((exam) => ({
      published: true,
      ...exam,
    })),
  };
}

export function saveCatalog(catalog) {
  writeJson(APP_CONFIG.catalogStorageKey, catalog);
}

export function resetCatalogToDefault() {
  writeJson(APP_CONFIG.catalogStorageKey, null);
  return loadCatalog();
}

export function loadStudents() {
  const stored = readJson(APP_CONFIG.studentsStorageKey, null);
  if (Array.isArray(stored)) {
    return stored;
  }
  return defaultStudentsData.students ?? [];
}

export function saveStudents(students) {
  writeJson(APP_CONFIG.studentsStorageKey, students);
}

export function resetStudentsToDefault() {
  writeJson(APP_CONFIG.studentsStorageKey, null);
  return loadStudents();
}

export function loadSettings() {
  const defaults = {
    allowedEmailDomain: '',
    webhookUrl: SUBMIT_WEBHOOK_URL,
    teacherEmail: TEACHER_DEFAULT_EMAIL,
    teacherPasswordHash: TEACHER_DEFAULT_PASSWORD_HASH,
  };
  const stored = readJson(APP_CONFIG.settingsStorageKey, null);
  if (!stored) return defaults;
  return {
    ...defaults,
    ...stored,
    webhookUrl: (stored.webhookUrl || '').trim() || SUBMIT_WEBHOOK_URL,
  };
}

export function saveSettings(settings) {
  writeJson(APP_CONFIG.settingsStorageKey, settings);
}

export function loadAuthenticatedStudent() {
  return readJson(APP_CONFIG.studentAuthStorageKey, null);
}

export function saveAuthenticatedStudent(student) {
  writeJson(APP_CONFIG.studentAuthStorageKey, student);
}

export function loadSubmissions() {
  const stored = readJson(APP_CONFIG.submissionsStorageKey, null);
  return stored && typeof stored === 'object' ? stored : {};
}

export function saveStudentSubmission(studentEmail, examId, submissionSummary) {
  const emailKey = (studentEmail ?? '').trim().toLowerCase();
  if (!emailKey || !examId) return loadSubmissions();
  const current = loadSubmissions();
  const next = {
    ...current,
    [emailKey]: {
      ...(current[emailKey] ?? {}),
      [examId]: submissionSummary,
    },
  };
  writeJson(APP_CONFIG.submissionsStorageKey, next);
  return next;
}

export function clearStudentSubmissions(studentEmail) {
  const emailKey = (studentEmail ?? '').trim().toLowerCase();
  const current = loadSubmissions();
  if (!emailKey || !current[emailKey]) return current;
  const next = { ...current };
  delete next[emailKey];
  writeJson(APP_CONFIG.submissionsStorageKey, next);
  return next;
}

export function loadResultsLog() {
  const stored = readJson(APP_CONFIG.resultsLogStorageKey, null);
  return Array.isArray(stored) ? stored : [];
}

export function appendResultLog(record) {
  const current = loadResultsLog();
  const idx = current.findIndex((r) => r.recordId === record.recordId);
  const next =
    idx >= 0
      ? current.map((r, i) => (i === idx ? record : r))
      : [record, ...current];
  writeJson(APP_CONFIG.resultsLogStorageKey, next);
  return next;
}

export function saveResultsLog(records) {
  writeJson(APP_CONFIG.resultsLogStorageKey, records);
  return records;
}

export function downloadJsonFile(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
