import defaultCatalog from '../data/exams.json';
import defaultStudentsData from '../data/students.json';
import {
  APP_CONFIG,
  SUBMIT_WEBHOOK_URL,
  TEACHER_DEFAULT_EMAIL,
  TEACHER_DEFAULT_PASSWORD_HASH,
} from '../config';

function computeFingerprint(value) {
  const str = JSON.stringify(value ?? '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

const BUNDLED_CATALOG_VERSION = computeFingerprint(defaultCatalog);
const BUNDLED_STUDENTS_VERSION = computeFingerprint(defaultStudentsData);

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

function buildBundledCatalog() {
  return {
    years: defaultCatalog.years ?? [],
    exams: (defaultCatalog.exams ?? []).map((exam) => ({
      published: true,
      ...exam,
    })),
  };
}

export function loadCatalog() {
  const stored = readJson(APP_CONFIG.catalogStorageKey, null);
  if (
    stored &&
    stored._baseVersion === BUNDLED_CATALOG_VERSION &&
    stored.data &&
    Array.isArray(stored.data.years) &&
    Array.isArray(stored.data.exams)
  ) {
    return stored.data;
  }
  // Quando o repositório é atualizado (novo deploy) ou há cache legado sem versão,
  // sincroniza automaticamente com o catálogo publicado em src/data/exams.json.
  if (stored) {
    writeJson(APP_CONFIG.catalogStorageKey, null);
  }
  return buildBundledCatalog();
}

export function saveCatalog(catalog) {
  writeJson(APP_CONFIG.catalogStorageKey, {
    _baseVersion: BUNDLED_CATALOG_VERSION,
    data: catalog,
  });
}

export function resetCatalogToDefault() {
  writeJson(APP_CONFIG.catalogStorageKey, null);
  return buildBundledCatalog();
}

export function loadStudents() {
  const stored = readJson(APP_CONFIG.studentsStorageKey, null);
  if (
    stored &&
    stored._baseVersion === BUNDLED_STUDENTS_VERSION &&
    Array.isArray(stored.data)
  ) {
    return stored.data;
  }
  // Atualiza automaticamente quando src/data/students.json mudar em novo deploy.
  if (stored) {
    writeJson(APP_CONFIG.studentsStorageKey, null);
  }
  return defaultStudentsData.students ?? [];
}

export function saveStudents(students) {
  writeJson(APP_CONFIG.studentsStorageKey, {
    _baseVersion: BUNDLED_STUDENTS_VERSION,
    data: students,
  });
}

export function resetStudentsToDefault() {
  writeJson(APP_CONFIG.studentsStorageKey, null);
  return defaultStudentsData.students ?? [];
}

export function loadSettings() {
  const defaults = {
    allowedEmailDomain: '',
    webhookUrl: SUBMIT_WEBHOOK_URL,
    adminToken: '',
    teacherEmail: TEACHER_DEFAULT_EMAIL,
    teacherPasswordHash: TEACHER_DEFAULT_PASSWORD_HASH,
  };
  const stored = readJson(APP_CONFIG.settingsStorageKey, null);
  if (!stored) return defaults;
  return {
    ...defaults,
    ...stored,
    webhookUrl: (stored.webhookUrl || '').trim() || SUBMIT_WEBHOOK_URL,
    adminToken: typeof stored.adminToken === 'string' ? stored.adminToken : '',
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

export function mergeStudentSubmissions(studentEmail, remoteByExam) {
  const emailKey = (studentEmail ?? '').trim().toLowerCase();
  if (!emailKey || !remoteByExam || typeof remoteByExam !== 'object') {
    return loadSubmissions();
  }
  const current = loadSubmissions();
  const existingForStudent = { ...(current[emailKey] ?? {}) };
  let changed = false;

  for (const [examId, remoteSub] of Object.entries(remoteByExam)) {
    if (!examId || !remoteSub) continue;
    const localSub = existingForStudent[examId];
    if (!localSub) {
      existingForStudent[examId] = remoteSub;
      changed = true;
      continue;
    }

    const remoteIsGraded = remoteSub.correctionStatus !== 'Aguardando correção';
    const localIsPending = localSub.correctionStatus === 'Aguardando correção';
    const remoteHasFeedback =
      Boolean(remoteSub.teacherFeedback) ||
      (Array.isArray(remoteSub.questionFeedbacks) && remoteSub.questionFeedbacks.length > 0);
    const remoteIsNewer =
      String(remoteSub.submittedAt || '') >= String(localSub.submittedAt || '');

    if (remoteIsNewer || (remoteIsGraded && localIsPending) || remoteHasFeedback) {
      existingForStudent[examId] = {
        ...localSub,
        ...remoteSub,
      };
      changed = true;
    }
  }

  if (!changed) return current;

  const next = {
    ...current,
    [emailKey]: existingForStudent,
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
