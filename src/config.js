/**
 * Configurações globais do CodeExam.
 *
 * Para enviar os resultados automaticamente para um Google Apps Script (Google Sheets)
 * ou Supabase Edge Function / REST API, defina a URL abaixo.
 * Deixe como string vazia ('') para operar 100% offline com download do relatório em JSON.
 */
export const SUBMIT_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzdOALHyECNlubmKLjJ5LXI_k2pt8IdWkDfq5wEooymB73ZfFz5f33_x9fUQCN8yDJr/exec';

export const MASTER_SPREADSHEET_URL =
  'https://docs.google.com/spreadsheets/d/18bK0VXDb1a-F685ZceiJ7LbX9gMd1_RGw3EDK_Ymi4M/edit';

export const PROJECTS_SITE = {
  label: 'Prof. Allysson Alves - Projetos',
  url: 'https://sites.google.com/prof.ce.gov.br/professorallysson/projetos?authuser=3',
};

/**
 * Credenciais iniciais do Painel do Professor.
 * E-mail institucional padrão: "allyson.carvalho@prof.ce.gov.br"
 * Senha inicial padrão: "prof@codeexam"
 * Após o primeiro acesso, redefina a senha em Painel do Professor -> Turmas & Configurações
 * (ou substitua o hash SHA-256 abaixo antes de publicar).
 */
export const TEACHER_DEFAULT_EMAIL = 'allyson.carvalho@prof.ce.gov.br';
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
  resultsLogStorageKey: 'codeexam_results_log_v1',
  pyodideIndexUrl: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
};
