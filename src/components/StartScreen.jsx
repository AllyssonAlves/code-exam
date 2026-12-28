import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Code2,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  Layers,
  Play,
  ShieldAlert,
  Terminal,
  User,
  Users,
} from 'lucide-react';
import { PROJECTS_SITE } from '../config';
import { ThemeToggle } from './ThemeToggle';

export function StartScreen({ years, exams, theme, onToggleTheme, onStartExam }) {
  const [studentName, setStudentName] = useState('');
  const [selectedYear, setSelectedYear] = useState(years[0]?.id ?? '');
  const [studentClass, setStudentClass] = useState(years[0]?.classes?.[0] ?? '');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');
  const [error, setError] = useState('');

  const currentYearObj = useMemo(
    () => years.find((y) => y.id === selectedYear) ?? years[0],
    [years, selectedYear]
  );

  const availableClasses = useMemo(
    () => currentYearObj?.classes ?? [],
    [currentYearObj]
  );

  // Ao trocar de Série/Ano, garante que uma Turma válida daquele Ano seja selecionada
  useEffect(() => {
    if (!availableClasses.includes(studentClass)) {
      setStudentClass(availableClasses[0] ?? '');
    }
  }, [availableClasses, studentClass]);

  // Provas permitidas apenas para o Ano + Turma selecionados
  const examsForStudentClass = useMemo(() => {
    return exams.filter((exam) => {
      if (exam.year !== selectedYear) return false;
      if (Array.isArray(exam.allowedClasses) && exam.allowedClasses.length > 0) {
        return exam.allowedClasses.includes(studentClass);
      }
      return true;
    });
  }, [exams, selectedYear, studentClass]);

  // Disciplinas do Ano que possuem provas visíveis para a Turma selecionada
  const availableSubjects = useMemo(() => {
    const subjectsWithExams = new Set(examsForStudentClass.map((e) => e.subject));
    const orderedSubjects = currentYearObj?.subjects ?? [];
    const filtered = orderedSubjects.filter((subj) => subjectsWithExams.has(subj));
    // Inclui eventual disciplina extra definida diretamente no exame caso não esteja em year.subjects
    for (const exam of examsForStudentClass) {
      if (exam.subject && !filtered.includes(exam.subject)) {
        filtered.push(exam.subject);
      }
    }
    return filtered;
  }, [currentYearObj, examsForStudentClass]);

  // Mantém disciplina selecionada sempre válida para a Turma atual
  useEffect(() => {
    if (!availableSubjects.includes(selectedSubject)) {
      setSelectedSubject(availableSubjects[0] ?? '');
    }
  }, [availableSubjects, selectedSubject]);

  // Provas filtradas por Ano + Turma + Disciplina
  const filteredExams = useMemo(() => {
    return examsForStudentClass.filter((exam) => exam.subject === selectedSubject);
  }, [examsForStudentClass, selectedSubject]);

  // Mantém prova selecionada sempre válida na lista filtrada
  useEffect(() => {
    if (!filteredExams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(filteredExams[0]?.id ?? '');
    }
  }, [filteredExams, selectedExamId]);

  const selectedExam = useMemo(
    () => filteredExams.find((e) => e.id === selectedExamId) ?? null,
    [filteredExams, selectedExamId]
  );

  const handleSelectYear = (yearId) => {
    setSelectedYear(yearId);
    const nextYear = years.find((y) => y.id === yearId);
    setStudentClass(nextYear?.classes?.[0] ?? '');
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = studentName.trim();

    if (!trimmedName) {
      setError('Informe seu nome completo para iniciar a prova.');
      return;
    }
    if (!selectedYear || !studentClass) {
      setError('Selecione sua série (Ano) e turma.');
      return;
    }
    if (!selectedExam) {
      setError('Não há avaliação disponível para esta turma e disciplina no momento.');
      return;
    }

    setError('');
    onStartExam({
      studentName: trimmedName,
      studentYear: selectedYear,
      studentClass,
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
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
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

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="mb-8 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
            <Terminal className="h-3.5 w-3.5" />
            <span>Execução Python 100% no Navegador via Pyodide</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Avaliação Prática e Teórica de Computação
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
            Selecione sua série (1º, 2º ou 3º Ano), sua turma e a disciplina para visualizar apenas as avaliações destinadas à sua turma.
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
              Cada turma visualiza exclusivamente suas próprias disciplinas e avaliações.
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

              {/* Seletor de Série / Ano */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Série / Ano
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {years.map((year) => {
                    const isActive = year.id === selectedYear;
                    return (
                      <button
                        key={year.id}
                        type="button"
                        onClick={() => handleSelectYear(year.id)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          isActive
                            ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {year.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Seletor de Turma */}
              <div>
                <label
                  htmlFor="studentClass"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  Turma ({selectedYear})
                </label>
                <div className="relative">
                  <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    id="studentClass"
                    value={studentClass}
                    onChange={(e) => setStudentClass(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {availableClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Seletor de Disciplina */}
              <div>
                <label
                  htmlFor="subjectSelect"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  Disciplina
                </label>
                <div className="relative">
                  <Layers className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    id="subjectSelect"
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    disabled={availableSubjects.length === 0}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {availableSubjects.length === 0 ? (
                      <option value="">Nenhuma disciplina com prova liberada</option>
                    ) : (
                      availableSubjects.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Seletor de Prova Disponível */}
              <div>
                <label
                  htmlFor="examSelect"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  Prova disponível para {studentClass}
                </label>
                <select
                  id="examSelect"
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  disabled={filteredExams.length === 0}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {filteredExams.length === 0 ? (
                    <option value="">Nenhuma prova disponível</option>
                  ) : (
                    filteredExams.map((exam) => (
                      <option key={exam.id} value={exam.id}>
                        {exam.title} ({exam.durationMinutes} min)
                      </option>
                    ))
                  )}
                </select>
              </div>

              {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={!selectedExam}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-4 w-4 fill-current" />
                Iniciar Prova
              </button>
            </div>
          </form>

          {/* Detalhes e Instruções da Prova */}
          {selectedExam ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                      {selectedExam.year}
                    </span>
                    <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      {selectedExam.subject}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      Turma: {studentClass}
                    </span>
                  </div>
                  <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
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
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900/50 lg:col-span-7">
              <BookOpen className="h-10 w-10 text-slate-400" />
              <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                Nenhuma avaliação disponível para {studentClass}
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Verifique se você selecionou a série e a turma corretas ou aguarde a liberação da prova pelo professor.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
