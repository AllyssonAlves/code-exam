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
      : 'border-zinc-200/80 bg-zinc-100/80 text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100';

  const progressPct = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/85">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-white dark:text-zinc-900">
            <Code2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {examTitle}
            </h1>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {studentName}
              {studentClass ? ` · ${studentClass}` : ''}
              {examSubject ? ` · ${examSubject}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <div
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-100/70 px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            title="Questões respondidas"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>
              {answeredCount}/{totalQuestions}
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              tabSwitchCount > 0
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                : 'border-zinc-200/80 bg-zinc-100/70 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
            }`}
            title="Quantidade de saídas de aba ou perda de foco registradas"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>
              {tabSwitchCount} {tabSwitchCount === 1 ? 'alerta' : 'alertas'}
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-mono text-sm font-semibold tabular-nums ${timerClasses}`}
            title="Tempo restante"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{formatDuration(remainingSeconds)}</span>
          </div>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          <button
            type="button"
            onClick={onRequestFinish}
            disabled={isFinishing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isFinishing ? 'Finalizando...' : 'Finalizar'}</span>
          </button>
        </div>
      </div>

      {/* Barra sutil de progresso */}
      <div className="h-[2px] w-full bg-zinc-200/60 dark:bg-zinc-800/60">
        <div
          className="h-full bg-blue-600 transition-all duration-300 dark:bg-blue-500"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </header>
  );
}
