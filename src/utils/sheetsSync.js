/**
 * Utilitário de integração com a Planilha Mestra (Google Apps Script Web App) ou API REST.
 * Usa Content-Type text/plain;charset=utf-8 no POST para evitar bloqueio de CORS preflight no Apps Script.
 */

function isAppsScriptUrl(url) {
  return /script\.google\.com|script\.googleusercontent\.com/i.test(url || '');
}

function buildUrlWithParams(baseUrl, params) {
  const cleanUrl = (baseUrl || '').trim();
  const query = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      query.set(key, String(value).trim());
    }
  });
  const qs = query.toString();
  if (!qs) return cleanUrl;
  const separator = cleanUrl.includes('?') ? '&' : '?';
  return `${cleanUrl}${separator}${qs}`;
}

async function parseJsonBodySafe(response) {
  const rawText = await response.text();
  if (!rawText || !rawText.trim()) {
    return null;
  }
  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

export async function pingWebhook(url, adminToken = '') {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) {
    return { ok: false, error: 'Nenhuma URL configurada.' };
  }

  try {
    const endpoint = buildUrlWithParams(cleanUrl, {
      action: 'ping',
      token: adminToken,
    });
    const response = await fetch(endpoint, {
      method: 'GET',
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await parseJsonBodySafe(response);
    if (!data) {
      throw new Error('Resposta inválida do endpoint (esperado JSON).');
    }
    if (data.ok === false) {
      throw new Error(data.error || 'Erro retornado pela planilha.');
    }
    return {
      ok: true,
      spreadsheetName: data.spreadsheetName || 'Planilha conectada',
      hasSiteResponsesSheet: Boolean(data.hasSiteResponsesSheet),
      adminTokenRequired: Boolean(data.adminTokenRequired),
      adminTokenValid:
        data.adminTokenValid !== undefined ? Boolean(data.adminTokenValid) : true,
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

  const json = await parseJsonBodySafe(response);
  if (json && json.ok === false) {
    throw new Error(json.error || 'Erro retornado pela planilha.');
  }

  return { ok: true, data: json ?? null };
}

export async function fetchResultsFromWebhook(url, adminToken = '') {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return [];

  const endpoint = buildUrlWithParams(cleanUrl, {
    action: 'results',
    token: adminToken,
  });
  const response = await fetch(endpoint, {
    method: 'GET',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await parseJsonBodySafe(response);
  if (!data) {
    throw new Error('Resposta inválida da planilha ao buscar resultados.');
  }
  if (data.ok === false) {
    throw new Error(data.error || 'Erro ao buscar registros da planilha.');
  }
  return Array.isArray(data.results) ? data.results : [];
}

export async function fetchStudentsFromWebhook(url, adminToken = '') {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return [];

  const endpoint = buildUrlWithParams(cleanUrl, {
    action: 'students',
    token: adminToken,
  });
  const response = await fetch(endpoint, {
    method: 'GET',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await parseJsonBodySafe(response);
  if (!data) {
    throw new Error('Resposta inválida da planilha ao buscar alunos.');
  }
  if (data.ok === false) {
    throw new Error(data.error || 'Erro ao buscar alunos da planilha.');
  }
  return Array.isArray(data.students) ? data.students : [];
}

export async function updateGradeInWebhook(url, updatePayload, adminToken = '') {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return { ok: false, skipped: true };

  const contentType = isAppsScriptUrl(cleanUrl)
    ? 'text/plain;charset=utf-8'
    : 'application/json';

  const cleanToken = (adminToken || '').trim();
  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: {
      'Content-Type': contentType,
    },
    body: JSON.stringify({
      action: 'update_grade',
      ...(cleanToken ? { adminToken: cleanToken } : {}),
      ...updatePayload,
    }),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const json = await parseJsonBodySafe(response);
  if (json && json.ok === false) {
    throw new Error(json.error || 'Erro ao atualizar nota na planilha.');
  }

  return json ?? { ok: true };
}

export async function fetchStudentSubmissionsFromWebhook(url, studentEmail) {
  const cleanUrl = (url || '').trim();
  const cleanEmail = (studentEmail || '').trim().toLowerCase();
  if (!cleanUrl || !cleanEmail) return {};

  const endpoint = buildUrlWithParams(cleanUrl, {
    action: 'student_submissions',
    email: cleanEmail,
  });
  const response = await fetch(endpoint, {
    method: 'GET',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await parseJsonBodySafe(response);
  if (!data || data.ok === false) {
    return {};
  }
  return data.submissions && typeof data.submissions === 'object' ? data.submissions : {};
}

export async function fetchPlanCodesFromWebhook(url, adminToken = '') {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return [];

  const endpoint = buildUrlWithParams(cleanUrl, {
    action: 'plan_codes',
    token: adminToken,
  });
  const response = await fetch(endpoint, {
    method: 'GET',
  });
  if (!response.ok) {
    return [];
  }
  const data = await parseJsonBodySafe(response);
  if (!data || data.ok === false || !Array.isArray(data.codes)) {
    return [];
  }
  return data.codes;
}
