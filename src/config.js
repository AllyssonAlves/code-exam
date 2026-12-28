/**
 * Configurações globais do CodeExam.
 *
 * Para enviar os resultados automaticamente para um Google Apps Script (Google Sheets)
 * ou Supabase Edge Function / REST API, defina a URL abaixo.
 * Deixe como string vazia ('') para operar 100% offline com download do relatório em JSON.
 */
export const SUBMIT_WEBHOOK_URL = '';

export const PROJECTS_SITE = {
  label: 'Prof. Allysson Alves - Projetos',
  url: 'https://sites.google.com/prof.ce.gov.br/professorallysson/projetos?authuser=3',
};

/**
 * Hash SHA-256 da senha padrão do Painel do Professor.
 * Senha inicial de demonstração: "prof@codeexam"
 * Recomenda-se alterar pelo Painel do Professor (Configurações) ou atualizar o hash abaixo antes de publicar.
 */
export const TEACHER_DEFAULT_PASSWORD_HASH =
  '8f1e10198337434ed96d11b310335cf5bd044b0f6f6f092f66f7aac6154ba040';

export const APP_CONFIG = {
  appName: 'CodeExam',
  storageKey: 'codeexam_session_v1',
  themeStorageKey: 'codeexam_theme',
  catalogStorageKey: 'codeexam_catalog_v1',
  studentsStorageKey: 'codeexam_students_v1',
  settingsStorageKey: 'codeexam_settings_v1',
  studentAuthStorageKey: 'codeexam_student_auth_v1',
  submissionsStorageKey: 'codeexam_submissions_v1',
  pyodideIndexUrl: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
};
