import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Code2,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  LogOut,
  Mail,
  Play,
  Shield,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { PROJECTS_SITE } from '../config';
import { verifyPassword } from '../utils/crypto';
import { ThemeToggle } from './ThemeToggle';

export function StartScreen({
  years,
  exams,
  students,
  settings,
  authenticatedStudent,
  onStudentLogin,
  onStudentLogout,
  onOpenTeacherPanel,
  theme,
  onToggleTheme,
  onStartExam,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');

  // Garante que os dados do aluno logado reflitam edições recentes feitas no Painel do Professor
  const currentStudent = useMemo(() => {
    if (!authenticatedStudent) return null;
    const matched = students.find((s) => s.id === authenticatedStudent.id);
    if (!matched || matched.active === false) return null;
    return matched;
  }, [authenticatedStudent, students]);

  // Provas publicadas permitidas exclusivamente para a Série + Turma do aluno autenticado
  const examsForStudent = useMemo(() => {
    if (!currentStudent) return [];
    return exams.filter((exam) => {
      if (exam.published === false) return false;
      if (exam.year !== currentStudent.year) return false;
      if (Array.isArray(exam.allowedClasses) && exam.allowedClasses.length > 0) {
        return exam.allowedClasses.includes(currentStudent.className);
      }
      return true;
    });
  }, [exams, currentStudent]);

  // Disciplinas disponíveis para a turma do aluno
  const availableSubjects = useMemo(() => {
    if (!currentStudent) return [];
    const yearConfig = years.find((y) => y.id === currentStudent.year);
    const subjectsWithExams = new Set(examsForStudent.map((e) => e.subject));
    const ordered = (yearConfig?.subjects ?? []).filter((s) => subjectsWithExams.has(s));
    for (const exam of examsForStudent) {
      if (exam.subject && !ordered.includes(exam.subject)) {
        ordered.push(exam.subject);
      }
    }
    return ordered;
  }, [years, currentStudent, examsForStudent]);

  useEffect(() => {
    if (!availableSubjects.includes(selectedSubject)) {
      setSelectedSubject(availableSubjects[0] ?? '');
    }
  }, [availableSubjects, selectedSubject]);

  const filteredExams = useMemo(() => {
    if (!selectedSubject) return examsForStudent;
    return examsForStudent.filter((e) => e.subject === selectedSubject);
  }, [examsForStudent, selectedSubject]);

  useEffect(() => {
    if (!filteredExams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(filteredExams[0]?.id ?? '');
    }
  }, [filteredExams, selectedExamId]);

  const selectedExam = useMemo(
    () => filteredExams.find((e) => e.id === selectedExamId) ?? null,
    [filteredExams, selectedExamId]
  );

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setLoginError('Informe um e-mail institucional válido.');
      return;
    }

    const requiredDomain = (settings?.allowedEmailDomain ?? '').trim().toLowerCase();
    if (requiredDomain) {
      const domainSuffix = requiredDomain.startsWith('@')
        ? requiredDomain
        : `@${requiredDomain}`;
      if (!normalizedEmail.endsWith(domainSuffix)) {
        setLoginError(`Utilize seu e-mail institucional (${domainSuffix}).`);
        return;
      }
    }

    if (!password) {
      setLoginError('Informe a senha fornecida pelo professor.');
      return;
    }

    setIsLoggingIn(true);
    setLoginError('');
    try {
      const student = students.find(
        (s) => s.email.trim().toLowerCase() === normalizedEmail
      );

      if (!student) {
        setLoginError('E-mail institucional não encontrado. Verifique com seu professor.');
        return;
      }

      if (student.active === false) {
        setLoginError('Seu acesso está temporariamente desativado. Procure o professor.');
        return;
      }

      const valid = await verifyPassword(password, student.passwordHash);
      if (!valid) {
        setLoginError('Senha incorreta. Caso tenha esquecido, peça o reset ao professor.');
        return;
      }

      setPassword('');
      onStudentLogin({
        id: student.id,
        name: student.name,
        email: student.email,
        year: student.year,
        className: student.className,
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const mcCount = selectedExam?.questions.filter((q) => q.type === 'multiple_choice').length ?? 0;
  const codeCount = selectedExam?.questions.filter((q) => q.type === 'coding').length ?? 0;
  const totalPoints =
    selectedExam?.questions.reduce((acc, q) => acc + Number(q.points ?? 1), 0) ?? 0;

  return (
    <div className="relative flex min-h-screen flex-col bg-zinc-50 dark:bg-[#09090b]">
      {/* Fundo minimalista com brilho sutil */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-gradient-to-b from-blue-500/[0.04] via-transparent to-transparent dark:from-blue-500/[0.07]"
      />

      {/* Topbar Minimalista */}
      <header className="sticky top-0 z-20 border-b border-zinc-200/70 bg-white/80 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-white dark:text-zinc-900">
              <Code2 className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              CodeExam
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={PROJECTS_SITE.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <span className="hidden sm:inline">{PROJECTS_SITE.label}</span>
              <span className="sm:hidden">Projetos</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>

            <button
              type="button"
              onClick={onOpenTeacherPanel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Shield className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Área do Professor</span>
            </button>

            <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        {!currentStudent ? (
          /* TELA DE LOGIN DO ALUNO (MINIMALISTA) */
          <div className="mx-auto w-full max-w-md animate-fade-up">
            <div className="mb-8 text-center">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-3 py-1 text-[11px] font-medium text-zinc-600 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Ambiente Python no Navegador
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Entrar na Avaliação
              </h1>
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                Use seu e-mail institucional e a senha gerada pelo professor para acessar suas provas.
              </p>
            </div>

            <form
              onSubmit={handleLoginSubmit}
              className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/90 dark:bg-zinc-900/60 sm:p-7"
            >
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="loginEmail"
                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    E-mail institucional
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      id="loginEmail"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nome.sobrenome@aluno.ce.gov.br"
                      className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 py-2.5 pl-9 pr-3 text-sm text-zinc-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-100 dark:focus:border-blue-500 dark:focus:bg-zinc-950"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="loginPassword"
                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Senha de acesso
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      id="loginPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Digite sua senha"
                      className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 py-2.5 pl-9 pr-10 text-sm text-zinc-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-100 dark:focus:border-blue-500 dark:focus:bg-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                    {loginError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  <span>{isLoggingIn ? 'Verificando...' : 'Acessar Minhas Provas'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>

            <p className="mt-5 text-center text-xs text-zinc-400 dark:text-zinc-500">
              Esqueceu ou precisa redefinir sua senha? Solicite ao professor na sala ou pelo portal.
            </p>
          </div>
        ) : (
          /* PAINEL DO ALUNO AUTENTICADO */
          <div className="space-y-6 animate-fade-up">
            {/* Barra de Identificação do Aluno Autenticado */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-white px-5 py-4 shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {currentStudent.name}
                    </h1>
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {currentStudent.className}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {currentStudent.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onStudentLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sair</span>
              </button>
            </div>

            {examsForStudent.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
                <BookOpen className="h-9 w-9 text-zinc-400" />
                <h2 className="mt-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Nenhuma prova liberada para {currentStudent.className}
                </h2>
                <p className="mt-1 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                  Quando o professor publicar uma avaliação para a sua turma, ela aparecerá automaticamente aqui.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Coluna Esquerda: Disciplinas e Provas da Turma */}
                <div className="space-y-5 lg:col-span-5">
                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Disciplinas ({currentStudent.year})
                    </h2>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {availableSubjects.map((subj) => {
                        const isActive = subj === selectedSubject;
                        return (
                          <button
                            key={subj}
                            type="button"
                            onClick={() => setSelectedSubject(subj)}
                            className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-all ${
                              isActive
                                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                                : 'border-zinc-200/80 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-zinc-700'
                            }`}
                          >
                            {subj}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Avaliações Disponíveis ({currentStudent.className})
                    </h2>
                    <div className="mt-2.5 space-y-2.5">
                      {filteredExams.map((exam) => {
                        const isSelected = exam.id === selectedExam?.id;
                        return (
                          <button
                            key={exam.id}
                            type="button"
                            onClick={() => setSelectedExamId(exam.id)}
                            className={`w-full rounded-2xl border p-4 text-left transition-all ${
                              isSelected
                                ? 'border-blue-600 bg-white ring-1 ring-blue-600 dark:border-blue-500 dark:bg-zinc-900 dark:ring-blue-500'
                                : 'border-zinc-200/80 bg-white/70 hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-zinc-900/40 dark:hover:border-zinc-700'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                {exam.title}
                              </span>
                              <span className="shrink-0 rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                                {exam.durationMinutes}m
                              </span>
                            </div>
                            {exam.subtitle && (
                              <p className="mt-1 line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">
                                {exam.subtitle}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Coluna Direita: Resumo da Prova Selecionada */}
                {selectedExam && (
                  <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60 lg:col-span-7">
                    <div className="border-b border-zinc-200/80 pb-5 dark:border-zinc-800/80">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                        <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-blue-600 dark:text-blue-400">
                          {selectedExam.year}
                        </span>
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {selectedExam.subject}
                        </span>
                      </div>
                      <h2 className="mt-2.5 text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                        {selectedExam.title}
                      </h2>
                      {selectedExam.subtitle && (
                        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                          {selectedExam.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                          <Clock className="h-3.5 w-3.5 text-blue-500" />
                          <span>Duração</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {selectedExam.durationMinutes} min
                        </p>
                      </div>

                      <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                          <FileCheck2 className="h-3.5 w-3.5 text-emerald-500" />
                          <span>Questões</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {selectedExam.questions.length} ({mcCount}T / {codeCount}P)
                        </p>
                      </div>

                      <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                          <BookOpen className="h-3.5 w-3.5 text-indigo-500" />
                          <span>Valor</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {totalPoints} pts
                        </p>
                      </div>

                      <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                          <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                          <span>Colar código</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {selectedExam.blockPaste ? 'Bloqueado' : 'Livre'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Instruções
                      </h3>
                      <ul className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
                        {selectedExam.instructions.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-7 border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80">
                      <button
                        type="button"
                        onClick={() =>
                          onStartExam({
                            studentName: currentStudent.name,
                            studentEmail: currentStudent.email,
                            studentYear: currentStudent.year,
                            studentClass: currentStudent.className,
                            exam: selectedExam,
                          })
                        }
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Iniciar Avaliação</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
