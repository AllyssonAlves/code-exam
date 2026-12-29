import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  LogOut,
  Mail,
  Maximize,
  MessageSquareText,
  Play,
  RefreshCw,
  Shield,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { PROJECTS_SITE } from '../config';
import codeExamHeroImg from '../assets/codeexam-hero.jpg';
import { verifyPassword } from '../utils/crypto';
import { ThemeToggle } from './ThemeToggle';

const ALL_SUBJECTS_KEY = '__ALL__';

export function StartScreen({
  years,
  exams,
  students,
  settings,
  studentSubmissions = {},
  isSyncingSubmissions = false,
  onRefreshSubmissions,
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

  const [selectedSubject, setSelectedSubject] = useState(ALL_SUBJECTS_KEY);
  const [selectedExamId, setSelectedExamId] = useState('');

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

  // Todas as disciplinas configuradas para o Ano do aluno + eventuais disciplinas extras de provas
  const subjectSummaries = useMemo(() => {
    if (!currentStudent) return [];
    const yearConfig = years.find((y) => y.id === currentStudent.year);
    const subjectNames = [...(yearConfig?.subjects ?? [])];
    for (const exam of examsForStudent) {
      if (exam.subject && !subjectNames.includes(exam.subject)) {
        subjectNames.push(exam.subject);
      }
    }

    return subjectNames.map((name) => {
      const subjectExams = examsForStudent.filter((e) => e.subject === name);
      const completedCount = subjectExams.filter((e) => Boolean(studentSubmissions[e.id])).length;
      const pendingCount = subjectExams.length - completedCount;
      return {
        name,
        totalCount: subjectExams.length,
        completedCount,
        pendingCount,
      };
    });
  }, [years, currentStudent, examsForStudent, studentSubmissions]);

  const totalPendingCount = useMemo(
    () => examsForStudent.filter((e) => !studentSubmissions[e.id]).length,
    [examsForStudent, studentSubmissions]
  );

  const totalCompletedCount = examsForStudent.length - totalPendingCount;

  // Ao trocar de aluno, volta para "Todas" para exibir todas as pendências logo no início
  useEffect(() => {
    setSelectedSubject(ALL_SUBJECTS_KEY);
  }, [currentStudent?.id]);

  // Provas visíveis conforme disciplina selecionada, priorizando pendentes
  const filteredExams = useMemo(() => {
    const base =
      selectedSubject === ALL_SUBJECTS_KEY
        ? examsForStudent
        : examsForStudent.filter((e) => e.subject === selectedSubject);

    return [...base].sort((a, b) => {
      const aDone = Boolean(studentSubmissions[a.id]);
      const bDone = Boolean(studentSubmissions[b.id]);
      if (aDone === bDone) return 0;
      return aDone ? 1 : -1;
    });
  }, [examsForStudent, selectedSubject, studentSubmissions]);

  useEffect(() => {
    if (!filteredExams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(filteredExams[0]?.id ?? '');
    }
  }, [filteredExams, selectedExamId]);

  const selectedExam = useMemo(
    () => filteredExams.find((e) => e.id === selectedExamId) ?? null,
    [filteredExams, selectedExamId]
  );

  const selectedSubmission = selectedExam ? studentSubmissions[selectedExam.id] ?? null : null;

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
            {/* Projetos e Área do Professor aparecem somente na tela de login */}
            {!currentStudent && (
              <>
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
              </>
            )}

            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        {!currentStudent ? (
          /* TELA DE LOGIN DO ALUNO (HERO + LOGIN MINIMALISTA) */
          <div className="mx-auto grid w-full max-w-5xl items-center gap-8 lg:grid-cols-[1.05fr_430px] lg:gap-12 animate-fade-up">
            {/* Ilustração lateral inspirada no fluxo visual */}
            <div className="flex flex-col items-center justify-center">
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 rounded-full bg-emerald-500/10 blur-3xl dark:bg-emerald-500/15"
                />
                <div className="relative overflow-hidden rounded-full border border-zinc-200/70 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-white dark:shadow-2xl dark:shadow-emerald-500/10 sm:p-4">
                  <img
                    src={codeExamHeroImg}
                    alt="Mascote do CodeExam rodeado por estudantes de tecnologia"
                    className="h-56 w-56 rounded-full object-cover sm:h-72 sm:w-72 lg:h-[360px] lg:w-[360px]"
                  />
                </div>
              </div>
            </div>

            {/* Coluna de Boas-vindas e Login */}
            <div className="mx-auto w-full max-w-md lg:max-w-none">
              <div className="mb-6 text-center lg:text-left">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Avaliações de Computação e Tecnologia
                </span>
                <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-4xl">
                  Prova Base Técnica
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Aprenda, pratique e realize suas avaliações com seu e-mail institucional e a senha gerada pelo professor.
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

              <p className="mt-5 text-center text-xs text-zinc-400 dark:text-zinc-500 lg:text-left">
                Esqueceu ou precisa redefinir sua senha? Solicite ao professor na sala ou pelo portal.
              </p>
            </div>
          </div>
        ) : (
          /* PAINEL DO ALUNO AUTENTICADO */
          <div className="space-y-6 animate-fade-up">
            {/* Barra de Identificação + Resumo de Pendências */}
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

              <div className="flex flex-wrap items-center gap-2.5">
                {examsForStudent.length > 0 && (
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      totalPendingCount > 0
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        totalPendingCount > 0 ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                    />
                    <span>
                      {totalPendingCount > 0
                        ? `${totalPendingCount} ${totalPendingCount === 1 ? 'prova pendente' : 'provas pendentes'}`
                        : 'Tudo concluído'}
                      {totalCompletedCount > 0 ? ` · ${totalCompletedCount} concluída(s)` : ''}
                    </span>
                  </div>
                )}

                {(settings?.webhookUrl || '').trim() && onRefreshSubmissions && (
                  <button
                    type="button"
                    onClick={onRefreshSubmissions}
                    disabled={isSyncingSubmissions}
                    title="Sincronizar notas e correções da Plan Mestra"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-60 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isSyncingSubmissions ? 'animate-spin' : ''}`}
                    />
                    <span className="hidden sm:inline">
                      {isSyncingSubmissions ? 'Atualizando...' : 'Atualizar notas'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onStudentLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sair</span>
                </button>
              </div>
            </div>

            {examsForStudent.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
                <BookOpen className="h-9 w-9 text-zinc-400" />
                <h2 className="mt-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Nenhuma avaliação liberada para {currentStudent.className}
                </h2>
                <p className="mt-1 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                  Quando o professor publicar provas para as disciplinas da sua turma, elas aparecerão aqui com o status de pendência.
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
                      <button
                        type="button"
                        onClick={() => setSelectedSubject(ALL_SUBJECTS_KEY)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                          selectedSubject === ALL_SUBJECTS_KEY
                            ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                            : 'border-zinc-200/80 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <span>Todas</span>
                        {totalPendingCount > 0 && (
                          <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                            {totalPendingCount}
                          </span>
                        )}
                      </button>

                      {subjectSummaries.map((subj) => {
                        const isActive = subj.name === selectedSubject;
                        const hasPending = subj.pendingCount > 0;
                        const allDone = subj.totalCount > 0 && subj.pendingCount === 0;
                        const noExamsYet = subj.totalCount === 0;

                        return (
                          <button
                            key={subj.name}
                            type="button"
                            onClick={() => setSelectedSubject(subj.name)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                              isActive
                                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                                : noExamsYet
                                  ? 'border-zinc-200/60 bg-zinc-100/60 text-zinc-400 hover:border-zinc-300 dark:border-zinc-800/60 dark:bg-zinc-900/30 dark:text-zinc-500'
                                  : 'border-zinc-200/80 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-zinc-700'
                            }`}
                          >
                            <span>{subj.name}</span>
                            {hasPending && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isActive
                                    ? 'bg-amber-400/25 text-amber-200 dark:bg-amber-500/20 dark:text-amber-700'
                                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {subj.pendingCount} pendente
                              </span>
                            )}
                            {allDone && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            )}
                            {noExamsYet && (
                              <span className="text-[10px] opacity-75">· Em breve</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Avaliações ({currentStudent.className})
                    </h2>

                    {filteredExams.length === 0 ? (
                      <div className="mt-2.5 rounded-2xl border border-dashed border-zinc-200 bg-white/70 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
                        Nenhuma avaliação liberada ainda para a disciplina{' '}
                        <strong>{selectedSubject}</strong>.
                      </div>
                    ) : (
                      <div className="mt-2.5 space-y-2.5">
                        {filteredExams.map((exam) => {
                          const isSelected = exam.id === selectedExam?.id;
                          const submission = studentSubmissions[exam.id] ?? null;
                          const isDone = Boolean(submission);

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
                              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                    {exam.subject}
                                  </span>
                                  {exam.examPeriod && (
                                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                      {exam.examPeriod}
                                    </span>
                                  )}
                                  {exam.examCategory && (
                                    <span className="rounded bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                                      {exam.examCategory}
                                      {exam.sumWithQualitative ? ` (+Qualit. ${exam.qualitativeMaxPoints ?? 4} pts)` : ''}
                                    </span>
                                  )}
                                </div>
                                {isDone ? (
                                  submission.correctionStatus === 'Aguardando correção' ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                                      <Clock className="h-3 w-3" />
                                      Entregue · Aguard. correção
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                      <CheckCircle2 className="h-3 w-3" />
                                      Concluída · {Number(submission.grade10 ?? 0).toFixed(1)}
                                    </span>
                                  )
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                    Pendente
                                  </span>
                                )}
                              </div>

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
                    )}
                  </div>
                </div>

                {/* Coluna Direita: Resumo da Prova Selecionada */}
                {selectedExam ? (
                  <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60 lg:col-span-7">
                    <div className="border-b border-zinc-200/80 pb-5 dark:border-zinc-800/80">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-blue-600 dark:text-blue-400">
                            {selectedExam.year}
                          </span>
                          <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            {selectedExam.subject}
                          </span>
                          {selectedExam.examPeriod && (
                            <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                              {selectedExam.examPeriod}
                            </span>
                          )}
                          {selectedExam.examCategory && (
                            <span className="rounded-md bg-violet-500/10 px-2 py-0.5 font-semibold text-violet-700 dark:text-violet-300">
                              {selectedExam.examCategory}
                              {selectedExam.sumWithQualitative ? ` · Soma até ${selectedExam.qualitativeMaxPoints ?? 4} pts na Qualitativa` : ''}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedExam.requireFullscreen && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                              <Maximize className="h-3 w-3" />
                              Tela cheia obrigatória
                            </span>
                          )}
                          {selectedSubmission ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Concluída
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                              Pendente para realizar
                            </span>
                          )}
                        </div>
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
                          {selectedExam.questions.length} questões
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

                    {selectedSubmission ? (
                      <div className="mt-7 space-y-3 border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs">
                          <div className="space-y-0.5 text-emerald-800 dark:text-emerald-300">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                              <span>
                                Você já concluiu esta avaliação em{' '}
                                <strong>
                                  {selectedSubmission.submittedAt
                                    ? new Date(selectedSubmission.submittedAt).toLocaleString('pt-BR')
                                    : 'registro sincronizado'}
                                </strong>
                                .
                              </span>
                            </div>
                            <div className="pl-6 text-[11px] opacity-90">
                              Status:{' '}
                              <strong>
                                {selectedSubmission.correctionStatus === 'Aguardando correção'
                                  ? 'Aguardando correção docente'
                                  : 'Corrigida'}
                              </strong>
                              {selectedSubmission.sumWithQualitative &&
                                selectedSubmission.qualitativeContribution !== null &&
                                selectedSubmission.qualitativeContribution !== undefined && (
                                  <span>
                                    {' '}
                                    · Soma Qualitativa: +
                                    {Number(selectedSubmission.qualitativeContribution).toFixed(1)}/
                                    {selectedSubmission.qualitativeMaxPoints ?? 4} pts
                                    {selectedSubmission.behaviorBonus !== null &&
                                      selectedSubmission.behaviorBonus !== undefined &&
                                      ` (+${Number(selectedSubmission.behaviorBonus).toFixed(1)} comport.)`}
                                  </span>
                                )}
                            </div>
                          </div>
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                            {selectedSubmission.correctionStatus === 'Aguardando correção'
                              ? `Parcial: ${Number(selectedSubmission.grade10 ?? 0).toFixed(1)} / 10.0`
                              : `Nota: ${Number(selectedSubmission.grade10 ?? 0).toFixed(1)} / 10.0`}
                          </span>
                        </div>

                        {(selectedSubmission.teacherFeedback ||
                          (selectedSubmission.questionFeedbacks ?? []).length > 0) && (
                          <div className="space-y-2 rounded-xl border border-blue-500/25 bg-blue-500/[0.06] px-4 py-3 text-xs">
                            <div className="flex items-center gap-1.5 font-semibold text-blue-800 dark:text-blue-300">
                              <MessageSquareText className="h-4 w-4 shrink-0" />
                              <span>Feedback do Professor</span>
                            </div>
                            {selectedSubmission.teacherFeedback && (
                              <p className="whitespace-pre-wrap leading-relaxed text-zinc-700 dark:text-zinc-200">
                                {selectedSubmission.teacherFeedback}
                              </p>
                            )}
                            {(selectedSubmission.questionFeedbacks ?? []).length > 0 && (
                              <div className="space-y-1.5 pt-1">
                                {selectedSubmission.questionFeedbacks.map((qf, idx) => (
                                  <div
                                    key={`${qf.questionId || idx}`}
                                    className="rounded-lg border border-blue-500/20 bg-white/80 px-3 py-2 dark:bg-zinc-900/70"
                                  >
                                    <div className="flex items-center justify-between gap-2 font-medium text-zinc-800 dark:text-zinc-200">
                                      <span>{qf.title}</span>
                                      <span className="font-mono text-[11px] text-zinc-500">
                                        {qf.pointsEarned}/{qf.maxPoints} pts
                                      </span>
                                    </div>
                                    <p className="mt-0.5 whitespace-pre-wrap text-[11px] text-zinc-600 dark:text-zinc-300">
                                      {qf.feedback}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-7 border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80">
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedExam.requireFullscreen) {
                              document.documentElement.requestFullscreen?.().catch(() => {});
                            }
                            onStartExam({
                              studentName: currentStudent.name,
                              studentEmail: currentStudent.email,
                              studentYear: currentStudent.year,
                              studentClass: currentStudent.className,
                              exam: selectedExam,
                            });
                          }}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          <span>Iniciar Avaliação</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900/40 lg:col-span-7">
                    <BookOpen className="h-8 w-8 text-zinc-400" />
                    <p className="mt-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      Selecione outra disciplina ou clique em &quot;Todas&quot; para ver suas avaliações pendentes.
                    </p>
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
