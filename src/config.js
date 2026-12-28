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

export const APP_CONFIG = {
  appName: 'CodeExam',
  storageKey: 'codeexam_session_v1',
  themeStorageKey: 'codeexam_theme',
  pyodideIndexUrl: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
};
