import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { MASTER_SPREADSHEET_URL } from '../../config';
import { fetchResultsFromWebhook, updateGradeInWebhook } from '../../utils/sheetsSync';

export function ResultsTab({
  years,
  resultsLog,
  webhookUrl,
  adminToken = '',
  onUpdateResultRecord,
}) {
  const [search, setSearch] = useState('');
  const [filterYear, setFilterYear] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [remoteResults, setRemoteResults] = useState([]);
  const [syncState, setSyncState] = useState({ status: 'idle', message: '' });
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [manualScores, setManualScores] = useState({});
  const [behaviorBonus, setBehaviorBonus] = useState('');
  const [isSavingGrade, setIsSavingGrade] = useState(false);

  const handleSyncFromSheets = async () => {
    const cleanUrl = (webhookUrl || '').trim();
    if (!cleanUrl) return;
    setSyncState({ status: 'loading', message: '' });
    try {
      const rows = await fetchResultsFromWebhook(cleanUrl, adminToken);
      setRemoteResults(rows);
      setSyncState({
        status: 'ok',
        message: `${rows.length} registro(s) carregado(s) da Plan Mestra.`,
      });
    } catch (err) {
      setSyncState({
        status: 'error',
        message:
          err instanceof Error
            ? `Erro ao sincronizar: ${err.message}`
            : 'Erro ao sincronizar com a Plan Mestra.',
      });
    }
  };

  useEffect(() => {
    if ((webhookUrl || '').trim()) {
      handleSyncFromSheets();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webhookUrl, adminToken]);

  // Mescla registros locais e remotos (planilha) sem duplicar por recordId
  const mergedResults = useMemo(() => {
    const map = new Map();
    for (const remote of remoteResults) {
      if (remote?.recordId) {
        map.set(remote.recordId, { ...remote, source: 'sheets' });
      }
    }
    for (const local of resultsLog) {
      if (local?.recordId) {
        const existing = map.get(local.recordId);
        map.set(local.recordId, {
          ...existing,
          ...local,
          source: existing ? 'synced' : 'local',
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      String(b.submittedAt || '').localeCompare(String(a.submittedAt || ''))
    );
  }, [remoteResults, resultsLog]);

  const filteredResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedResults.filter((r) => {
      if (filterYear !== 'ALL' && r.year !== filterYear) return false;
      if (filterStatus === 'PENDING' && r.correctionStatus !== 'Aguardando correção') {
        return false;
      }
      if (filterStatus === 'GRADED' && r.correctionStatus === 'Aguardando correção') {
        return false;
      }
      if (q) {
        const match =
          String(r.studentName || '').toLowerCase().includes(q) ||
          String(r.studentEmail || '').toLowerCase().includes(q) ||
          String(r.examTitle || '').toLowerCase().includes(q) ||
          String(r.planMestraCode || '').toLowerCase().includes(q) ||
          String(r.subject || '').toLowerCase().includes(q) ||
          String(r.studentClass || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [mergedResults, filterYear, filterStatus, search]);

  const avgGrade = useMemo(() => {
    if (filteredResults.length === 0) return 0;
    const sum = filteredResults.reduce((acc, r) => acc + Number(r.grade10 || 0), 0);
    return Number((sum / filteredResults.length).toFixed(1));
  }, [filteredResults]);

  const pendingCorrectionCount = useMemo(
    () => mergedResults.filter((r) => r.correctionStatus === 'Aguardando correção').length,
    [mergedResults]
  );

  const isManuallyGradable = (q) =>
    Boolean(q.manualGradingPending) ||
    q.type === 'essay' ||
    (q.type === 'web' && Number(q.totalTests ?? 0) === 0);

  const openDetails = (record) => {
    setSelectedRecord(record);
    const initialScores = {};
    const questions = record.payload?.questions ?? [];
    for (const q of questions) {
      if (isManuallyGradable(q)) {
        initialScores[q.questionId] = String(q.pointsEarned ?? 0);
      }
    }
    setManualScores(initialScores);
    setBehaviorBonus(
      record.payload?.score?.behaviorBonus !== undefined &&
        record.payload?.score?.behaviorBonus !== null
        ? String(record.payload.score.behaviorBonus)
        : ''
    );
  };

  const handleSaveManualGrades = async () => {
    if (!selectedRecord?.payload) return;
    setIsSavingGrade(true);
    try {
      const updatedQuestions = selectedRecord.payload.questions.map((q) => {
        if (isManuallyGradable(q)) {
          const val = Math.min(
            Number(q.maxPoints ?? 1),
            Math.max(0, Number(manualScores[q.questionId] ?? q.pointsEarned ?? 0) || 0)
          );
          return {
            ...q,
            pointsEarned: Number(val.toFixed(2)),
            manualGradingPending: false,
          };
        }
        return q;
      });

      const totalPoints = updatedQuestions.reduce(
        (acc, q) => acc + Number(q.maxPoints ?? 1),
        0
      );
      const earnedPoints = Number(
        updatedQuestions.reduce((acc, q) => acc + Number(q.pointsEarned ?? 0), 0).toFixed(2)
      );
      const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
      const grade10 = totalPoints > 0 ? Number(((earnedPoints / totalPoints) * 10).toFixed(1)) : 0;

      const scoreObj = selectedRecord.payload.score || {};
      const sumQual = Boolean(scoreObj.sumWithQualitative);
      const qualMax = sumQual ? Number(scoreObj.qualitativeMaxPoints ?? 4) : null;
      const qualContribution =
        sumQual && totalPoints > 0
          ? Number(((earnedPoints / totalPoints) * qualMax).toFixed(1))
          : null;
      const bonusNum =
        behaviorBonus !== '' ? Math.min(10, Math.max(0, Number(behaviorBonus) || 0)) : null;
      const finalQualGrade =
        bonusNum !== null
          ? Number(
              Math.min(10, (qualContribution !== null ? qualContribution : grade10) + bonusNum).toFixed(1)
            )
          : qualContribution;

      const updatedPayload = {
        ...selectedRecord.payload,
        score: {
          ...scoreObj,
          earnedPoints,
          totalPoints,
          grade10,
          percentage,
          hasManualQuestions: false,
          ...(qualContribution !== null ? { qualitativeContribution: qualContribution } : {}),
          ...(bonusNum !== null ? { behaviorBonus: bonusNum, finalQualitativeGrade: finalQualGrade } : {}),
        },
        questions: updatedQuestions,
      };

      const effectiveGrade10 =
        bonusNum !== null ? finalQualGrade : grade10;

      const updatedRecord = {
        ...selectedRecord,
        grade10: effectiveGrade10,
        earnedPoints,
        totalPoints,
        percentage,
        correctionStatus: 'Corrigida',
        payload: updatedPayload,
      };

      onUpdateResultRecord(updatedRecord);
      setSelectedRecord(updatedRecord);

      if ((webhookUrl || '').trim()) {
        await updateGradeInWebhook(
          webhookUrl,
          {
            recordId: updatedRecord.recordId,
            grade10: effectiveGrade10,
            earnedPoints,
            totalPoints,
            percentage,
            sumWithQualitative: sumQual,
            qualitativeContribution: qualContribution,
            behaviorBonus: bonusNum,
            finalQualitativeGrade: finalQualGrade,
            studentEmail: updatedRecord.studentEmail,
            planMestraCode:
              updatedRecord.planMestraCode || updatedRecord.payload?.planMestraCode || '',
            finishedAt: updatedRecord.submittedAt || updatedRecord.payload?.finishedAt || '',
            payload: updatedPayload,
          },
          adminToken
        );
        setRemoteResults((prev) =>
          prev.map((r) => (r.recordId === updatedRecord.recordId ? updatedRecord : r))
        );
      }
    } catch (err) {
      alert(
        `Nota salva localmente, mas falhou ao atualizar na Planilha: ${
          err instanceof Error ? err.message : 'erro'
        }`
      );
    } finally {
      setIsSavingGrade(false);
    }
  };

  const handleExportCsv = () => {
    const header =
      'Data;Serie;Turma;Disciplina;Codigo Plan Mestra;Referencia;Avaliacao;Aluno;Email;Nota;Pontos;Percentual;Tempo;Alertas;Status\n';
    const rows = filteredResults
      .map((r) =>
        [
          r.submittedAt ? new Date(r.submittedAt).toLocaleString('pt-BR') : '',
          r.year,
          r.studentClass,
          r.subject,
          r.planMestraCode || r.payload?.planMestraCode || '',
          r.examCategory || r.payload?.examCategory || '',
          r.examTitle,
          r.studentName,
          r.studentEmail,
          String(r.grade10 ?? 0).replace('.', ','),
          `${r.earnedPoints ?? 0}/${r.totalPoints ?? 0}`,
          `${r.percentage ?? 0}%`,
          r.timeSpentFormatted ?? '',
          r.tabSwitchCount ?? 0,
          r.correctionStatus ?? 'Corrigida',
        ]
          .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
          .join(';')
      )
      .join('\n');

    const blob = new Blob(['\uFEFF' + header + rows], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'codeexam-notas-turmas.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Métricas rápidas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/90 dark:bg-zinc-900/60">
          <div className="text-[11px] font-medium text-zinc-500">Total de Entregas</div>
          <div className="mt-1 text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {filteredResults.length}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/90 dark:bg-zinc-900/60">
          <div className="text-[11px] font-medium text-zinc-500">Média (0–10)</div>
          <div className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">
            {avgGrade.toFixed(1)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/90 dark:bg-zinc-900/60">
          <div className="text-[11px] font-medium text-zinc-500">Aguardando Correção</div>
          <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
            {pendingCorrectionCount}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/90 dark:bg-zinc-900/60">
          <div className="text-[11px] font-medium text-zinc-500">Planilha Mestra</div>
          <a
            href={MASTER_SPREADSHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Plan Mestra DDS BT</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Filtros e ações */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar aluno, turma, prova..."
              className="w-56 rounded-xl border border-zinc-200 bg-white py-2 pl-8 pr-3 text-xs text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>

          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="ALL">Todas as séries</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.label}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="ALL">Todos os status</option>
            <option value="PENDING">Aguardando correção</option>
            <option value="GRADED">Corrigidas</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(webhookUrl || '').trim() && (
            <button
              type="button"
              onClick={handleSyncFromSheets}
              disabled={syncState.status === 'loading'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-60 dark:text-emerald-300"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncState.status === 'loading' ? 'animate-spin' : ''}`}
              />
              Sincronizar Plan Mestra
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredResults.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
        </div>
      </div>

      {syncState.message && (
        <div
          className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
            syncState.status === 'error'
              ? 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {syncState.message}
        </div>
      )}

      {!(webhookUrl || '').trim() && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
          Atualmente exibindo apenas entregas salvas neste navegador. Para receber notas de todos os alunos na <strong>Plan Mestra DDS BT</strong> e vê-las aqui de qualquer computador, configure a URL do Apps Script em <strong>Turmas &amp; Configurações</strong> (ou <code>src/config.js</code>).
        </div>
      )}

      {/* Tabela de Notas */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200/80 bg-zinc-50/70 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Aluno</th>
                <th className="px-4 py-3">Turma / Disciplina</th>
                <th className="px-4 py-3">Avaliação</th>
                <th className="px-4 py-3">Nota</th>
                <th className="px-4 py-3">Alertas</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {filteredResults.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                    Nenhuma entrega registrada ainda.
                  </td>
                </tr>
              ) : (
                filteredResults.map((r) => {
                  const isPending = r.correctionStatus === 'Aguardando correção';
                  return (
                    <tr
                      key={r.recordId}
                      className="transition hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                          {r.studentName}
                        </div>
                        <div className="font-mono text-[10px] text-zinc-500">
                          {r.studentEmail}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-800 dark:text-zinc-200">
                          {r.studentClass}
                        </div>
                        <div className="text-[11px] text-zinc-500">{r.subject}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-zinc-900 dark:text-zinc-100">
                            {r.examTitle}
                          </span>
                          {(r.examCategory || r.payload?.examCategory) && (
                            <span className="rounded bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                              {r.examCategory || r.payload?.examCategory}
                            </span>
                          )}
                          {(r.planMestraCode || r.payload?.planMestraCode) && (
                            <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              {r.planMestraCode || r.payload?.planMestraCode}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          {r.submittedAt
                            ? new Date(r.submittedAt).toLocaleString('pt-BR')
                            : ''}{' '}
                          · {r.timeSpentFormatted}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                        {Number(r.grade10 ?? 0).toFixed(1)}
                        <span className="ml-1 text-[10px] font-normal text-zinc-500">
                          ({r.earnedPoints}/{r.totalPoints})
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            Number(r.tabSwitchCount) > 0
                              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                              : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {Number(r.tabSwitchCount) > 0 && (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {r.tabSwitchCount ?? 0}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isPending
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isPending ? 'Aguard. correção' : 'Corrigida'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openDetails(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Detalhes
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Detalhes e Correção Dissertativa */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {selectedRecord.studentName} · {selectedRecord.studentClass}
                </h3>
                <p className="text-xs text-zinc-500">
                  {selectedRecord.examTitle} ({selectedRecord.subject})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="rounded-lg p-1 text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
              <div className="flex flex-wrap gap-3">
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 font-semibold dark:bg-zinc-800">
                  <Award className="h-4 w-4 text-blue-500" />
                  Nota: {Number(selectedRecord.grade10 ?? 0).toFixed(1)} / 10.0
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 dark:bg-zinc-800">
                  <Clock className="h-4 w-4 text-zinc-500" />
                  Tempo: {selectedRecord.timeSpentFormatted}
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 dark:bg-zinc-800">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Alertas anti-cola: {selectedRecord.tabSwitchCount ?? 0}
                </div>
              </div>

              {(selectedRecord.examCategory || selectedRecord.payload?.examCategory) ===
                'Qualitativa' && (
                <div className="rounded-xl border border-violet-500/30 bg-violet-500/[0.06] p-4 space-y-2">
                  <div className="font-semibold text-violet-800 dark:text-violet-300">
                    Soma com Nota Qualitativa (Comportamento / Participação)
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {selectedRecord.payload?.score?.sumWithQualitative
                      ? `Esta prova vale até ${selectedRecord.payload?.score?.qualitativeMaxPoints ?? 4} pts (contribuição atual: ${selectedRecord.payload?.score?.qualitativeContribution ?? 0} pts). Informe abaixo os pontos de comportamento/participação para somar até 10,0 (ou lance direto na coluna Comport. Qualit. da Plan Mestra).`
                      : 'Informe pontos extras de comportamento/participação para somar com a nota desta avaliação qualitativa (teto 10,0).'}
                  </p>
                  <div className="flex items-center gap-2">
                    <label className="font-medium text-zinc-700 dark:text-zinc-300">
                      + Comportamento / Participação (0 a 10):
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="10"
                      value={behaviorBonus}
                      onChange={(e) => setBehaviorBonus(e.target.value)}
                      placeholder="Ex.: 5.5"
                      className="w-24 rounded-lg border border-violet-300 bg-white px-2.5 py-1 font-mono text-xs dark:border-violet-700 dark:bg-zinc-950"
                    />
                  </div>
                </div>
              )}

              {(selectedRecord.payload?.questions ?? []).map((q, idx) => (
                <div
                  key={q.questionId}
                  className="space-y-2 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      Q{idx + 1}: {q.title} ({q.type})
                    </span>
                    <span className="font-mono font-semibold">
                      {q.pointsEarned} / {q.maxPoints} pts
                    </span>
                  </div>

                  {q.type === 'multiple_choice' && (
                    <div className="text-zinc-600 dark:text-zinc-300">
                      Marcada: <strong>{q.displaySelectedOption ?? q.selectedOption ?? '—'}</strong> ·
                      Correta: <strong>{q.displayCorrectOption ?? q.correctOption}</strong>
                    </div>
                  )}

                  {(q.type === 'coding' || q.type === 'sql') && (
                    <div className="space-y-2">
                      <div className="text-zinc-500">
                        Testes aprovados: {q.passedTests} / {q.totalTests}
                      </div>
                      {q.code && (
                        <pre className="max-h-40 overflow-auto rounded-lg bg-zinc-950 p-3 font-mono text-[11px] text-zinc-100">
                          {q.code}
                        </pre>
                      )}
                    </div>
                  )}

                  {q.type === 'web' && (
                    <div className="space-y-2">
                      <div className="text-zinc-500">
                        Verificações: {q.passedTests} / {q.totalTests}
                      </div>
                      {q.files && (
                        <pre className="max-h-40 overflow-auto rounded-lg bg-zinc-950 p-3 font-mono text-[11px] text-zinc-100">
                          {`<!-- HTML -->\n${q.files.html || ''}\n/* CSS */\n${q.files.css || ''}\n// JS\n${q.files.js || ''}`}
                        </pre>
                      )}
                      {isManuallyGradable(q) && (
                        <div className="flex items-center gap-2 pt-1">
                          <label className="font-medium text-zinc-600 dark:text-zinc-300">
                            Atribuir pontuação (0 a {q.maxPoints}):
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max={q.maxPoints}
                            value={manualScores[q.questionId] ?? q.pointsEarned ?? 0}
                            onChange={(e) =>
                              setManualScores((prev) => ({
                                ...prev,
                                [q.questionId]: e.target.value,
                              }))
                            }
                            className="w-24 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {q.type === 'essay' && (
                    <div className="space-y-2">
                      <div className="rounded-lg bg-zinc-50 p-3 text-zinc-800 whitespace-pre-wrap dark:bg-zinc-950 dark:text-zinc-200">
                        {q.essayText || '(Em branco)'}
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="font-medium text-zinc-600 dark:text-zinc-300">
                          Atribuir pontuação (0 a {q.maxPoints}):
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max={q.maxPoints}
                          value={manualScores[q.questionId] ?? q.pointsEarned ?? 0}
                          onChange={(e) =>
                            setManualScores((prev) => ({
                              ...prev,
                              [q.questionId]: e.target.value,
                            }))
                          }
                          className="w-24 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-zinc-200 px-6 py-4 dark:border-zinc-800">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span>
                  {(webhookUrl || '').trim()
                    ? 'Salvar também atualiza a Plan Mestra DDS BT'
                    : 'Salvo localmente neste navegador'}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:text-zinc-300"
                >
                  Fechar
                </button>
                {(Object.keys(manualScores).length > 0 ||
                  (selectedRecord.examCategory || selectedRecord.payload?.examCategory) ===
                    'Qualitativa') && (
                  <button
                    type="button"
                    disabled={isSavingGrade}
                    onClick={handleSaveManualGrades}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                  >
                    {isSavingGrade ? 'Salvando...' : 'Salvar Nota Corrigida'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
