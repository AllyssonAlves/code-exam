import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Code2,
  Send,
} from 'lucide-react';
import { formatDuration } from '../utils/scoring';
import { ThemeToggle } from './ThemeToggle';

export function Header({
  examTitle,
  examSubject,
  studentName,
  studentClass,
  remainingSeconds,
  answeredCount,
  totalQuestions,
  tabSwitchCount,
  theme,
  onToggleTheme,
  onRequestFinish,
  isFinishing,
}) {
  const isCriticalTime = remainingSeconds <= 60;
  const isWarningTime = remainingSeconds <= 300 && !isCriticalTime;

  const timerClasses = isCriticalTime
    ? 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 animate-pulse'
    : isWarningTime
      ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
      : 'border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
            <Code2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-slate-900 dark:text-white sm:text-base">
              {examTitle}
            </h1>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Aluno(a): <span className="font-medium text-slate-700 dark:text-slate-300">{studentName}</span>
              {studentClass ? ` • ${studentClass}` : ''}
              {examSubject ? ` • ${examSubject}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Progresso */}
          <div
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            title="Questões respondidas"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>
              {answeredCount}/{totalQuestions} respondidas
            </span>
          </div>

          {/* Alertas de saída de aba */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              tabSwitchCount > 0
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
            }`}
            title="Quantidade de saídas de aba ou perda de foco registradas"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>
              {tabSwitchCount} {tabSwitchCount === 1 ? 'alerta' : 'alertas'}
            </span>
          </div>

          {/* Cronômetro */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${timerClasses}`}
            title="Tempo restante"
          >
            <Clock className="h-4 w-4" />
            <span>{formatDuration(remainingSeconds)}</span>
          </div>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          <button
            type="button"
            onClick={onRequestFinish}
            disabled={isFinishing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isFinishing ? 'Finalizando...' : 'Finalizar Prova'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
