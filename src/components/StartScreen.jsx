import { useState } from 'react';
import {
  BookOpen,
  Clock,
  Code2,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  Play,
  ShieldAlert,
  Terminal,
  User,
  Users,
} from 'lucide-react';
import { PROJECTS_SITE } from '../config';
import { ThemeToggle } from './ThemeToggle';

export function StartScreen({ exams, theme, onToggleTheme, onStartExam }) {
  const [studentName, setStudentName] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id ?? '');
  const [error, setError] = useState('');

  const selectedExam = exams.find((e) => e.id === selectedExamId) ?? exams[0];

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = studentName.trim();
    const trimmedClass = studentClass.trim();

    if (!trimmedName) {
      setError('Informe seu nome completo para iniciar a prova.');
      return;
    }
    if (!trimmedClass) {
      setError('Informe sua turma para iniciar a prova.');
      return;
    }
    if (!selectedExam) {
      setError('Selecione uma avaliação válida.');
      return;
    }

    setError('');
    onStartExam({
      studentName: trimmedName,
      studentClass: trimmedClass,
      exam: selectedExam,
    });
  };

  const mcCount = selectedExam?.questions.filter((q) => q.type === 'multiple_choice').length ?? 0;
  const codeCount = selectedExam?.questions.filter((q) => q.type === 'coding').length ?? 0;
  const totalPoints =
    selectedExam?.questions.reduce((acc, q) => acc + Number(q.points ?? 1), 0) ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Topbar */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Code2 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                CodeExam
              </span>
              <span className="ml-2 rounded-md bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                Open Source
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href={PROJECTS_SITE.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60"
            >
              <span>{PROJECTS_SITE.label}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        <div className="mb-8 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
            <Terminal className="h-3.5 w-3.5" />
            <span>Execução Python 100% no Navegador via Pyodide</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Avaliação Prática e Teórica de Computação
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
            Identifique-se, revise as instruções da prova selecionada e inicie quando estiver pronto. O cronômetro e o monitoramento de foco começam após clicar em iniciar.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Formulário de Identificação */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
              <GraduationCap className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Identificação do Aluno
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Esses dados constarão no relatório final da sua avaliação.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="studentName"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  Nome completo
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="studentName"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Ex.: Maria Clara Oliveira"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="studentClass"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  Turma
                </label>
                <div className="relative">
                  <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="studentClass"
                    type="text"
                    value={studentClass}
                    onChange={(e) => setStudentClass(e.target.value)}
                    placeholder="Ex.: ADS 1º Semestre - Turma A"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="examSelect"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  Prova disponível
                </label>
                <select
                  id="examSelect"
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {exams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.title} ({exam.durationMinutes} min)
                    </option>
                  ))}
                </select>
              </div>

              {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                <Play className="h-4 w-4 fill-current" />
                Iniciar Prova
              </button>
            </div>
          </form>

          {/* Detalhes e Instruções da Prova */}
          {selectedExam && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    Detalhes da Avaliação
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    {selectedExam.title}
                  </h2>
                  {selectedExam.subtitle && (
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {selectedExam.subtitle}
                    </p>
                  )}
                </div>
              </div>

              {/* Métricas rápidas */}
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-blue-500" />
                    <span>Tempo limite</span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                    {selectedExam.durationMinutes} min
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <FileCheck2 className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Questões</span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                    {selectedExam.questions.length} ({mcCount} teór. / {codeCount} cód.)
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <BookOpen className="h-3.5 w-3.5 text-indigo-500" />
                    <span>Pontuação</span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                    {totalPoints} pontos
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                    <span>Colar código</span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                    {selectedExam.blockPaste ? 'Bloqueado' : 'Permitido'}
                  </p>
                </div>
              </div>

              {/* Instruções */}
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Instruções antes de começar
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                  {selectedExam.instructions.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                        {idx + 1}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
