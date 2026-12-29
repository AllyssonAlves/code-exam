/**
 * CodeExam <-> Plan Mestra DDS BT (Google Apps Script)
 *
 * Integração dupla:
 * 1) Aba "Notas_CodeExam": log completo (inclusive texto dissertativo, código e alertas)
 *    para sincronização bidirecional com o Painel do Professor -> Notas & Entregas.
 * 2) Aba "Respostas do Site": quando a prova tiver "Código na Plan Mestra DDS BT"
 *    (ex.: LOG-1DDS-A1), grava automaticamente nas colunas A:E entre as linhas 6 e 2005
 *    sem sobrescrever as fórmulas das colunas F:J, alimentando Notas e Boletim.
 *
 * Como instalar na sua planilha:
 * 1. Abra a planilha "Plan Mestra DDS BT" no Google Planilhas.
 * 2. Acesse Extensões -> Apps Script.
 * 3. Cole todo este código no arquivo Code.gs e salve.
 * 4. Clique em Implantar -> Nova implantação -> Tipo: App da Web
 *    (ou Gerenciar implantações -> Editar -> Nova versão caso já exista).
 *    - Executar como: Eu (seu e-mail institucional)
 *    - Quem pode acessar: Qualquer pessoa
 * 5. Copie a URL gerada (/exec) e cole em SUBMIT_WEBHOOK_URL no arquivo src/config.js.
 */

const MASTER_SPREADSHEET_ID = '18bK0VXDb1a-F685ZceiJ7LbX9gMd1_RGw3EDK_Ymi4M';
const SHEET_RESULTS_NAME = 'Notas_CodeExam';
const SHEET_SITE_RESPONSES_NAME = 'Respostas do Site';
const SHEET_STUDENTS_NAME = 'CodeExam_Alunos';
const SHEET_PLAN_STUDENTS_NAME = 'Alunos';
const SITE_RESPONSES_FIRST_ROW = 6;
const SITE_RESPONSES_MAX_ROW = 2005;

const RESULTS_HEADERS = [
  'ID Registro',
  'Data/Hora Envio',
  'Série/Ano',
  'Turma',
  'Disciplina',
  'Avaliação',
  'ID Avaliação',
  'Código Plan Mestra',
  'Aluno',
  'E-mail Institucional',
  'Nota (0-10)',
  'Pontos Obtidos',
  'Pontos Totais',
  'Percentual (%)',
  'Tempo Gasto',
  'Alertas Anti-Cola',
  'Status Correção',
  'Payload JSON',
];

function getMasterSpreadsheet() {
  return (
    SpreadsheetApp.getActiveSpreadsheet() ||
    SpreadsheetApp.openById(MASTER_SPREADSHEET_ID)
  );
}

