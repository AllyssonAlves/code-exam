/**
 * CodeExam <-> Plan Mestra DDS BT (Google Apps Script)
 *
 * Integração dupla:
 * 1) Aba "Notas_CodeExam": log completo (inclusive texto dissertativo, código e alertas)
 *    para sincronização bidirecional com o Painel do Professor -> Notas & Entregas,
 *    com deduplicação automática por ID Registro (idempotente contra F5/reenvios).
 * 2) Aba "Respostas do Site": quando a prova tiver "Código na Plan Mestra DDS BT"
 *    (ex.: LOG-1DDS-A1), grava automaticamente nas colunas A:E entre as linhas 6 e 2005
 *    sem sobrescrever as fórmulas das colunas F:J, alimentando Notas e Boletim.
 *
 * Segurança (recomendado):
 * - No Apps Script, abra Configurações do Projeto -> Propriedades do script e crie:
 *   * CODEEXAM_ADMIN_TOKEN = <uma senha/token secreto forte só seu>
 *     Protege leitura de alunos/resultados (action=students, action=results) e
 *     atualização manual de notas (action=update_grade). Informe esse mesmo token
 *     no Painel do Professor -> Turmas & Configurações (salvo só no seu navegador).
 *   * CODEEXAM_REQUIRE_REGISTERED_STUDENT = true (opcional)
 *     Quando "true", aceita envios apenas de e-mails presentes em Alunos / CodeExam_Alunos.
 *
 * Como instalar/atualizar na sua planilha:
 * 1. Abra a planilha "Plan Mestra DDS BT" no Google Planilhas.
 * 2. Acesse Extensões -> Apps Script.
 * 3. Selecione TODO o conteúdo de Código.gs (Ctrl+A), apague e cole este arquivo inteiro.
 * 4. Salve (Ctrl+S) e clique em Implantar -> Gerenciar implantações -> Editar -> Nova versão
 *    (ou Nova implantação -> Tipo: App da Web caso seja a primeira vez).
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
const PROP_ADMIN_TOKEN = 'CODEEXAM_ADMIN_TOKEN';
const PROP_REQUIRE_REGISTERED_STUDENT = 'CODEEXAM_REQUIRE_REGISTERED_STUDENT';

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

function getConfiguredAdminToken() {
  try {
    return String(
      PropertiesService.getScriptProperties().getProperty(PROP_ADMIN_TOKEN) || ''
    ).trim();
  } catch (err) {
    return '';
  }
}

function isStrictStudentCheckEnabled() {
  try {
    return (
      String(
        PropertiesService.getScriptProperties().getProperty(
          PROP_REQUIRE_REGISTERED_STUDENT
        ) || ''
      )
        .trim()
        .toLowerCase() === 'true'
    );
  } catch (err) {
    return false;
  }
}

function verifyAdminToken(providedToken) {
  const configured = getConfiguredAdminToken();
  if (!configured) {
    return { ok: true, required: false };
  }
  const received = String(providedToken || '').trim();
  if (received && received === configured) {
    return { ok: true, required: true };
  }
  return {
    ok: false,
    required: true,
    error:
      'Acesso não autorizado. Informe o Token Administrativo configurado no Apps Script em Turmas & Configurações.',
  };
}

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

function isStudentRegisteredInPlan(ss, studentEmail) {
  const email = String(studentEmail || '').trim().toLowerCase();
  if (!email) return false;

  const stuSheet = ss.getSheetByName(SHEET_STUDENTS_NAME);
  if (stuSheet && stuSheet.getLastRow() > 1) {
    const rows = stuSheet.getRange(2, 2, stuSheet.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < rows.length; i += 1) {
      if (String(rows[i][0] || '').trim().toLowerCase() === email) {
        return true;
      }
    }
  }

  const planStudentsSheet = ss.getSheetByName(SHEET_PLAN_STUDENTS_NAME);
  if (planStudentsSheet && planStudentsSheet.getLastRow() >= 6) {
    const rows = planStudentsSheet
      .getRange(6, 5, planStudentsSheet.getLastRow() - 5, 1)
      .getValues();
    for (let i = 0; i < rows.length; i += 1) {
      if (String(rows[i][0] || '').trim().toLowerCase() === email) {
        return true;
      }
    }
  }

  return false;
}

function findExistingRecordRow(sheet, col, recordId) {
  const target = String(recordId || '').trim();
  if (!target || sheet.getLastRow() <= 1) return -1;
  const idIdx = col['ID Registro'] !== undefined ? col['ID Registro'] : 0;
  const values = sheet
    .getRange(2, idIdx + 1, sheet.getLastRow() - 1, 1)
    .getValues();
  for (let i = 0; i < values.length; i += 1) {
    if (String(values[i][0] || '').trim() === target) {
      return i + 2; // 1-indexed sheet row
    }
  }
  return -1;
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
        if (!opts.preserveDate) {
          siteSheet.getRange(targetRow, 1).setValue(validDate);
        }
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
    const providedToken = (e && e.parameter && e.parameter.token) || '';
    const ss = getMasterSpreadsheet();

    if (action === 'ping') {
      const auth = verifyAdminToken(providedToken);
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        sheetName: SHEET_RESULTS_NAME,
        hasSiteResponsesSheet: Boolean(ss.getSheetByName(SHEET_SITE_RESPONSES_NAME)),
        adminTokenRequired: auth.required,
        adminTokenValid: auth.ok,
      });
    }

    // Resumo seguro das entregas do próprio aluno (sem expor gabaritos nem outros alunos)
    if (action === 'student_submissions') {
      const targetEmail = String((e && e.parameter && e.parameter.email) || '')
        .trim()
        .toLowerCase();
      if (!targetEmail || targetEmail.indexOf('@') === -1) {
        return jsonResponse({ ok: false, error: 'Informe um e-mail institucional válido.' });
      }

      const sheet = getOrCreateResultsSheet(ss);
      const rows = sheet.getDataRange().getValues();
      if (rows.length <= 1) {
        return jsonResponse({ ok: true, submissions: {} });
      }

      const col = getHeaderIndexMap(sheet);
      const payloadIdx =
        col['Payload JSON'] !== undefined ? col['Payload JSON'] : rows[0].length - 1;
      const getVal = (row, headerName, fallbackIdx) => {
        const idx = col[headerName] !== undefined ? col[headerName] : fallbackIdx;
        return idx !== undefined ? row[idx] : '';
      };

      const submissionsByExam = {};
      for (let i = 1; i < rows.length; i += 1) {
        const r = rows[i];
        const rowEmail = String(getVal(r, 'E-mail Institucional', 9) || '')
          .trim()
          .toLowerCase();
        if (rowEmail !== targetEmail) continue;

        const examId = String(getVal(r, 'ID Avaliação', 6) || '').trim();
        if (!examId) continue;

        let parsedPayload = null;
        try {
          const rawJson = r[payloadIdx];
          parsedPayload = rawJson ? JSON.parse(String(rawJson)) : null;
        } catch (err) {
          parsedPayload = null;
        }

        const rawSubmitted = getVal(r, 'Data/Hora Envio', 1);
        const submittedIso = rawSubmitted ? new Date(rawSubmitted).toISOString() : '';
        const existing = submissionsByExam[examId];
        if (existing && existing.submittedAt && submittedIso && existing.submittedAt > submittedIso) {
          continue;
        }

        const questionFeedbacks = [];
        if (parsedPayload && Array.isArray(parsedPayload.questions)) {
          for (let q = 0; q < parsedPayload.questions.length; q += 1) {
            const qItem = parsedPayload.questions[q];
            const fb = String((qItem && qItem.teacherFeedback) || '').trim();
            if (fb) {
              questionFeedbacks.push({
                questionId: String(qItem.questionId || ''),
                title: String(qItem.title || 'Questão ' + (q + 1)),
                feedback: fb,
                pointsEarned: Number(qItem.pointsEarned || 0),
                maxPoints: Number(qItem.maxPoints || 0),
              });
            }
          }
        }

        const scoreObj = (parsedPayload && parsedPayload.score) || {};
        submissionsByExam[examId] = {
          recordId: String(getVal(r, 'ID Registro', 0) || ''),
          examId: examId,
          planMestraCode: String(getVal(r, 'Código Plan Mestra', 7) || ''),
          submittedAt: submittedIso,
          grade10: Number(getVal(r, 'Nota (0-10)', 10) || 0),
          earnedPoints: Number(getVal(r, 'Pontos Obtidos', 11) || 0),
          totalPoints: Number(getVal(r, 'Pontos Totais', 12) || 0),
          percentage: Number(getVal(r, 'Percentual (%)', 13) || 0),
          timeSpentFormatted: String(getVal(r, 'Tempo Gasto', 14) || ''),
          correctionStatus: String(getVal(r, 'Status Correção', 16) || 'Corrigida'),
          teacherFeedback: String((parsedPayload && parsedPayload.teacherFeedback) || '').trim(),
          questionFeedbacks: questionFeedbacks,
          sumWithQualitative: Boolean(scoreObj.sumWithQualitative),
          qualitativeMaxPoints:
            scoreObj.qualitativeMaxPoints !== undefined ? scoreObj.qualitativeMaxPoints : null,
          qualitativeContribution:
            scoreObj.qualitativeContribution !== undefined
              ? scoreObj.qualitativeContribution
              : null,
          behaviorBonus:
            scoreObj.behaviorBonus !== undefined ? scoreObj.behaviorBonus : null,
          finalQualitativeGrade:
            scoreObj.finalQualitativeGrade !== undefined
              ? scoreObj.finalQualitativeGrade
              : null,
          syncedFromSheets: true,
        };
      }

      return jsonResponse({ ok: true, submissions: submissionsByExam });
    }

    const auth = verifyAdminToken(providedToken);
    if (!auth.ok) {
      return jsonResponse({
        ok: false,
        unauthorized: true,
        error: auth.error,
      });
    }

    if (action === 'plan_codes') {
      const codeSet = {};
      const codeRegex = /^[A-Z0-9]{2,6}-[A-Z0-9]{2,8}-A\d+$/i;

      const scanRangeForCodes = (targetSheet, startRow, startCol, numRows, numCols) => {
        if (!targetSheet || targetSheet.getLastRow() < startRow) return;
        const actualRows = Math.min(numRows, targetSheet.getLastRow() - startRow + 1);
        const actualCols = Math.min(numCols, Math.max(1, targetSheet.getLastColumn() - startCol + 1));
        if (actualRows <= 0 || actualCols <= 0) return;
        const vals = targetSheet.getRange(startRow, startCol, actualRows, actualCols).getValues();
        for (let r = 0; r < vals.length; r += 1) {
          for (let c = 0; c < vals[r].length; c += 1) {
            const cell = String(vals[r][c] || '').trim().toUpperCase();
            if (cell && codeRegex.test(cell)) {
              codeSet[cell] = true;
            }
          }
        }
      };

      const candidateSheets = ['Atividades', 'Avaliações', 'Avaliacoes', 'Config', 'Configurações'];
      for (let s = 0; s < candidateSheets.length; s += 1) {
        const sh = ss.getSheetByName(candidateSheets[s]);
        if (sh) scanRangeForCodes(sh, 1, 1, 300, 12);
      }

      const siteSheet = ss.getSheetByName(SHEET_SITE_RESPONSES_NAME);
      if (siteSheet) {
        scanRangeForCodes(siteSheet, SITE_RESPONSES_FIRST_ROW, 3, 500, 1);
      }

      const resSheet = ss.getSheetByName(SHEET_RESULTS_NAME);
      if (resSheet && resSheet.getLastRow() > 1) {
        const resCol = getHeaderIndexMap(resSheet);
        if (resCol['Código Plan Mestra'] !== undefined) {
          scanRangeForCodes(resSheet, 2, resCol['Código Plan Mestra'] + 1, 500, 1);
        }
      }

      const codes = Object.keys(codeSet).sort();
      return jsonResponse({ ok: true, codes: codes });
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
                ? yearPrefix + 'º Ano'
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
      } catch (err) {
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
      const providedToken =
        data.adminToken || (e && e.parameter && e.parameter.token) || '';
      const auth = verifyAdminToken(providedToken);
      if (!auth.ok) {
        return jsonResponse({
          ok: false,
          unauthorized: true,
          error: auth.error,
        });
      }

      const gradeVal = Number(data.grade10 || 0);
      const earnedVal = Number(data.earnedPoints || 0);
      if (isNaN(gradeVal) || gradeVal < 0 || gradeVal > 10 || isNaN(earnedVal) || earnedVal < 0) {
        return jsonResponse({ ok: false, error: 'Valores de nota inválidos.' });
      }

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

          setByHeader('Nota (0-10)', gradeVal);
          setByHeader('Pontos Obtidos', earnedVal);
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

          let qualEarned = earnedVal;
          if (data.finalQualitativeGrade !== undefined && data.finalQualitativeGrade !== null) {
            qualEarned = Number(data.finalQualitativeGrade);
          } else if (
            isQualSum &&
            data.qualitativeContribution !== undefined &&
            data.qualitativeContribution !== null
          ) {
            qualEarned = Number(data.qualitativeContribution);
          }

          const hasFinalQual =
            data.finalQualitativeGrade !== undefined && data.finalQualitativeGrade !== null;
          const qualTotal = isQualSum || hasFinalQual ? 10 : targetTotal;

          const siteRes = upsertSiteResponseRow(ss, {
            finishedAt: targetDate,
            studentEmail: targetEmail,
            planMestraCode: targetPlanCode,
            earnedPoints: qualEarned,
            totalPoints: qualTotal,
            allowUpdateExisting: true,
            preserveDate: true,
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

    // Validação básica do payload de envio do aluno
    const studentEmail = String(data.studentEmail || '').trim().toLowerCase();
    const examId = String(data.examId || '').trim();
    if (!examId || !studentEmail || studentEmail.indexOf('@') === -1) {
      return jsonResponse({
        ok: false,
        error: 'Envio inválido: e-mail institucional ou ID da avaliação ausente.',
      });
    }

    if (isStrictStudentCheckEnabled() && !isStudentRegisteredInPlan(ss, studentEmail)) {
      return jsonResponse({
        ok: false,
        error: 'E-mail institucional não encontrado na lista de alunos da Plan Mestra.',
      });
    }

    const score = data.score || {};
    const earnedPointsNum = Number(score.earnedPoints || 0);
    const totalPointsNum = Number(score.totalPoints || 0);
    const grade10Num = Number(score.grade10 || 0);
    if (
      isNaN(earnedPointsNum) ||
      isNaN(totalPointsNum) ||
      isNaN(grade10Num) ||
      totalPointsNum <= 0 ||
      earnedPointsNum < 0 ||
      earnedPointsNum > totalPointsNum + 0.05 ||
      grade10Num < 0 ||
      grade10Num > 10
    ) {
      return jsonResponse({
        ok: false,
        error: 'Envio inválido: pontuação fora dos limites esperados.',
      });
    }

    // Novo envio de prova / atividade
    const recordId =
      data.recordId ||
      examId +
        '__' +
        studentEmail +
        '__' +
        (data.finishedAt || new Date().toISOString());

    const planMestraCode = String(data.planMestraCode || '').trim().toUpperCase();
    const isQualSumNew = Boolean(score.sumWithQualitative);
    const qualMaxNew = Math.min(
      10,
      Math.max(0.5, Number(score.qualitativeMaxPoints || 4))
    );
    const computedQualContribution =
      isQualSumNew && totalPointsNum > 0
        ? Number(((earnedPointsNum / totalPointsNum) * qualMaxNew).toFixed(1))
        : 0;

    let siteEarnedNew = earnedPointsNum;
    if (isQualSumNew) {
      const parsedQualContribution = Number(score.qualitativeContribution);
      const hasValidQual =
        score.qualitativeContribution !== null &&
        score.qualitativeContribution !== undefined &&
        !isNaN(parsedQualContribution);
      const rawQual = hasValidQual
        ? Math.min(parsedQualContribution, computedQualContribution)
        : computedQualContribution;
      siteEarnedNew = Math.min(qualMaxNew, Math.max(0, rawQual));
    }
    const siteTotalNew = isQualSumNew ? 10 : totalPointsNum;

    // Deduplicação idempotente por recordId (evita duplicatas em F5 ou cliques repetidos)
    const existingRow = findExistingRecordRow(sheet, col, recordId);
    if (existingRow > 0) {
      const siteResExisting = upsertSiteResponseRow(ss, {
        finishedAt: data.finishedAt,
        studentEmail: studentEmail,
        planMestraCode: planMestraCode,
        earnedPoints: siteEarnedNew,
        totalPoints: siteTotalNew,
        allowUpdateExisting: true,
        preserveDate: true,
      });

      return jsonResponse({
        ok: true,
        deduplicated: true,
        recordId: recordId,
        syncedToSiteResponses: siteResExisting.syncedToSiteResponses,
        siteResponseRow: siteResExisting.row || null,
        siteResponseReason: siteResExisting.reason || null,
      });
    }

    const hasManual =
      Boolean(score.hasManualQuestions) ||
      (Array.isArray(data.questions) &&
        data.questions.some((q) => q.manualGradingPending));

    const statusText = hasManual ? 'Aguardando correção' : 'Corrigida';
    const antiCheat = data.antiCheat || {};

    const valueByHeader = {
      'ID Registro': recordId,
      'Data/Hora Envio': data.finishedAt || new Date().toISOString(),
      'Série/Ano': data.year || data.studentYear || '',
      'Turma': data.studentClass || '',
      'Disciplina': data.subject || '',
      'Avaliação': data.examTitle || '',
      'ID Avaliação': examId,
      'Código Plan Mestra': planMestraCode,
      'Aluno': data.studentName || '',
      'E-mail Institucional': studentEmail,
      'Nota (0-10)': grade10Num,
      'Pontos Obtidos': earnedPointsNum,
      'Pontos Totais': totalPointsNum,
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

    const siteRes = upsertSiteResponseRow(ss, {
      finishedAt: data.finishedAt,
      studentEmail: studentEmail,
      planMestraCode: planMestraCode,
      earnedPoints: siteEarnedNew,
      totalPoints: siteTotalNew,
      allowUpdateExisting: true,
      preserveDate: false,
    });

    return jsonResponse({
      ok: true,
      recordId: recordId,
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
