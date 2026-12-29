import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  MessageSquareText,
  RefreshCw,
  Search,
  SlidersHorizontal,
  UserX,
  X,
} from 'lucide-react';
import { MASTER_SPREADSHEET_URL } from '../../config';
import { fetchResultsFromWebhook, updateGradeInWebhook } from '../../utils/sheetsSync';

function getQuestionTypeTag(type) {
  switch (type) {
    case 'coding':
      return 'Python';
    case 'sql':
      return 'SQL';
    case 'web':
      return 'Web';
    case 'essay':
      return 'Texto';
    default:
      return 'Teoria';
  }
}

export function ResultsTab({
  years,
  exams = [],
  students = [],
  resultsLog,
  webhookUrl,
  adminToken = '',
  onUpdateResultRecord,
}) {
  const [search, setSearch] = useState('');
  const [filterYear, setFilterYear] = useState('ALL');
  const [filterClass, setFilterClass] = useState('ALL');
  const [filterSubject, setFilterSubject] = useState('ALL');
  const [filterExamId, setFilterExamId] = useState('ALL');
  const [filterPeriod, setFilterPeriod] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [sortBy, setSortBy] = useState('DATE_DESC');

  const [remoteResults, setRemoteResults] = useState([]);
  const [syncState, setSyncState] = useState({ status: 'idle', message: '' });
  const [copiedMissing, setCopiedMissing] = useState(false);
  const [showMissingList, setShowMissingList] = useState(true);
  const [showQuestionStats, setShowQuestionStats] = useState(true);

  const [selectedRecord, setSelectedRecord] = useState(null);
  const [manualScores, setManualScores] = useState({});
  const [unlockedOverrideIds, setUnlockedOverrideIds] = useState({});
  const [questionFeedbacks, setQuestionFeedbacks] = useState({});
  const [teacherFeedback, setTeacherFeedback] = useState('');
  const [behaviorBonus, setBehaviorBonus] = useState('');
  const [isSavingGrade, setIsSavingGrade] = useState(false);
  const [modalFeedbackBanner, setModalFeedbackBanner] = useState('');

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

  // Opções dinâmicas de filtros
  const availableClasses = useMemo(() => {
    const set = new Set();
    for (const y of years) {
      if (filterYear === 'ALL' || y.id === filterYear) {
        for (const cls of y.classes ?? []) set.add(cls);
      }
    }
    for (const r of mergedResults) {
      if ((filterYear === 'ALL' || r.year === filterYear) && r.studentClass) {
        set.add(r.studentClass);
      }
    }
    return Array.from(set);
  }, [years, mergedResults, filterYear]);

  const availableSubjects = useMemo(() => {
    const set = new Set();
    for (const y of years) {
      if (filterYear === 'ALL' || y.id === filterYear) {
        for (const s of y.subjects ?? []) set.add(s);
      }
    }
    for (const r of mergedResults) {
      if ((filterYear === 'ALL' || r.year === filterYear) && r.subject) {
        set.add(r.subject);
      }
    }
    return Array.from(set);
  }, [years, mergedResults, filterYear]);

  const availableExamsForFilter = useMemo(() => {
    const map = new Map();
    for (const ex of exams) {
      if (filterYear !== 'ALL' && ex.year !== filterYear) continue;
      if (filterSubject !== 'ALL' && ex.subject !== filterSubject) continue;
      map.set(ex.id, {
        id: ex.id,
        title: ex.title,
        year: ex.year,
        subject: ex.subject,
        allowedClasses: ex.allowedClasses ?? [],
        planMestraCode: ex.planMestraCode ?? '',
      });
    }
    for (const r of mergedResults) {
      if (!r.examId || map.has(r.examId)) continue;
      if (filterYear !== 'ALL' && r.year !== filterYear) continue;
      if (filterSubject !== 'ALL' && r.subject !== filterSubject) continue;
      map.set(r.examId, {
        id: r.examId,
        title: r.examTitle || r.examId,
        year: r.year || '',
        subject: r.subject || '',
        allowedClasses: r.studentClass ? [r.studentClass] : [],
        planMestraCode: r.planMestraCode || r.payload?.planMestraCode || '',
      });
    }
    return Array.from(map.values());
  }, [exams, mergedResults, filterYear, filterSubject]);

  const filteredResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = mergedResults.filter((r) => {
      if (filterYear !== 'ALL' && r.year !== filterYear) return false;
      if (filterClass !== 'ALL' && r.studentClass !== filterClass) return false;
      if (filterSubject !== 'ALL' && r.subject !== filterSubject) return false;
      if (filterExamId !== 'ALL' && r.examId !== filterExamId) return false;
      const period = r.examPeriod || r.payload?.examPeriod || '';
      if (filterPeriod !== 'ALL' && period !== filterPeriod) return false;
      const category = r.examCategory || r.payload?.examCategory || '';
      if (filterCategory !== 'ALL' && category !== filterCategory) return false;
      if (filterStatus === 'PENDING' && r.correctionStatus !== 'Aguardando correção') {
        return false;
      }
      if (filterStatus === 'GRADED' && r.correctionStatus === 'Aguardando correção') {
        return false;
      }
      if (filterStatus === 'ALERTS' && Number(r.tabSwitchCount || 0) <= 0) {
        return false;
      }
      if (q) {
        const match =
          String(r.studentName || '').toLowerCase().includes(q) ||
          String(r.studentEmail || '').toLowerCase().includes(q) ||
          String(r.examTitle || '').toLowerCase().includes(q) ||
          String(r.planMestraCode || r.payload?.planMestraCode || '')
            .toLowerCase()
            .includes(q) ||
          String(r.subject || '').toLowerCase().includes(q) ||
          String(r.studentClass || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'GRADE_DESC':
          return Number(b.grade10 || 0) - Number(a.grade10 || 0);
        case 'GRADE_ASC':
          return Number(a.grade10 || 0) - Number(b.grade10 || 0);
        case 'ALERTS_DESC':
          return Number(b.tabSwitchCount || 0) - Number(a.tabSwitchCount || 0);
        case 'NAME_ASC':
          return String(a.studentName || '').localeCompare(String(b.studentName || ''), 'pt-BR');
        default:
          return String(b.submittedAt || '').localeCompare(String(a.submittedAt || ''));
      }
    });
  }, [
    mergedResults,
    filterYear,
    filterClass,
    filterSubject,
    filterExamId,
    filterPeriod,
    filterCategory,
    filterStatus,
    search,
    sortBy,
  ]);

  const avgGrade = useMemo(() => {
    if (filteredResults.length === 0) return 0;
    const sum = filteredResults.reduce((acc, r) => acc + Number(r.grade10 || 0), 0);
    return Number((sum / filteredResults.length).toFixed(1));
  }, [filteredResults]);

  const pendingCorrectionCount = useMemo(
    () => mergedResults.filter((r) => r.correctionStatus === 'Aguardando correção').length,
    [mergedResults]
  );

  // Radar de pendências ("Quem ainda não entregou") quando uma avaliação está selecionada
  const deliveryRadar = useMemo(() => {
    if (filterExamId === 'ALL') return null;
    const examMeta = exams.find((e) => e.id === filterExamId);
    const eligibleStudents = students.filter((s) => {
      if (s.active === false) return false;
      if (filterYear !== 'ALL' && s.year !== filterYear) return false;
      if (filterClass !== 'ALL' && s.className !== filterClass) return false;
      if (examMeta) {
        if (examMeta.year && s.year !== examMeta.year) return false;
        if (
          Array.isArray(examMeta.allowedClasses) &&
          examMeta.allowedClasses.length > 0 &&
          !examMeta.allowedClasses.includes(s.className)
        ) {
          return false;
        }
      }
      return true;
    });

    const submittedEmails = new Set(
      mergedResults
        .filter((r) => r.examId === filterExamId)
        .filter((r) => (filterClass === 'ALL' ? true : r.studentClass === filterClass))
        .map((r) => String(r.studentEmail || '').trim().toLowerCase())
        .filter(Boolean)
    );

    const missing = eligibleStudents
      .filter((s) => !submittedEmails.has(String(s.email || '').trim().toLowerCase()))
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'));

    const deliveredCount = eligibleStudents.length - missing.length;
    const pct =
      eligibleStudents.length > 0
        ? Math.round((deliveredCount / eligibleStudents.length) * 100)
        : 0;

    return {
      examTitle:
        examMeta?.title ||
        availableExamsForFilter.find((e) => e.id === filterExamId)?.title ||
        filterExamId,
      totalEligible: eligibleStudents.length,
      deliveredCount,
      missing,
      percentage: pct,
    };
  }, [filterExamId, filterYear, filterClass, exams, students, mergedResults, availableExamsForFilter]);

  // Estatísticas por questão (taxa de acerto / aproveitamento médio por questão)
  const questionStats = useMemo(() => {
    if (filterExamId === 'ALL') return [];
    const examDeliveries = filteredResults.filter(
      (r) => r.examId === filterExamId && Array.isArray(r.payload?.questions)
    );
    if (examDeliveries.length === 0) return [];

    // Deduplica por aluno (usa entrega mais recente de cada aluno naquela prova)
    const latestByEmail = new Map();
    for (const r of examDeliveries) {
      const key = String(r.studentEmail || r.studentName || r.recordId)
        .trim()
        .toLowerCase();
      const existing = latestByEmail.get(key);
      if (
        !existing ||
        String(r.submittedAt || '') > String(existing.submittedAt || '')
      ) {
        latestByEmail.set(key, r);
      }
    }
    const uniqueDeliveries = Array.from(latestByEmail.values());

    const statsMap = new Map();
    for (const delivery of uniqueDeliveries) {
      for (const q of delivery.payload.questions) {
        const key = q.questionId || q.title;
        if (!statsMap.has(key)) {
          statsMap.set(key, {
            questionId: key,
            title: q.title || key,
            type: q.type,
            maxPoints: Number(q.maxPoints ?? 1),
            totalAttempts: 0,
            gradedAttempts: 0,
            pendingCount: 0,
            fullCreditCount: 0,
            ratioSum: 0,
          });
        }
        const entry = statsMap.get(key);
        entry.totalAttempts += 1;
        if (q.manualGradingPending) {
          entry.pendingCount += 1;
        } else {
          const max = Number(q.maxPoints ?? 1);
          const earned = Number(q.pointsEarned ?? 0);
          const ratio = max > 0 ? Math.min(1, Math.max(0, earned / max)) : 0;
          entry.gradedAttempts += 1;
          entry.ratioSum += ratio;
          if (ratio >= 0.99) {
            entry.fullCreditCount += 1;
          }
        }
      }
    }

    // Preserva a ordem das questões da definição da prova quando disponível
    const examDef = exams.find((e) => e.id === filterExamId);
    const orderedKeys = examDef
      ? examDef.questions.map((q) => q.id).filter((id) => statsMap.has(id))
      : [];
    const remainingKeys = Array.from(statsMap.keys()).filter(
      (k) => !orderedKeys.includes(k)
    );

    return [...orderedKeys, ...remainingKeys].map((k, idx) => {
      const s = statsMap.get(k);
      const avgPct =
        s.gradedAttempts > 0 ? Math.round((s.ratioSum / s.gradedAttempts) * 100) : null;
      return {
        ...s,
        index: idx + 1,
        avgPct,
      };
    });
  }, [filterExamId, filteredResults, exams]);

  const handleCopyMissingList = async () => {
    if (!deliveryRadar || deliveryRadar.missing.length === 0) return;
    const header = `Pendentes — ${deliveryRadar.examTitle} (${deliveryRadar.missing.length}/${deliveryRadar.totalEligible})`;
    const lines = deliveryRadar.missing.map(
      (s, i) => `${i + 1}. ${s.name} (${s.className}) — ${s.email}`
    );
    try {
      await navigator.clipboard.writeText(`${header}\n${lines.join('\n')}`);
      setCopiedMissing(true);
      setTimeout(() => setCopiedMissing(false), 2500);
    } catch {
      // Ignora
    }
  };

  const isDefaultManualQuestion = (q) =>
    Boolean(q.manualGradingPending) ||
    q.type === 'essay' ||
    (q.type === 'web' && Number(q.totalTests ?? 0) === 0);

  const openDetails = (record) => {
    setSelectedRecord(record);
    setModalFeedbackBanner('');
    const initialScores = {};
    const initialQFeedbacks = {};
    const questions = record.payload?.questions ?? [];
    for (const q of questions) {
      initialScores[q.questionId] = String(q.pointsEarned ?? 0);
      initialQFeedbacks[q.questionId] = String(q.teacherFeedback ?? '');
    }
    setManualScores(initialScores);
    setUnlockedOverrideIds({});
    setQuestionFeedbacks(initialQFeedbacks);
    setTeacherFeedback(String(record.payload?.teacherFeedback ?? ''));
    setBehaviorBonus(
      record.payload?.score?.behaviorBonus !== undefined &&
        record.payload?.score?.behaviorBonus !== null
        ? String(record.payload.score.behaviorBonus)
        : ''
    );
  };

  const selectedIndexInFiltered = useMemo(() => {
    if (!selectedRecord) return -1;
    return filteredResults.findIndex((r) => r.recordId === selectedRecord.recordId);
  }, [selectedRecord, filteredResults]);

  const nextPendingRecord = useMemo(() => {
    if (!selectedRecord) return null;
    const pendingList = filteredResults.filter(
      (r) =>
        r.correctionStatus === 'Aguardando correção' &&
        r.recordId !== selectedRecord.recordId
    );
    if (pendingList.length === 0) return null;
    // Prioriza o próximo pendente depois do atual na lista
    const afterCurrent = pendingList.find(
      (r) =>
        filteredResults.findIndex((x) => x.recordId === r.recordId) >
        selectedIndexInFiltered
    );
    return afterCurrent || pendingList[0];
  }, [selectedRecord, filteredResults, selectedIndexInFiltered]);

  // Prévia em tempo real da nota no modal de correção
  const modalPreview = useMemo(() => {
    if (!selectedRecord?.payload?.questions) return null;
    const questions = selectedRecord.payload.questions;
    let totalPoints = 0;
    let earnedPoints = 0;
    for (const q of questions) {
      const max = Number(q.maxPoints ?? 1);
      totalPoints += max;
      const val = Math.min(
        max,
        Math.max(0, Number(manualScores[q.questionId] ?? q.pointsEarned ?? 0) || 0)
      );
      earnedPoints += val;
    }
    earnedPoints = Number(earnedPoints.toFixed(2));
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
            Math.min(
              10,
              (qualContribution !== null ? qualContribution : grade10) + bonusNum
            ).toFixed(1)
          )
        : qualContribution;
    const effectiveGrade10 = bonusNum !== null ? finalQualGrade : grade10;

    return {
      earnedPoints,
      totalPoints,
      percentage,
      grade10,
      sumQual,
      qualMax,
      qualContribution,
      bonusNum,
      finalQualGrade,
      effectiveGrade10,
    };
  }, [selectedRecord, manualScores, behaviorBonus]);

  const handleSaveManualGrades = async ({ advanceToNextPending = false } = {}) => {
    if (!selectedRecord?.payload || !modalPreview) return;
    setIsSavingGrade(true);
    setModalFeedbackBanner('');
    try {
      const updatedQuestions = selectedRecord.payload.questions.map((q) => {
        const val = Math.min(
          Number(q.maxPoints ?? 1),
          Math.max(0, Number(manualScores[q.questionId] ?? q.pointsEarned ?? 0) || 0)
        );
        const qFb = String(questionFeedbacks[q.questionId] ?? '').trim();
        return {
          ...q,
          pointsEarned: Number(val.toFixed(2)),
          manualGradingPending: false,
          ...(qFb ? { teacherFeedback: qFb } : { teacherFeedback: '' }),
        };
      });

      const {
        earnedPoints,
        totalPoints,
        percentage,
        grade10,
        sumQual,
        qualContribution,
        bonusNum,
        finalQualGrade,
        effectiveGrade10,
      } = modalPreview;

      const scoreObj = selectedRecord.payload.score || {};
      const updatedPayload = {
        ...selectedRecord.payload,
        teacherFeedback: teacherFeedback.trim(),
        score: {
          ...scoreObj,
          earnedPoints,
          totalPoints,
          grade10,
          percentage,
          hasManualQuestions: false,
          ...(qualContribution !== null ? { qualitativeContribution: qualContribution } : {}),
          ...(bonusNum !== null
            ? { behaviorBonus: bonusNum, finalQualitativeGrade: finalQualGrade }
            : {}),
        },
        questions: updatedQuestions,
      };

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

      if (advanceToNextPending && nextPendingRecord) {
        openDetails(nextPendingRecord);
      } else {
        setModalFeedbackBanner(
          (webhookUrl || '').trim()
            ? 'Nota e feedback salvos e sincronizados com a Plan Mestra!'
            : 'Nota e feedback salvos localmente neste navegador!'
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
      'Data;Serie;Turma;Disciplina;Codigo Plan Mestra;Periodo;Referencia;Avaliacao;Aluno;Email;Nota;Pontos;Percentual;Tempo;Alertas;Status;Feedback\n';
    const rows = filteredResults
      .map((r) =>
        [
          r.submittedAt ? new Date(r.submittedAt).toLocaleString('pt-BR') : '',
          r.year,
          r.studentClass,
          r.subject,
          r.planMestraCode || r.payload?.planMestraCode || '',
          r.examPeriod || r.payload?.examPeriod || '',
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
          r.payload?.teacherFeedback ?? '',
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

  const hasActiveFilters =
    filterYear !== 'ALL' ||
    filterClass !== 'ALL' ||
    filterSubject !== 'ALL' ||
    filterExamId !== 'ALL' ||
    filterPeriod !== 'ALL' ||
    filterCategory !== 'ALL' ||
    filterStatus !== 'ALL' ||
    search.trim() !== '';

  const resetAllFilters = () => {
    setSearch('');
    setFilterYear('ALL');
    setFilterClass('ALL');
    setFilterSubject('ALL');
    setFilterExamId('ALL');
    setFilterPeriod('ALL');
    setFilterCategory('ALL');
    setFilterStatus('ALL');
    setSortBy('DATE_DESC');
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
          <div className="mt-1 flex items-center justify-between">
            <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {pendingCorrectionCount}
            </span>
            {pendingCorrectionCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const firstPending = mergedResults.find(
                    (r) => r.correctionStatus === 'Aguardando correção'
                  );
                  if (firstPending) openDetails(firstPending);
                }}
                className="rounded-lg bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
              >
                Corrigir fila
              </button>
            )}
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

      {/* Filtros completos e ações */}
      <div className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/90 dark:bg-zinc-900/60">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar aluno, e-mail, código..."
                className="w-56 rounded-xl border border-zinc-200 bg-zinc-50/70 py-2 pl-8 pr-3 text-xs text-zinc-900 outline-none focus:border-blue-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <select
              value={filterExamId}
              onChange={(e) => setFilterExamId(e.target.value)}
              className="max-w-[240px] rounded-xl border border-blue-500/30 bg-blue-500/[0.05] px-3 py-2 text-xs font-medium text-zinc-800 outline-none dark:border-blue-500/30 dark:bg-blue-950/30 dark:text-zinc-100"
            >
              <option value="ALL">Todas as avaliações (Radar / Estatísticas)</option>
              {availableExamsForFilter.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.planMestraCode ? `[${ex.planMestraCode}] ` : ''}
                  {ex.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                Limpar filtros
              </button>
            )}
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

        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-200/70 pt-3 dark:border-zinc-800/70">
          <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />

          <select
            value={filterYear}
            onChange={(e) => {
              setFilterYear(e.target.value);
              setFilterClass('ALL');
              setFilterSubject('ALL');
            }}
            className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="ALL">Todas as séries</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.label}
              </option>
            ))}
          </select>

          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="ALL">Todas as turmas</option>
            {availableClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="max-w-[190px] rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="ALL">Todas as disciplinas</option>
            {availableSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={filterPeriod}
            onChange={(e) => setFilterPeriod(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="ALL">Todos os períodos</option>
            <option value="1º Período">1º Período</option>
            <option value="2º Período">2º Período</option>
            <option value="3º Período">3º Período</option>
            <option value="4º Período">4º Período</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="ALL">Todos os tipos</option>
            <option value="Parcial">Parcial</option>
            <option value="Qualitativa">Qualitativa</option>
            <option value="Global">Global</option>
            <option value="Recuperação">Recuperação</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="ALL">Todos os status</option>
            <option value="PENDING">Aguardando correção</option>
            <option value="GRADED">Corrigidas</option>
            <option value="ALERTS">Com alertas anti-cola</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="ml-auto rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="DATE_DESC">Ordenar: Mais recentes</option>
            <option value="GRADE_DESC">Ordenar: Maior nota</option>
            <option value="GRADE_ASC">Ordenar: Menor nota</option>
            <option value="ALERTS_DESC">Ordenar: Mais alertas</option>
            <option value="NAME_ASC">Ordenar: Nome (A–Z)</option>
          </select>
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

      {/* Radar de Pendências + Estatísticas por Questão (quando uma avaliação é selecionada) */}
      {deliveryRadar && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Card Radar: Quem ainda não entregou */}
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserX className="h-4 w-4 text-amber-500" />
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Radar de Entregas · {deliveryRadar.deliveredCount}/{deliveryRadar.totalEligible}{' '}
                    ({deliveryRadar.percentage}%)
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    {deliveryRadar.missing.length === 0
                      ? 'Todos os alunos elegíveis entregaram esta avaliação!'
                      : `${deliveryRadar.missing.length} aluno(s) ainda não entregaram`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {deliveryRadar.missing.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyMissingList}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    {copiedMissing ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedMissing ? 'Copiado!' : 'Copiar pendentes'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMissingList((v) => !v)}
                  className="rounded-lg border border-zinc-200 px-2 py-1 text-[11px] text-zinc-500 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                >
                  {showMissingList ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>

            {/* Barra de progresso */}
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${deliveryRadar.percentage}%` }}
              />
            </div>

            {showMissingList && deliveryRadar.missing.length > 0 && (
              <div className="mt-3 max-h-48 divide-y divide-zinc-200/70 overflow-y-auto rounded-xl border border-zinc-200/80 bg-zinc-50/60 text-xs dark:divide-zinc-800/70 dark:border-zinc-800 dark:bg-zinc-950/60">
                {deliveryRadar.missing.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                        {s.name}
                      </div>
                      <div className="truncate font-mono text-[10px] text-zinc-500">
                        {s.email}
                      </div>
                    </div>
                    <span className="shrink-0 rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      {s.className}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card Estatísticas por Questão */}
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-blue-500" />
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Desempenho por Questão
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Aproveitamento médio da turma para guiar revisão em sala
                  </p>
                </div>
              </div>
              {questionStats.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowQuestionStats((v) => !v)}
                  className="rounded-lg border border-zinc-200 px-2 py-1 text-[11px] text-zinc-500 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                >
                  {showQuestionStats ? 'Ocultar' : 'Mostrar'}
                </button>
              )}
            </div>

            {questionStats.length === 0 ? (
              <p className="mt-4 text-xs text-zinc-500">
                Nenhuma entrega com detalhamento de questões encontrada para os filtros atuais.
              </p>
            ) : (
              showQuestionStats && (
                <div className="mt-3 max-h-56 space-y-2.5 overflow-y-auto pr-1 text-xs">
                  {questionStats.map((qs) => {
                    const barColor =
                      qs.avgPct === null
                        ? 'bg-zinc-400'
                        : qs.avgPct >= 70
                          ? 'bg-emerald-500'
                          : qs.avgPct >= 40
                            ? 'bg-amber-500'
                            : 'bg-red-500';
                    return (
                      <div key={qs.questionId} className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="font-mono font-bold text-zinc-500">
                              Q{qs.index}
                            </span>
                            <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                              {qs.title}
                            </span>
                            <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                              {getQuestionTypeTag(qs.type)}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
                            {qs.avgPct !== null ? `${qs.avgPct}%` : 'Pendente'}
                            <span className="ml-1 font-normal text-zinc-400">
                              ({qs.fullCreditCount}/{qs.gradedAttempts} total
                              {qs.pendingCount > 0 ? `, ${qs.pendingCount} pend.` : ''})
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            className={`h-full rounded-full transition-all ${barColor}`}
                            style={{ width: `${qs.avgPct ?? 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </div>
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
                    Nenhuma entrega encontrada com os filtros atuais.
                  </td>
                </tr>
              ) : (
                filteredResults.map((r) => {
                  const isPending = r.correctionStatus === 'Aguardando correção';
                  const hasFeedback =
                    Boolean(r.payload?.teacherFeedback) ||
                    (r.payload?.questions ?? []).some((q) => Boolean(q.teacherFeedback));
                  return (
                    <tr
                      key={r.recordId}
                      className="transition hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100">
                          <span>{r.studentName}</span>
                          {hasFeedback && (
                            <MessageSquareText
                              className="h-3.5 w-3.5 text-blue-500"
                              title="Possui feedback docente"
                            />
                          )}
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
                          {isPending ? 'Corrigir' : 'Detalhes'}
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

      {/* Modal de Detalhes, Correção Ágil e Feedback Docente */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {selectedRecord.studentName} · {selectedRecord.studentClass}
                </h3>
                <p className="text-xs text-zinc-500">
                  {selectedRecord.examTitle} ({selectedRecord.subject})
                  {selectedIndexInFiltered >= 0
                    ? ` · Entrega ${selectedIndexInFiltered + 1} de ${filteredResults.length}`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {selectedIndexInFiltered >= 0 && filteredResults.length > 1 && (
                  <>
                    <button
                      type="button"
                      disabled={selectedIndexInFiltered <= 0}
                      onClick={() => openDetails(filteredResults[selectedIndexInFiltered - 1])}
                      title="Entrega anterior"
                      className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={selectedIndexInFiltered >= filteredResults.length - 1}
                      onClick={() => openDetails(filteredResults[selectedIndexInFiltered + 1])}
                      title="Próxima entrega"
                      className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
                {nextPendingRecord && (
                  <button
                    type="button"
                    onClick={() => openDetails(nextPendingRecord)}
                    className="rounded-lg bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                  >
                    Próximo pendente
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="rounded-lg p-1 text-zinc-400 hover:text-zinc-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
              <div className="flex flex-wrap gap-2.5">
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/10 px-3 py-1.5 font-semibold text-blue-700 dark:text-blue-300">
                  <Award className="h-4 w-4" />
                  Nota calculada:{' '}
                  {(modalPreview ? modalPreview.effectiveGrade10 : Number(selectedRecord.grade10 ?? 0)).toFixed(1)}{' '}
                  / 10.0
                  {modalPreview && (
                    <span className="font-mono font-normal opacity-80">
                      ({modalPreview.earnedPoints}/{modalPreview.totalPoints} pts)
                    </span>
                  )}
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

              {modalFeedbackBanner && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 font-medium text-emerald-700 dark:text-emerald-300">
                  {modalFeedbackBanner}
                </div>
              )}

              {(selectedRecord.examCategory || selectedRecord.payload?.examCategory) ===
                'Qualitativa' && (
                <div className="space-y-2 rounded-xl border border-violet-500/30 bg-violet-500/[0.06] p-4">
                  <div className="font-semibold text-violet-800 dark:text-violet-300">
                    Soma com Nota Qualitativa (Comportamento / Participação)
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {modalPreview?.sumQual
                      ? `Esta prova vale até ${modalPreview.qualMax} pts (contribuição atual: ${modalPreview.qualContribution ?? 0} pts). Informe abaixo os pontos de comportamento/participação para somar até 10,0.`
                      : 'Informe pontos extras de comportamento/participação para somar com a nota desta avaliação qualitativa (teto 10,0).'}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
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
                    {modalPreview && (
                      <span className="font-mono text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                        Envio para Respostas do Site:{' '}
                        {(modalPreview.finalQualGrade ?? modalPreview.earnedPoints).toFixed(1)} / 10
                      </span>
                    )}
                  </div>
                </div>
              )}

              {(selectedRecord.payload?.questions ?? []).map((q, idx) => {
                const defaultManual = isDefaultManualQuestion(q);
                const isEditingScore = defaultManual || Boolean(unlockedOverrideIds[q.questionId]);

                return (
                  <div
                    key={q.questionId}
                    className="space-y-2.5 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Q{idx + 1}: {q.title}{' '}
                        <span className="font-normal text-zinc-500">
                          ({getQuestionTypeTag(q.type)})
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold">
                          {manualScores[q.questionId] ?? q.pointsEarned} / {q.maxPoints} pts
                        </span>
                        {!defaultManual && (
                          <button
                            type="button"
                            onClick={() =>
                              setUnlockedOverrideIds((prev) => ({
                                ...prev,
                                [q.questionId]: !prev[q.questionId],
                              }))
                            }
                            className="rounded-md border border-zinc-200 px-2 py-0.5 text-[10px] font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            {isEditingScore ? 'Ocultar ajuste' : 'Ajustar nota'}
                          </button>
                        )}
                      </div>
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
                      </div>
                    )}

                    {q.type === 'essay' && (
                      <div className="rounded-lg bg-zinc-50 p-3 whitespace-pre-wrap text-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                        {q.essayText || '(Em branco)'}
                      </div>
                    )}

                    {isEditingScore && (
                      <div className="space-y-2 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="font-medium text-zinc-600 dark:text-zinc-300">
                            Pontuação atribuída (0 a {q.maxPoints}):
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
                            className="w-24 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                            Comentário do professor nesta questão (opcional, visível ao aluno):
                          </label>
                          <input
                            type="text"
                            value={questionFeedbacks[q.questionId] ?? ''}
                            onChange={(e) =>
                              setQuestionFeedbacks((prev) => ({
                                ...prev,
                                [q.questionId]: e.target.value,
                              }))
                            }
                            placeholder="Ex.: Boa lógica, faltou tratar lista vazia."
                            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Feedback Geral do Professor */}
              <div className="space-y-1.5 rounded-xl border border-blue-500/25 bg-blue-500/[0.04] p-4">
                <label className="flex items-center gap-1.5 font-semibold text-blue-800 dark:text-blue-300">
                  <MessageSquareText className="h-4 w-4" />
                  <span>Feedback geral para o aluno (opcional)</span>
                </label>
                <textarea
                  rows={2}
                  value={teacherFeedback}
                  onChange={(e) => setTeacherFeedback(e.target.value)}
                  placeholder="Observação geral que aparecerá para o aluno ao consultar a avaliação concluída..."
                  className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 text-xs text-zinc-800 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 px-6 py-4 dark:border-zinc-800">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span>
                  {(webhookUrl || '').trim()
                    ? 'Salvar atualiza Notas_CodeExam e Respostas do Site'
                    : 'Salvo localmente neste navegador'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:text-zinc-300"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  disabled={isSavingGrade}
                  onClick={() => handleSaveManualGrades({ advanceToNextPending: false })}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                >
                  {isSavingGrade ? 'Salvando...' : 'Salvar Nota & Feedback'}
                </button>
                {nextPendingRecord && (
                  <button
                    type="button"
                    disabled={isSavingGrade}
                    onClick={() => handleSaveManualGrades({ advanceToNextPending: true })}
                    className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                  >
                    Salvar e Próximo Pendente →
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
