/**
 * CodeExam <-> Plan Mestra DDS BT (Google Apps Script)
 *
 * Como instalar na sua planilha:
 * 1. Abra a planilha "Plan Mestra DDS BT" no Google Planilhas.
 * 2. Acesse Extensões -> Apps Script.
 * 3. Cole todo este código no arquivo Code.gs e salve.
 * 4. Clique em Implantar -> Nova implantação -> Tipo: App da Web.
 *    - Executar como: Eu (seu e-mail institucional)
 *    - Quem pode acessar: Qualquer pessoa
 * 5. Copie a URL gerada (/exec) e cole em SUBMIT_WEBHOOK_URL no arquivo src/config.js do CodeExam.
 */

const SHEET_RESULTS_NAME = 'Notas_CodeExam';
const SHEET_STUDENTS_NAME = 'CodeExam_Alunos';

const RESULTS_HEADERS = [
  'ID Registro',
  'Data/Hora Envio',
  'Série/Ano',
  'Turma',
  'Disciplina',
  'Avaliação',
  'ID Avaliação',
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

function getOrCreateResultsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_RESULTS_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_RESULTS_NAME);
    sheet.appendRow(RESULTS_HEADERS);
    sheet.getRange(1, 1, 1, RESULTS_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'results';
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        sheetName: SHEET_RESULTS_NAME,
      });
    }

    if (action === 'students') {
      const stuSheet = ss.getSheetByName(SHEET_STUDENTS_NAME);
      if (!stuSheet) {
        return jsonResponse({ ok: true, students: [] });
      }
      const rows = stuSheet.getDataRange().getValues();
      if (rows.length <= 1) {
        return jsonResponse({ ok: true, students: [] });
      }
      const students = rows.slice(1).map((r) => ({
        name: String(r[0] || '').trim(),
        email: String(r[1] || '').trim().toLowerCase(),
        year: String(r[2] || '').trim(),
        className: String(r[3] || '').trim(),
      }));
      return jsonResponse({ ok: true, students });
    }

    // action === 'results'
    const sheet = getOrCreateResultsSheet();
    const rows = sheet.getDataRange().getValues();
    if (rows.length <= 1) {
      return jsonResponse({ ok: true, results: [] });
    }

    const results = rows.slice(1).map((r) => {
      let parsedPayload = null;
      try {
        parsedPayload = r[16] ? JSON.parse(String(r[16])) : null;
      } catch (_) {
        parsedPayload = null;
      }
      return {
        recordId: String(r[0] || ''),
        submittedAt: r[1] ? new Date(r[1]).toISOString() : '',
        year: String(r[2] || ''),
        studentClass: String(r[3] || ''),
        subject: String(r[4] || ''),
        examTitle: String(r[5] || ''),
        examId: String(r[6] || ''),
        studentName: String(r[7] || ''),
        studentEmail: String(r[8] || ''),
        grade10: Number(r[9] || 0),
        earnedPoints: Number(r[10] || 0),
        totalPoints: Number(r[11] || 0),
        percentage: Number(r[12] || 0),
        timeSpentFormatted: String(r[13] || ''),
        tabSwitchCount: Number(r[14] || 0),
        correctionStatus: String(r[15] || 'Corrigida'),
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
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const data = JSON.parse(raw);
    const sheet = getOrCreateResultsSheet();

    // Atualização de nota após correção dissertativa no Painel do Professor
    if (data.action === 'update_grade' && data.recordId) {
      const rows = sheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i += 1) {
        if (String(rows[i][0]) === String(data.recordId)) {
          const rowIndex = i + 1;
          sheet.getRange(rowIndex, 10).setValue(Number(data.grade10 || 0));
          sheet.getRange(rowIndex, 11).setValue(Number(data.earnedPoints || 0));
          sheet.getRange(rowIndex, 13).setValue(Number(data.percentage || 0));
          sheet.getRange(rowIndex, 16).setValue('Corrigida');
          if (data.payload) {
            sheet.getRange(rowIndex, 17).setValue(JSON.stringify(data.payload));
          }
          return jsonResponse({ ok: true, updated: true, recordId: data.recordId });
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

    sheet.appendRow([
      recordId,
      data.finishedAt || new Date().toISOString(),
      data.year || data.studentYear || '',
      data.studentClass || '',
      data.subject || '',
      data.examTitle || '',
      data.examId || '',
      data.studentName || '',
      data.studentEmail || '',
      Number(score.grade10 || 0),
      Number(score.earnedPoints || 0),
      Number(score.totalPoints || 0),
      Number(score.percentage || 0),
      data.timeSpentFormatted || '',
      Number(antiCheat.tabSwitchCount || 0),
      statusText,
      JSON.stringify(data),
    ]);

    return jsonResponse({ ok: true, recordId });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}
