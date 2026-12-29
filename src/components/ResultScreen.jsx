import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  CloudUpload,
  Code2,
  Download,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { SUBMIT_WEBHOOK_URL } from '../config';
import { formatDuration } from '../utils/scoring';
import { submitResultToWebhook } from '../utils/sheetsSync';
import { ThemeToggle } from './ThemeToggle';

export function ResultScreen({
  exam,
  recordId,
  studentName,
  studentEmail,
  studentYear,
  studentClass,
  webhookUrl,
  alreadySynced = false,
  initialSyncMessage = '',
  onMarkSynced,
  result,
  timeSpentSeconds,
  tabSwitchLog,
  startedAt,
  finishedAt,
  autoFinished,
  theme,
  onToggleTheme,
  onRestart,
}) {
  const [submitStatus, setSubmitStatus] = useState(() =>
    alreadySynced ? 'sent' : 'idle'
  ); // 'idle' | 'sending' | 'sent' | 'error'
  const [submitMessage, setSubmitMessage] = useState(() =>
    alreadySynced
      ? initialSyncMessage ||
        'Cópia do resultado já sincronizada com a Plan Mestra.'
      : ''
  );
  const sentOnceRef = useRef(alreadySynced);

  const targetWebhook = (webhookUrl || SUBMIT_WEBHOOK_URL || '').trim();

  const payload = {
    app: 'CodeExam',
    recordId:
      recordId ||
      `${exam.id}__${(studentEmail || studentName).trim().toLowerCase()}__${finishedAt}`,
    examId: exam.id,
    planMestraCode: exam.planMestraCode ?? '',
    examPeriod: exam.examPeriod ?? '1º Período',
    examCategory: exam.examCategory ?? 'Parcial',
    examTitle: exam.title,
    year: exam.year ?? studentYear ?? '',
    subject: exam.subject ?? '',
    studentName,
    studentEmail: studentEmail ?? '',
    studentYear: studentYear ?? exam.year ?? '',
    studentClass,
    startedAt,
    finishedAt,
    autoFinished: Boolean(autoFinished),
    timeSpentSeconds,
    timeSpentFormatted: formatDuration(timeSpentSeconds),
    score: {
      earnedPoints: result.earnedPoints,
      totalPoints: result.totalPoints,
      autoGradablePoints: result.autoGradablePoints,
      hasManualQuestions: result.hasManualQuestions,
      grade10: result.grade10,
      percentage: result.percentage,
      sumWithQualitative: result.sumWithQualitative,
      qualitativeMaxPoints: result.qualitativeMaxPoints,
      qualitativeContribution: result.qualitativeContribution,
    },
    antiCheat: {
      tabSwitchCount: tabSwitchLog.length,
      events: tabSwitchLog,
    },
    questions: result.questionResults,
  };

  const sendToWebhook = async () => {
    if (!targetWebhook) return;
    setSubmitStatus('sending');
    setSubmitMessage('');
    try {
      const res = await submitResultToWebhook(targetWebhook, payload);
      setSubmitStatus('sent');
      const syncedSite = Boolean(res?.data?.syncedToSiteResponses);
      const wasDedup = Boolean(res?.data?.deduplicated);
      const msg = wasDedup
        ? 'Resultado já registrado na Plan Mestra (reenvio deduplicado automaticamente).'
        : syncedSite
          ? 'Cópia enviada com sucesso para a Plan Mestra (Notas_CodeExam + Respostas do Site / Boletim).'
          : 'Cópia do resultado enviada com sucesso para a Plan Mestra / API configurada.';
      setSubmitMessage(msg);
      onMarkSynced?.(msg);
    } catch (err) {
      setSubmitStatus('error');
      setSubmitMessage(
        `Não foi possível enviar automaticamente (${err instanceof Error ? err.message : 'erro de rede'}). Use o download do JSON como comprovante.`
      );
    }
  };

  useEffect(() => {
    if (targetWebhook && !sentOnceRef.current) {
      sentOnceRef.current = true;
      sendToWebhook();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownloadJson = () => {
    const safeName = studentName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    // Se o gabarito estiver ocultado pelo professor, omite gabarito e acerto individual no arquivo baixado pelo aluno
    const downloadablePayload =
      exam.showCorrectionOnResult === false
        ? {
            ...payload,
            questions: payload.questions.map((q) => {
              if (q.type !== 'multiple_choice') return q;
              const {
                correctOption,
                displayCorrectOption,
                isCorrect,
                pointsEarned,
                ...rest
              } = q;
              return rest;
            }),
          }
        : payload;

    const blob = new Blob([JSON.stringify(downloadablePayload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `codeexam-${exam.id}-${safeName || 'aluno'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#09090b]">
      <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/85">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-white dark:text-zinc-900">
              <Code2 className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              CodeExam · Resultado
            </span>
          </div>
          <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 animate-fade-up">
        {autoFinished && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-300">
            <Clock className="h-4 w-4 shrink-0" />
            <span>O tempo limite da prova expirou e sua avaliação foi finalizada automaticamente.</span>
          </div>
        )}

        {/* Cartão Principal de Nota */}
        <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                {exam.year && (
                  <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-blue-600 dark:text-blue-400">
                    {exam.year}
                  </span>
                )}
                {exam.subject && (
                  <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {exam.subject}
                  </span>
                )}
              </div>
              <span className="mt-2 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {exam.title}
              </span>
              <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {studentName}
              </h1>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {studentClass}
                {studentEmail ? ` · ${studentEmail}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-4 rounded-2xl border border-zinc-200/80 bg-zinc-50 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-950/70">
              <Award className="h-9 w-9 text-blue-600 dark:text-blue-400" />
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  {result.hasManualQuestions ? 'Nota Parcial (Automática)' : 'Nota Final'}
                </div>
                <div className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {result.grade10.toFixed(1)}{' '}
                  <span className="text-sm font-medium text-zinc-400">/ 10.0</span>
                </div>
                <div className="text-xs text-zinc-500">
                  {result.earnedPoints} /{' '}
                  {result.hasManualQuestions ? result.autoGradablePoints : result.totalPoints} pts (
                  {result.percentage}%)
                </div>
                {result.sumWithQualitative && result.qualitativeContribution !== null && (
                  <div className="mt-1 text-[11px] font-semibold text-violet-600 dark:text-violet-300">
                    Soma Qualitativa{result.hasManualQuestions ? ' (parcial)' : ''}: +
                    {result.qualitativeContribution.toFixed(1)} /{' '}
                    {result.qualitativeMaxPoints} pts
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <Clock className="h-4 w-4 text-blue-500" />
                <span>Tempo gasto</span>
              </div>
              <p className="mt-1 font-mono text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {formatDuration(timeSpentSeconds)}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <AlertTriangle
                  className={`h-4 w-4 ${tabSwitchLog.length > 0 ? 'text-amber-500' : 'text-emerald-500'}`}
                />
                <span>Trocas de aba / foco</span>
              </div>
              <p className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {tabSwitchLog.length}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span>Questões respondidas</span>
              </div>
              <p className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {result.questionResults.filter((q) => q.answered).length} /{' '}
                {result.questionResults.length}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Download className="h-4 w-4" />
                Baixar Relatório (.json)
              </button>

              {targetWebhook && (
                <button
                  type="button"
                  onClick={sendToWebhook}
                  disabled={submitStatus === 'sending'}
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {submitStatus === 'sending' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CloudUpload className="h-4 w-4" />
                  )}
                  {submitStatus === 'sent' ? 'Reenviar para Planilha/API' : 'Enviar Resultado'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-4 py-2.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Voltar ao Início
            </button>
          </div>

          {targetWebhook && submitMessage && (
            <div
              className={`mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                submitStatus === 'sent'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
              }`}
            >
              {submitMessage}
            </div>
          )}

          {!targetWebhook && (
            <p className="mt-3 text-xs text-zinc-500">
              Modo offline ativo. Baixe o arquivo <code>.json</code> como comprovante ou configure um webhook no Painel do Professor.
            </p>
          )}
        </section>

        {/* Detalhamento por Questão */}
        <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Desempenho por Questão
          </h2>

          <div className="mt-4 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
            {result.questionResults.map((q, idx) => {
              const hideCorrection =
                q.type === 'multiple_choice' && exam.showCorrectionOnResult === false;
              const isManual = Boolean(q.manualGradingPending);
              const isFull = q.pointsEarned === q.maxPoints;
              const isPartial = q.pointsEarned > 0 && q.pointsEarned < q.maxPoints;

              return (
                <div
                  key={q.questionId}
                  className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    {hideCorrection || isManual ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-500" />
                    ) : isFull ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                    ) : isPartial ? (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                    )}

                    <div>
                      <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        Questão {idx + 1}: {q.title}
                      </div>

                      {q.type === 'multiple_choice' ? (
                        <div className="mt-1 text-xs text-zinc-500">
                          Sua resposta:{' '}
                          <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-200">
                            {q.displaySelectedOption ?? q.selectedOption ?? 'Em branco'}
                          </span>
                          {exam.showCorrectionOnResult !== false ? (
                            <>
                              {' '}
                              · Gabarito:{' '}
                              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                {q.displayCorrectOption ?? q.correctOption}
                              </span>
                            </>
                          ) : (
                            ' · Gabarito ocultado pelo professor'
                          )}
                        </div>
                      ) : q.type === 'essay' ? (
                        <div className="mt-1 space-y-1 text-xs text-zinc-500">
                          <div>
                            {q.answered
                              ? 'Resposta dissertativa enviada · Aguardando correção do professor'
                              : 'Em branco · Aguardando correção'}
                          </div>
                          {q.essayText && (
                            <p className="line-clamp-2 max-w-xl rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[11px] text-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300">
                              {q.essayText}
                            </p>
                          )}
                        </div>
                      ) : isManual ? (
                        <div className="mt-1 text-xs text-zinc-500">
                          Projeto Web enviado · Aguardando revisão do professor
                        </div>
                      ) : (
                        <div className="mt-1 text-xs text-zinc-500">
                          {q.type === 'sql'
                            ? 'Consultas SQL aprovadas:'
                            : q.type === 'web'
                              ? 'Verificações Web aprovadas:'
                              : 'Casos de teste aprovados:'}{' '}
                          <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                            {q.passedTests} / {q.totalTests}
                          </span>
                          {!q.tested && ' (avaliado na entrega)'}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 self-start rounded-lg bg-zinc-100 px-3 py-1.5 font-mono text-xs font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200 sm:self-center">
                    {isManual
                      ? 'Aguard. correção'
                      : hideCorrection
                        ? 'Registrada'
                        : `${q.pointsEarned} / ${q.maxPoints} pts`}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
