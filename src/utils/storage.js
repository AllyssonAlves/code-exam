import { APP_CONFIG } from '../config';

export function loadSession() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKey);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    if (!session) {
      localStorage.removeItem(APP_CONFIG.storageKey);
      return;
    }
    localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(session));
  } catch {
    // Ignora falhas de cota ou modo privado
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(APP_CONFIG.storageKey);
  } catch {
    // Ignora
  }
}

export function loadTheme() {
  try {
    const saved = localStorage.getItem(APP_CONFIG.themeStorageKey);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(APP_CONFIG.themeStorageKey, theme);
  } catch {
    // Ignora
  }
}