function getOrCreateResultsSheet(ss) {
  const spreadsheet = ss || getMasterSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_RESULTS_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_RESULTS_NAME);
    sheet.appendRow(RESULTS_HEADERS);
    sheet.getRange(1, 1, 1, RESULTS_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getHeaderIndexMap(sheet) {
  const lastCol = Math.max(1, sheet.getLastColumn());
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const map = {};
  for (let i = 0; i < headers.length; i += 1) {
    const key = String(headers[i] || '').trim();
    if (key) {
      map[key] = i;
    }
  }
  return map;
}

function ensureSiteResponseRowFormulas(siteSheet, targetRow) {
  const existing = siteSheet.getRange(targetRow, 6, 1, 5).getFormulas()[0];
  const needsRepair = existing.slice(0, 4).some((f) => !f);
  if (!needsRepair) return;

  const sampleFormulas = siteSheet
    .getRange(SITE_RESPONSES_FIRST_ROW, 6, 20, 5)
    .getFormulas();
  for (let i = 0; i < sampleFormulas.length; i += 1) {
    if (sampleFormulas[i][0] && sampleFormulas[i][3]) {
      const srcRow = SITE_RESPONSES_FIRST_ROW + i;
      siteSheet
        .getRange(srcRow, 6, 1, 5)
        .copyTo(
          siteSheet.getRange(targetRow, 6, 1, 5),
          SpreadsheetApp.CopyPasteType.PASTE_FORMULA,
          false
        );
      return;
    }
  }
}

function upsertSiteResponseRow(ss, opts) {
  const code = String((opts && opts.planMestraCode) || '').trim().toUpperCase();
  const email = String((opts && opts.studentEmail) || '').trim().toLowerCase();
  if (!code || !email) {
    return { syncedToSiteResponses: false, reason: 'missing_code_or_email' };
  }

  const siteSheet = ss.getSheetByName(SHEET_SITE_RESPONSES_NAME);
  if (!siteSheet) {
    return { syncedToSiteResponses: false, reason: 'sheet_not_found' };
  }

  const numRows = SITE_RESPONSES_MAX_ROW - SITE_RESPONSES_FIRST_ROW + 1;
  const rangeValues = siteSheet
    .getRange(SITE_RESPONSES_FIRST_ROW, 1, numRows, 5)
    .getValues();

  const parsedDate = opts.finishedAt ? new Date(opts.finishedAt) : new Date();
  const validDate = isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const earned = Number(opts.earnedPoints || 0);
  const total = Number(opts.totalPoints || 0);

  if (opts.allowUpdateExisting) {
    for (let i = rangeValues.length - 1; i >= 0; i -= 1) {
      const rowEmail = String(rangeValues[i][1] || '').trim().toLowerCase();
      const rowCode = String(rangeValues[i][2] || '').trim().toUpperCase();
      if (rowEmail === email && rowCode === code) {
        const targetRow = SITE_RESPONSES_FIRST_ROW + i;
        siteSheet.getRange(targetRow, 4, 1, 2).setValues([[earned, total]]);
        ensureSiteResponseRowFormulas(siteSheet, targetRow);
        return {
          syncedToSiteResponses: true,
          updatedExisting: true,
          row: targetRow,
        };
      }
    }
  }

  let emptyIndex = -1;
  for (let i = 0; i < rangeValues.length; i += 1) {
    const colA = String(rangeValues[i][0] || '').trim();
    const colB = String(rangeValues[i][1] || '').trim();
    const colC = String(rangeValues[i][2] || '').trim();
    if (!colA && !colB && !colC) {
      emptyIndex = i;
      break;
    }
  }

  const targetRow =
    emptyIndex >= 0
      ? SITE_RESPONSES_FIRST_ROW + emptyIndex
      : Math.max(SITE_RESPONSES_MAX_ROW + 1, siteSheet.getLastRow() + 1);

  siteSheet
    .getRange(targetRow, 1, 1, 5)
    .setValues([[validDate, email, code, earned, total]]);
  ensureSiteResponseRowFormulas(siteSheet, targetRow);

  return {
    syncedToSiteResponses: true,
    updatedExisting: false,
    row: targetRow,
  };
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'results';
    const ss = getMasterSpreadsheet();

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        sheetName: SHEET_RESULTS_NAME,
        hasSiteResponsesSheet: Boolean(ss.getSheetByName(SHEET_SITE_RESPONSES_NAME)),
      });
    }

    if (action === 'students') {
      const stuSheet = ss.getSheetByName(SHEET_STUDENTS_NAME);
      if (stuSheet) {
        const rows = stuSheet.getDataRange().getValues();
        if (rows.length > 1) {
          const students = rows.slice(1).map((r) => ({
            name: String(r[0] || '').trim(),
            email: String(r[1] || '').trim().toLowerCase(),
            year: String(r[2] || '').trim(),
            className: String(r[3] || '').trim(),
          }));
          return jsonResponse({ ok: true, students });
        }
      }

      const planStudentsSheet = ss.getSheetByName(SHEET_PLAN_STUDENTS_NAME);
      if (planStudentsSheet && planStudentsSheet.getLastRow() >= 6) {
        const rows = planStudentsSheet
          .getRange(6, 1, planStudentsSheet.getLastRow() - 5, 6)
          .getValues();
        const students = rows
          .filter((r) => String(r[4] || '').trim() !== '')
          .map((r) => {
            const turma = String(r[2] || '').trim();
            const yearPrefix = turma.charAt(0);
            const yearLabel =
              yearPrefix === '1' || yearPrefix === '2' || yearPrefix === '3'
                ? `${yearPrefix}º Ano`
                : '';
            return {
              registration: String(r[0] || '').trim(),
              name: String(r[1] || '').trim(),
              className: turma,
              year: yearLabel,
              email: String(r[4] || '').trim().toLowerCase(),
              active: String(r[5] || '').trim().toLowerCase() === 'ativo',
            };
          });
        return jsonResponse({ ok: true, students });
      }

      return jsonResponse({ ok: true, students: [] });
    }

    // action === 'results'
    const sheet = getOrCreateResultsSheet(ss);
    const rows = sheet.getDataRange().getValues();
    if (rows.length <= 1) {
      return jsonResponse({ ok: true, results: [] });
    }

    const col = getHeaderIndexMap(sheet);
    const payloadIdx =
      col['Payload JSON'] !== undefined ? col['Payload JSON'] : rows[0].length - 1;
    const planCodeIdx = col['Código Plan Mestra'];

    const getVal = (row, headerName, fallbackIdx) => {
      const idx = col[headerName] !== undefined ? col[headerName] : fallbackIdx;
      return idx !== undefined ? row[idx] : '';
    };

    const results = rows.slice(1).map((r) => {
      let parsedPayload = null;
      try {
        const rawJson = r[payloadIdx];
        parsedPayload = rawJson ? JSON.parse(String(rawJson)) : null;
      } catch (_) {
        parsedPayload = null;
      }

      const rawSubmitted = getVal(r, 'Data/Hora Envio', 1);
      const planCodeVal =
        planCodeIdx !== undefined
          ? String(r[planCodeIdx] || '')
          : String((parsedPayload && parsedPayload.planMestraCode) || '');

      return {
        recordId: String(getVal(r, 'ID Registro', 0) || ''),
        submittedAt: rawSubmitted ? new Date(rawSubmitted).toISOString() : '',
        year: String(getVal(r, 'Série/Ano', 2) || ''),
        studentClass: String(getVal(r, 'Turma', 3) || ''),
        subject: String(getVal(r, 'Disciplina', 4) || ''),
        examTitle: String(getVal(r, 'Avaliação', 5) || ''),
        examId: String(getVal(r, 'ID Avaliação', 6) || ''),
        planMestraCode: planCodeVal,
        examPeriod: String((parsedPayload && parsedPayload.examPeriod) || ''),
        examCategory: String((parsedPayload && parsedPayload.examCategory) || ''),
        studentName: String(getVal(r, 'Aluno', 8) || ''),
        studentEmail: String(getVal(r, 'E-mail Institucional', 9) || ''),
        grade10: Number(getVal(r, 'Nota (0-10)', 10) || 0),
        earnedPoints: Number(getVal(r, 'Pontos Obtidos', 11) || 0),
        totalPoints: Number(getVal(r, 'Pontos Totais', 12) || 0),
        percentage: Number(getVal(r, 'Percentual (%)', 13) || 0),
        timeSpentFormatted: String(getVal(r, 'Tempo Gasto', 14) || ''),
        tabSwitchCount: Number(getVal(r, 'Alertas Anti-Cola', 15) || 0),
        correctionStatus: String(getVal(r, 'Status Correção', 16) || 'Corrigida'),
        payload: parsedPayload,
      };
    });

    return jsonResponse({ ok: true, results });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const data = JSON.parse(raw);
    const ss = getMasterSpreadsheet();
    const sheet = getOrCreateResultsSheet(ss);
    const col = getHeaderIndexMap(sheet);

    // Atualização de nota após correção dissertativa no Painel do Professor
    if (data.action === 'update_grade' && data.recordId) {
      const rows = sheet.getDataRange().getValues();
      const idIdx = col['ID Registro'] !== undefined ? col['ID Registro'] : 0;

      for (let i = 1; i < rows.length; i += 1) {
        if (String(rows[i][idIdx]) === String(data.recordId)) {
          const rowIndex = i + 1;
          const setByHeader = (headerName, value) => {
            if (col[headerName] !== undefined) {
              sheet.getRange(rowIndex, col[headerName] + 1).setValue(value);
            }
          };

          setByHeader('Nota (0-10)', Number(data.grade10 || 0));
          setByHeader('Pontos Obtidos', Number(data.earnedPoints || 0));
          if (data.totalPoints !== undefined) {
            setByHeader('Pontos Totais', Number(data.totalPoints || 0));
          }
          setByHeader('Percentual (%)', Number(data.percentage || 0));
          setByHeader('Status Correção', 'Corrigida');
          if (data.payload) {
            setByHeader('Payload JSON', JSON.stringify(data.payload));
          }

          const targetEmail =
            data.studentEmail ||
            (col['E-mail Institucional'] !== undefined
              ? rows[i][col['E-mail Institucional']]
              : '');
          const targetPlanCode =
            data.planMestraCode ||
            (col['Código Plan Mestra'] !== undefined
              ? rows[i][col['Código Plan Mestra']]
              : '') ||
            (data.payload && data.payload.planMestraCode) ||
            '';
          const targetTotal =
            data.totalPoints !== undefined
              ? Number(data.totalPoints || 0)
              : Number(
                  col['Pontos Totais'] !== undefined
                    ? rows[i][col['Pontos Totais']]
                    : 0
                );
          const targetDate =
            data.finishedAt ||
            (col['Data/Hora Envio'] !== undefined
              ? rows[i][col['Data/Hora Envio']]
              : '');

          const isQualSum = Boolean(
            data.sumWithQualitative ||
              (data.payload && data.payload.score && data.payload.score.sumWithQualitative)
          );
          const qualEarned =
            data.finalQualitativeGrade !== undefined && data.finalQualitativeGrade !== null
              ? Number(data.finalQualitativeGrade)
              : isQualSum &&
                  data.qualitativeContribution !== undefined &&
                  data.qualitativeContribution !== null
                ? Number(data.qualitativeContribution)
                : Number(data.earnedPoints || 0);
          const qualTotal =
            isQualSum ||
            (data.finalQualitativeGrade !== undefined && data.finalQualitativeGrade !== null)
              ? 10
              : targetTotal;

          const siteRes = upsertSiteResponseRow(ss, {
            finishedAt: targetDate,
            studentEmail: targetEmail,
            planMestraCode: targetPlanCode,
            earnedPoints: qualEarned,
            totalPoints: qualTotal,
            allowUpdateExisting: true,
          });

          return jsonResponse({
            ok: true,
            updated: true,
            recordId: data.recordId,
            syncedToSiteResponses: siteRes.syncedToSiteResponses,
            siteResponseRow: siteRes.row || null,
          });
        }
      }
      return jsonResponse({ ok: false, error: 'Registro não encontrado para atualização.' });
    }

    // Novo envio de prova / atividade
    const recordId =
      data.recordId ||
      (data.examId || 'exam') +
        '__' +
        (data.studentEmail || data.studentName || 'aluno') +
        '__' +
        (data.finishedAt || new Date().toISOString());

    const hasManual =
      Boolean(data.score && data.score.hasManualQuestions) ||
      (Array.isArray(data.questions) &&
        data.questions.some((q) => q.manualGradingPending));

    const statusText = hasManual ? 'Aguardando correção' : 'Corrigida';
    const score = data.score || {};
    const antiCheat = data.antiCheat || {};
    const planMestraCode = String(data.planMestraCode || '').trim().toUpperCase();

    const valueByHeader = {
      'ID Registro': recordId,
      'Data/Hora Envio': data.finishedAt || new Date().toISOString(),
      'Série/Ano': data.year || data.studentYear || '',
      'Turma': data.studentClass || '',
      'Disciplina': data.subject || '',
      'Avaliação': data.examTitle || '',
      'ID Avaliação': data.examId || '',
      'Código Plan Mestra': planMestraCode,
      'Aluno': data.studentName || '',
      'E-mail Institucional': data.studentEmail || '',
      'Nota (0-10)': Number(score.grade10 || 0),
      'Pontos Obtidos': Number(score.earnedPoints || 0),
      'Pontos Totais': Number(score.totalPoints || 0),
      'Percentual (%)': Number(score.percentage || 0),
      'Tempo Gasto': data.timeSpentFormatted || '',
      'Alertas Anti-Cola': Number(antiCheat.tabSwitchCount || 0),
      'Status Correção': statusText,
      'Payload JSON': JSON.stringify(data),
    };

    const maxCols = Math.max(RESULTS_HEADERS.length, sheet.getLastColumn());
    const newRow = new Array(maxCols).fill('');
    Object.keys(valueByHeader).forEach((header) => {
      if (col[header] !== undefined) {
        newRow[col[header]] = valueByHeader[header];
      }
    });
    sheet.appendRow(newRow);

    const isQualSumNew = Boolean(score.sumWithQualitative);
    const siteEarnedNew =
      isQualSumNew && score.qualitativeContribution !== null && score.qualitativeContribution !== undefined
        ? Number(score.qualitativeContribution)
        : Number(score.earnedPoints || 0);
    const siteTotalNew = isQualSumNew ? 10 : Number(score.totalPoints || 0);

    const siteRes = upsertSiteResponseRow(ss, {
      finishedAt: data.finishedAt,
      studentEmail: data.studentEmail,
      planMestraCode: planMestraCode,
      earnedPoints: siteEarnedNew,
      totalPoints: siteTotalNew,
      allowUpdateExisting: false,
    });

    return jsonResponse({
      ok: true,
      recordId,
      syncedToSiteResponses: siteRes.syncedToSiteResponses,
      siteResponseRow: siteRes.row || null,
      siteResponseReason: siteRes.reason || null,
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  } finally {
    lock.releaseLock();
  }
}
