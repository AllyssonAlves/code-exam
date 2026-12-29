/**
 * Utilitário de integração com a Planilha Mestra (Google Apps Script Web App) ou API REST.
 * Usa Content-Type text/plain;charset=utf-8 no POST para evitar bloqueio de CORS preflight no Apps Script.
 */

function isAppsScriptUrl(url) {
  return /script\.google\.com|script\.googleusercontent\.com/i.test(url || '');
}

export async function pingWebhook(url) {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) {
    return { ok: false, error: 'Nenhuma URL configurada.' };
  }

  try {
    const separator = cleanUrl.includes('?') ? '&' : '?';
    const response = await fetch(`${cleanUrl}${separator}action=ping`, {
      method: 'GET',
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    return {
      ok: Boolean(data?.ok ?? true),
      spreadsheetName: data?.spreadsheetName || 'Planilha conectada',
      hasSiteResponsesSheet: Boolean(data?.hasSiteResponsesSheet),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Falha ao conectar com o endpoint.',
    };
  }
}

export async function submitResultToWebhook(url, payload) {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) {
    return { ok: false, skipped: true };
  }

  const contentType = isAppsScriptUrl(cleanUrl)
    ? 'text/plain;charset=utf-8'
    : 'application/json';

  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: {
      'Content-Type': contentType,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  try {
    const json = await response.json();
    if (json && json.ok === false) {
      throw new Error(json.error || 'Erro retornado pela planilha.');
    }
    return { ok: true, data: json };
  } catch {
    return { ok: true };
  }
}

export async function fetchResultsFromWebhook(url) {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return [];

  const separator = cleanUrl.includes('?') ? '&' : '?';
  const response = await fetch(`${cleanUrl}${separator}action=results`, {
    method: 'GET',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await response.json();
  if (data && data.ok === false) {
    throw new Error(data.error || 'Erro ao buscar registros da planilha.');
  }
  return Array.isArray(data?.results) ? data.results : [];
}

export async function fetchStudentsFromWebhook(url) {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return [];

  const separator = cleanUrl.includes('?') ? '&' : '?';
  const response = await fetch(`${cleanUrl}${separator}action=students`, {
    method: 'GET',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await response.json();
  if (data && data.ok === false) {
    throw new Error(data.error || 'Erro ao buscar alunos da planilha.');
  }
  return Array.isArray(data?.students) ? data.students : [];
}

export async function updateGradeInWebhook(url, updatePayload) {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return { ok: false, skipped: true };

  const contentType = isAppsScriptUrl(cleanUrl)
    ? 'text/plain;charset=utf-8'
    : 'application/json';

  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: {
      'Content-Type': contentType,
    },
    body: JSON.stringify({
      action: 'update_grade',
      ...updatePayload,
    }),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json().catch(() => ({ ok: true }));
}
