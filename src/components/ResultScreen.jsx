import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  CloudUpload,
  Code2,
  Download,
  ExternalLink,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { PROJECTS_SITE, SUBMIT_WEBHOOK_URL } from '../config';
import { formatDuration } from '../utils/scoring';
import { ThemeToggle } from './ThemeToggle';

export function ResultScreen({
  exam,
  studentName,
  studentYear,
  studentClass,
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
  const [submitStatus, setSubmitStatus] = useState('idle'); // 'idle' | 'sending' | 'sent' | 'error'
  const [submitMessage, setSubmitMessage] = useState('');

  const payload = {
    app: 'CodeExam',
    examId: exam.id,
    examTitle: exam.title,
    year: exam.year ?? studentYear ?? '',
    subject: exam.subject ?? '',
    studentName,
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
      grade10: result.grade10,
      percentage: result.percentage,
    },
    antiCheat: {
      tabSwitchCount: tabSwitchLog.length,
      events: tabSwitchLog,
    },
    questions: result.questionResults,
  };

  const sendToWebhook = async () => {
    if (!SUBMIT_WEBHOOK_URL) return;
    setSubmitStatus('sending');
    setSubmitMessage('');
    try {
      const response = await fetch(SUBMIT_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      setSubmitStatus('sent');
      setSubmitMessage('Resultado enviado com sucesso para o servidor configurado.');
    } catch (err) {
      setSubmitStatus('error');
      setSubmitMessage(
        `Não foi possível enviar automaticamente (${err instanceof Error ? err.message : 'erro de rede'}). Use o download do JSON como comprovante.`
      );
    }
  };

  // Dispara envio automático se SUBMIT_WEBHOOK_URL estiver configurado
  useEffect(() => {
    if (SUBMIT_WEBHOOK_URL) {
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

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Code2 className="h-5 w-5" />
            </div>
            <span className="text-base font-bold text-slate-900 dark:text-white">
              CodeExam — Resultado
            </span>
          </div>
          <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {autoFinished && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-300">
            <Clock className="h-4 w-4 shrink-0" />
            <span>O tempo limite da prova expirou e sua avaliação foi finalizada automaticamente.</span>
          </div>
        )}

        {/* Cartão Principal de Nota */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {exam.year && (
                  <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                    {exam.year}
                  </span>
                )}
                {exam.subject && (
                  <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                    {exam.subject}
                  </span>
                )}
              </div>
              <span className="mt-1.5 block text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {exam.title}
              </span>
              <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {studentName}
              </h1>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Turma: <span className="font-medium text-slate-700 dark:text-slate-300">{studentClass}</span>
              </p>
            </div>

            <div className="flex items-center gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 px-6 py-4 dark:border-blue-900/60 dark:bg-blue-950/40">
              <Award className="h-10 w-10 text-blue-600 dark:text-blue-400" />
              <div>
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Nota Final
                </div>
                <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {result.grade10.toFixed(1)}{' '}
                  <span className="text-sm font-medium text-slate-500">/ 10.0</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {result.earnedPoints} / {result.totalPoints} pts ({result.percentage}%)
                </div>
              </div>
            </div>
          </div>

          {/* Métricas */}
          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-200 pt-5 dark:border-slate-800 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Clock className="h-4 w-4 text-blue-500" />
                <span>Tempo gasto</span>
              </div>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                {formatDuration(timeSpentSeconds)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <AlertTriangle
                  className={`h-4 w-4 ${tabSwitchLog.length > 0 ? 'text-amber-500' : 'text-emerald-500'}`}
                />
                <span>Trocas de aba / foco</span>
              </div>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {tabSwitchLog.length}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span>Questões respondidas</span>
              </div>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {result.questionResults.filter((q) => q.answered).length} /{' '}
                {result.questionResults.length}
              </p>
            </div>
          </div>

          {/* Ações de Exportação / Webhook */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
              >
                <Download className="h-4 w-4" />
                Baixar Relatório (.json)
              </button>

              {SUBMIT_WEBHOOK_URL && (
                <button
                  type="button"
                  onClick={sendToWebhook}
                  disabled={submitStatus === 'sending'}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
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

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={PROJECTS_SITE.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60"
              >
                <span>{PROJECTS_SITE.label}</span>
                <ExternalLink className="h-4 w-4" />
              </a>

              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" />
                Voltar ao Início
              </button>
            </div>
          </div>

          {SUBMIT_WEBHOOK_URL && submitMessage && (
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

          {!SUBMIT_WEBHOOK_URL && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Modo offline ativo (nenhuma URL de webhook configurada em <code>src/config.js</code>). Baixe o arquivo <code>.json</code> e envie ao professor.
            </p>
          )}
        </section>

        {/* Detalhamento por Questão */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Desempenho por Questão
          </h2>

          <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
            {result.questionResults.map((q, idx) => {
              const isFull = q.pointsEarned === q.maxPoints;
              const isPartial = q.pointsEarned > 0 && q.pointsEarned < q.maxPoints;

              return (
                <div
                  key={q.questionId}
                  className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    {isFull ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                    ) : isPartial ? (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                    )}

                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        Questão {idx + 1}: {q.title}
                      </div>

                      {q.type === 'multiple_choice' ? (
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Sua resposta:{' '}
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                            {q.selectedOption ?? 'Em branco'}
                          </span>{' '}
                          • Gabarito:{' '}
                          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            {q.correctOption}
                          </span>
                        </div>
                      ) : (
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Casos de teste aprovados:{' '}
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {q.passedTests} / {q.totalTests}
                          </span>
                          {!q.tested && ' (avaliado na entrega)'}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 self-start rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200 sm:self-center">
                    {q.pointsEarned} / {q.maxPoints} pts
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
