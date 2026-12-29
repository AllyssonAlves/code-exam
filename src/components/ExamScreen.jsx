import { useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  EyeOff,
  FileCode2,
  FlaskConical,
  HelpCircle,
  Loader2,
  Lock,
  Maximize,
  Play,
  RotateCcw,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import { Header } from './Header';
import { CodeTextRenderer } from './CodeTextRenderer';
import { QuestionMedia } from './exam/QuestionMedia';
import { SqlQuestionView } from './exam/SqlQuestionView';
import { WebSandboxQuestionView } from './exam/WebSandboxQuestionView';
import { EssayQuestionView } from './exam/EssayQuestionView';
import {
  initPyodide,
  runPythonCode,
  runPythonTests,
  subscribePyodideStatus,
} from '../utils/pyodideRunner';

function formatPyValue(val) {
  if (typeof val === 'string') return JSON.stringify(val);
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  if (val === null || val === undefined) return 'None';
  return JSON.stringify(val);
}

function formatCallSignature(funcName, args) {
  const formattedArgs = (args ?? []).map(formatPyValue).join(', ');
  return `${funcName}(${formattedArgs})`;
}

export function ExamScreen({
  exam,
  studentName,
  studentClass,
  answers,
  codeTestResults,
  tabSwitchLog,
  remainingSeconds,
  theme,
  onToggleTheme,
  onAnswerChange,
  onTestResult,
  onTabSwitch,
  onFinishExam,
  isFinishing,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pyodideState, setPyodideState] = useState({ status: 'idle', error: null });
  const [consoleOutput, setConsoleOutput] = useState({}); // { [qId]: result }
  const [outputTab, setOutputTab] = useState('console'); // 'console' | 'tests'
  const [isRunningCode, setIsRunningCode] = useState(false);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const lastSwitchTimeRef = useRef(0);
  const wasFullscreenRef = useRef(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const currentQuestionRef = useRef(exam.questions[0]?.id);
  const toastTimerRef = useRef(null);

  const questions = exam.questions;
  const currentQuestion = questions[currentIndex];
  currentQuestionRef.current = currentQuestion?.id;

  const showToast = (message, tone = 'warning') => {
    setToastMessage({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Subscreve ao estado do Pyodide e pré-carrega se houver questões de código
  useEffect(() => {
    const unsubscribe = subscribePyodideStatus(setPyodideState);
    const hasCodingQuestions = questions.some((q) => q.type === 'coding');
    if (hasCodingQuestions) {
      initPyodide().catch(() => {
        // Erro já refletido em pyodideState
      });
    }
    return () => {
      unsubscribe();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [questions]);

  // Monitoramento anti-cola leve (visibilitychange e blur)
  useEffect(() => {
    const registerLeave = (eventType) => {
      const now = Date.now();
      // Debounce de 1200ms para evitar contagem dupla quando blur e visibilitychange disparam juntos
      if (now - lastSwitchTimeRef.current < 1200) return;
      lastSwitchTimeRef.current = now;

      onTabSwitch({
        timestamp: new Date(now).toISOString(),
        type: eventType,
        questionId: currentQuestionRef.current,
      });

      showToast(
        'Atenção: saída de aba ou perda de foco registrada no histórico da prova.',
        'warning'
      );
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        registerLeave('visibilitychange');
      }
    };

    const handleWindowBlur = () => {
      registerLeave('blur');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [onTabSwitch]);

  // Monitoramento de Modo Tela Cheia opcional
  useEffect(() => {
    if (!exam.requireFullscreen) return undefined;

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);

      if (active) {
        wasFullscreenRef.current = true;
      } else if (wasFullscreenRef.current && !isFinishing) {
        wasFullscreenRef.current = false;
        onTabSwitch({
          timestamp: new Date().toISOString(),
          type: 'fullscreen_exit',
          questionId: currentQuestionRef.current,
        });
        showToast(
          'Saída da Tela Cheia registrada no histórico da prova. Retorne à Tela Cheia.',
          'warning'
        );
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [exam.requireFullscreen, isFinishing, onTabSwitch]);

  const handleEnterFullscreen = () => {
    document.documentElement.requestFullscreen?.().catch(() => {
      showToast('Não foi possível ativar a Tela Cheia neste navegador.', 'info');
    });
  };

  // Determina o status de cada questão para navegação e contagem
  const getQuestionStatus = (question) => {
    if (question.type === 'multiple_choice') {
      return answers[question.id] ? 'answered' : 'unanswered';
    }
    if (question.type === 'essay') {
      return (answers[question.id] ?? '').trim().length > 0 ? 'answered' : 'unanswered';
    }
    if (question.type === 'web') {
      const testResult = codeTestResults[question.id];
      if (testResult?.allPassed && (question.testCases ?? []).length > 0) return 'tested_passed';
      const val = answers[question.id];
      const starter = question.starterFiles ?? {
        html: question.starterHtml ?? '',
        css: question.starterCss ?? '',
        js: question.starterJs ?? '',
      };
      const isModified =
        val &&
        typeof val === 'object' &&
        ((val.html ?? '').trim() !== (starter.html ?? '').trim() ||
          (val.css ?? '').trim() !== (starter.css ?? '').trim() ||
          (val.js ?? '').trim() !== (starter.js ?? '').trim());
      if (isModified || testResult) return 'answered';
      return 'unanswered';
    }
    const testResult = codeTestResults[question.id];
    if (testResult?.allPassed) return 'tested_passed';
    const currentCode = answers[question.id] ?? question.starterCode ?? '';
    const isModified = currentCode.trim() !== (question.starterCode ?? '').trim();
    if (isModified || testResult) return 'answered';
    return 'unanswered';
  };

  const answeredCount = questions.filter((q) => getQuestionStatus(q) !== 'unanswered').length;

  // Extensões do CodeMirror (Python + bloqueio opcional de colagem)
  const editorExtensions = useMemo(() => {
    const exts = [python(), EditorView.lineWrapping];
    if (exam.blockPaste) {
      exts.push(
        EditorView.domEventHandlers({
          paste(event) {
            event.preventDefault();
            showToast('Colagem desativada nesta prova (blockPaste ativo).', 'info');
            return true;
          },
          drop(event) {
            event.preventDefault();
            showToast('Arrastar/soltar texto no editor está desativado nesta prova.', 'info');
            return true;
          },
        })
      );
    }
    return exts;
  }, [exam.blockPaste]);

  const currentCode =
    currentQuestion?.type === 'coding'
      ? answers[currentQuestion.id] ?? currentQuestion.starterCode ?? ''
      : '';

  const handleRunCode = async () => {
    if (!currentQuestion || currentQuestion.type !== 'coding') return;
    setIsRunningCode(true);
    setOutputTab('console');
    try {
      const result = await runPythonCode(currentCode);
      setConsoleOutput((prev) => ({ ...prev, [currentQuestion.id]: result }));
    } catch (err) {
      setConsoleOutput((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          ok: false,
          stdout: '',
          stderr: '',
          error: err instanceof Error ? err.message : 'Erro ao executar código Python.',
          durationMs: 0,
        },
      }));
    } finally {
      setIsRunningCode(false);
    }
  };

  const handleRunTests = async () => {
    if (!currentQuestion || currentQuestion.type !== 'coding') return;
    setIsRunningTests(true);
    setOutputTab('tests');
    try {
      const result = await runPythonTests(
        currentCode,
        currentQuestion.functionName,
        currentQuestion.testCases ?? []
      );
      onTestResult(currentQuestion.id, result);
    } catch (err) {
      onTestResult(currentQuestion.id, {
        compileOk: false,
        compileError: err instanceof Error ? err.message : 'Erro ao executar os testes.',
        results: [],
        passedCount: 0,
        totalCount: currentQuestion.testCases?.length ?? 0,
        allPassed: false,
        durationMs: 0,
        testedAt: new Date().toISOString(),
      });
    } finally {
      setIsRunningTests(false);
    }
  };

  const handleResetCode = () => {
    if (!currentQuestion || currentQuestion.type !== 'coding') return;
    onAnswerChange(currentQuestion.id, currentQuestion.starterCode ?? '');
  };

  const currentConsole = currentQuestion ? consoleOutput[currentQuestion.id] : null;
  const currentTests = currentQuestion ? codeTestResults[currentQuestion.id] : null;

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-[#09090b]">
      <Header
        examTitle={exam.title}
        examSubject={exam.subject}
        studentName={studentName}
        studentClass={studentClass}
        remainingSeconds={remainingSeconds}
        answeredCount={answeredCount}
        totalQuestions={questions.length}
        tabSwitchCount={tabSwitchLog.length}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onRequestFinish={() => setShowFinishModal(true)}
        isFinishing={isFinishing}
      />

      {exam.requireFullscreen && !isFullscreen && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Maximize className="h-3.5 w-3.5 shrink-0" />
              <span>
                Esta avaliação exige o <strong>Modo Tela Cheia</strong>. Mantenha a tela cheia ativada durante a prova.
              </span>
            </div>
            <button
              type="button"
              onClick={handleEnterFullscreen}
              className="rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-amber-500"
            >
              Ativar Tela Cheia
            </button>
          </div>
        </div>
      )}

      {/* Indicador de carregamento assíncrono do Pyodide — exibido apenas enquanto inicializa */}
      {pyodideState.status === 'loading' && (
        <div className="border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/60 dark:text-blue-300">
          <div className="mx-auto flex max-w-[1600px] items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Carregando ambiente Python...</span>
          </div>
        </div>
      )}

      {pyodideState.status === 'error' && (
        <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/60 dark:text-red-300">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Falha ao inicializar Python: {pyodideState.error}</span>
            </div>
            <button
              type="button"
              onClick={() => initPyodide().catch(() => {})}
              className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-500"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      )}

      {/* Corpo principal */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row">
        {/* Navegação lateral / superior de questões */}
        <aside className="w-full shrink-0 lg:w-64">
          <div className="sticky top-[76px] rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Navegação das Questões
            </h2>

            <div className="mt-3 grid grid-cols-5 gap-2 lg:grid-cols-1">
              {questions.map((q, idx) => {
                const status = getQuestionStatus(q);
                const isActive = idx === currentIndex;

                let statusBadgeClasses =
                  'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300';
                let dotClasses = 'bg-zinc-300 dark:bg-zinc-600';

                if (status === 'answered') {
                  statusBadgeClasses =
                    'border-blue-300 bg-blue-50/70 text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-200';
                  dotClasses = 'bg-blue-500';
                } else if (status === 'tested_passed') {
                  statusBadgeClasses =
                    'border-emerald-300 bg-emerald-50/80 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200';
                  dotClasses = 'bg-emerald-500';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`flex items-center justify-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition lg:justify-between ${statusBadgeClasses} ${
                      isActive ? 'ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-zinc-900' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dotClasses}`} />
                      <span className="font-semibold">Q{idx + 1}</span>
                      <span className="hidden truncate text-[11px] opacity-85 lg:inline">
                        {q.title}
                      </span>
                    </div>
                    <span className="hidden shrink-0 rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase dark:bg-white/10 lg:inline">
                      {q.type === 'coding'
                        ? 'Python'
                        : q.type === 'sql'
                          ? 'SQL'
                          : q.type === 'web'
                            ? 'Web'
                            : q.type === 'essay'
                              ? 'Texto'
                              : 'Teoria'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Legenda */}
            <div className="mt-4 hidden space-y-1.5 border-t border-zinc-200 pt-3 text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 lg:block">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                <span>Não respondida</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                <span>Respondida</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span>Código testado com sucesso</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Área da Questão Atual */}
        <main className="min-w-0 flex-1">
          {currentQuestion.type === 'multiple_choice' ? (
            <div className="mx-auto max-w-3xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-4 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    <HelpCircle className="h-3.5 w-3.5" />
                    Múltipla Escolha
                  </span>
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Questão {currentIndex + 1} de {questions.length}
                  </span>
                </div>
                <span className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {currentQuestion.points} pts
                </span>
              </div>

              <h2 className="mb-4 text-xl font-bold text-zinc-900 dark:text-white">
                {currentQuestion.title}
              </h2>

              <CodeTextRenderer content={currentQuestion.prompt} />

              <QuestionMedia
                imageUrl={currentQuestion.imageUrl}
                imageCaption={currentQuestion.imageCaption}
              />

              <div className="mt-6 space-y-3">
                {currentQuestion.options.map((opt, optIdx) => {
                  const isSelected = answers[currentQuestion.id] === opt.id;
                  const displayLetter = String.fromCharCode(65 + optIdx);
                  return (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-500 dark:border-blue-500 dark:bg-blue-950/40'
                          : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-950/40 dark:hover:border-zinc-700 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${currentQuestion.id}`}
                        value={opt.id}
                        checked={isSelected}
                        onChange={() => onAnswerChange(currentQuestion.id, opt.id)}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          isSelected
                            ? 'bg-blue-600 text-white'
                            : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                        }`}
                      >
                        {displayLetter}
                      </span>
                      <span className="pt-0.5 font-mono text-sm text-zinc-800 dark:text-zinc-200">
                        {opt.text}
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Botões Anterior / Próxima */}
              <div className="mt-8 flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={currentIndex === questions.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Próxima
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : currentQuestion.type === 'sql' ? (
            <SqlQuestionView
              question={currentQuestion}
              questionIndex={currentIndex}
              totalQuestions={questions.length}
              value={answers[currentQuestion.id] ?? currentQuestion.starterCode ?? ''}
              testResult={currentTests}
              blockPaste={exam.blockPaste}
              theme={theme}
              onChange={(val) => onAnswerChange(currentQuestion.id, val)}
              onTestResult={(res) => onTestResult(currentQuestion.id, res)}
              onPasteBlocked={(msg) => showToast(msg, 'info')}
              onPrev={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              onNext={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
            />
          ) : currentQuestion.type === 'web' ? (
            <WebSandboxQuestionView
              question={currentQuestion}
              questionIndex={currentIndex}
              totalQuestions={questions.length}
              value={answers[currentQuestion.id]}
              testResult={currentTests}
              blockPaste={exam.blockPaste}
              theme={theme}
              onChange={(val) => onAnswerChange(currentQuestion.id, val)}
              onTestResult={(res) => onTestResult(currentQuestion.id, res)}
              onPasteBlocked={(msg) => showToast(msg, 'info')}
              onPrev={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              onNext={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
            />
          ) : currentQuestion.type === 'essay' ? (
            <EssayQuestionView
              question={currentQuestion}
              questionIndex={currentIndex}
              totalQuestions={questions.length}
              value={answers[currentQuestion.id] ?? ''}
              blockPaste={exam.blockPaste}
              onChange={(val) => onAnswerChange(currentQuestion.id, val)}
              onPasteBlocked={(msg) => showToast(msg, 'info')}
              onPrev={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              onNext={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
            />
          ) : (
            /* Questão de Programação (Python) — Layout Dividido */
            <div className="grid gap-4 lg:grid-cols-12">
              {/* Esquerda: Enunciado + Exemplos */}
              <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70 lg:col-span-5">
                <div>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <Code2 className="h-3.5 w-3.5" />
                        Programação Python
                      </span>
                      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Q{currentIndex + 1}/{questions.length}
                      </span>
                    </div>
                    <span className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {currentQuestion.points} pts
                    </span>
                  </div>

                  <h2 className="mb-3 text-lg font-bold text-zinc-900 dark:text-white">
                    {currentQuestion.title}
                  </h2>

                  <CodeTextRenderer content={currentQuestion.prompt} />

                  <QuestionMedia
                    imageUrl={currentQuestion.imageUrl}
                    imageCaption={currentQuestion.imageCaption}
                  />

                  {/* Exemplos visíveis */}
                  <div className="mt-6">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Exemplos de Entrada e Saída
                    </h3>
                    <div className="mt-2.5 space-y-2.5">
                      {(currentQuestion.testCases ?? [])
                        .filter((tc) => !tc.hidden)
                        .map((tc, idx) => (
                          <div
                            key={tc.id}
                            className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/70"
                          >
                            <div className="mb-1.5 font-medium text-zinc-500 dark:text-zinc-400">
                              Exemplo {idx + 1} — {tc.description}
                            </div>
                            <div className="space-y-1 font-mono text-[12px]">
                              <div>
                                <span className="text-zinc-500">Chamada: </span>
                                <span className="text-blue-600 dark:text-sky-400">
                                  {formatCallSignature(currentQuestion.functionName, tc.args)}
                                </span>
                              </div>
                              <div>
                                <span className="text-zinc-500">Retorno esperado: </span>
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  {formatPyValue(tc.expected)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>

                    {(currentQuestion.testCases ?? []).some((tc) => tc.hidden) && (
                      <div className="mt-3 flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-100/70 px-3 py-2 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                        <EyeOff className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          +{' '}
                          {(currentQuestion.testCases ?? []).filter((tc) => tc.hidden).length}{' '}
                          casos de teste ocultos também serão validados.
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Navegação inferior esquerda */}
                <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={currentIndex === questions.length - 1}
                    onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Próxima
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Direita: Editor CodeMirror + Console / Testes */}
              <div className="flex flex-col gap-4 lg:col-span-7">
                {/* Editor Card */}
                <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/80">
                    <div className="flex items-center gap-2">
                      <FileCode2 className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                      <span className="font-mono text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        {currentQuestion.functionName}.py
                      </span>
                      {exam.blockPaste && (
                        <span
                          className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                          title="Colagem de código desativada pelo professor"
                        >
                          <Lock className="h-3 w-3" />
                          Cola bloqueada
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetCode}
                        title="Restaurar código inicial"
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Restaurar</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleRunCode}
                        disabled={isRunningCode || isRunningTests}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-700 dark:hover:bg-zinc-600"
                      >
                        {isRunningCode ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5 fill-current" />
                        )}
                        Executar Código
                      </button>

                      <button
                        type="button"
                        onClick={handleRunTests}
                        disabled={isRunningCode || isRunningTests}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isRunningTests ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FlaskConical className="h-3.5 w-3.5" />
                        )}
                        Rodar Testes
                      </button>
                    </div>
                  </div>

                  <div className="text-sm">
                    <CodeMirror
                      value={currentCode}
                      height="320px"
                      theme={theme === 'dark' ? oneDark : 'light'}
                      extensions={editorExtensions}
                      onChange={(value) => onAnswerChange(currentQuestion.id, value)}
                      basicSetup={{
                        lineNumbers: true,
                        highlightActiveLineGutter: true,
                        foldGutter: true,
                        autocompletion: true,
                        indentOnInput: true,
                        tabSize: 4,
                      }}
                    />
                  </div>
                </div>

                {/* Console / Resultados dos Testes */}
                <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-2 dark:border-zinc-800 dark:bg-zinc-950/80">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setOutputTab('console')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          outputTab === 'console'
                            ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                        }`}
                      >
                        <Terminal className="h-3.5 w-3.5" />
                        Console (stdout)
                      </button>
                      <button
                        type="button"
                        onClick={() => setOutputTab('tests')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          outputTab === 'tests'
                            ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                        }`}
                      >
                        <FlaskConical className="h-3.5 w-3.5" />
                        Casos de Teste
                        {currentTests && (
                          <span
                            className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              currentTests.allPassed
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {currentTests.passedCount}/{currentTests.totalCount}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="min-h-[180px] max-h-[280px] overflow-y-auto p-4">
                    {outputTab === 'console' ? (
                      !currentConsole ? (
                        <p className="font-mono text-xs text-zinc-400 dark:text-zinc-500">
                          Clique em &quot;Executar Código&quot; para rodar seu script Python e visualizar a saída aqui.
                        </p>
                      ) : (
                        <div className="space-y-3 font-mono text-xs">
                          <div className="flex items-center justify-between text-[11px] text-zinc-500">
                            <span>
                              Status:{' '}
                              <strong
                                className={
                                  currentConsole.ok
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-red-600 dark:text-red-400'
                                }
                              >
                                {currentConsole.ok ? 'Execução concluída' : 'Erro na execução'}
                              </strong>
                            </span>
                            <span>{currentConsole.durationMs} ms</span>
                          </div>

                          {currentConsole.stdout && (
                            <div>
                              <div className="mb-1 text-[10px] uppercase tracking-wider text-zinc-400">
                                stdout
                              </div>
                              <pre className="whitespace-pre-wrap rounded-lg bg-zinc-950 p-3 text-zinc-100">
                                {currentConsole.stdout}
                              </pre>
                            </div>
                          )}

                          {currentConsole.stderr && (
                            <div>
                              <div className="mb-1 text-[10px] uppercase tracking-wider text-amber-500">
                                stderr
                              </div>
                              <pre className="whitespace-pre-wrap rounded-lg bg-amber-950/60 p-3 text-amber-200">
                                {currentConsole.stderr}
                              </pre>
                            </div>
                          )}

                          {currentConsole.error && (
                            <div>
                              <div className="mb-1 text-[10px] uppercase tracking-wider text-red-500">
                                Traceback / Erro
                              </div>
                              <pre className="whitespace-pre-wrap rounded-lg border border-red-500/30 bg-red-950/80 p-3 text-red-200">
                                {currentConsole.error}
                              </pre>
                            </div>
                          )}

                          {currentConsole.ok &&
                            !currentConsole.stdout &&
                            !currentConsole.stderr && (
                              <p className="text-zinc-500 dark:text-zinc-400">
                                (Nenhuma saída impressa com print.)
                              </p>
                            )}
                        </div>
                      )
                    ) : !currentTests ? (
                      <p className="font-mono text-xs text-zinc-400 dark:text-zinc-500">
                        Clique em &quot;Rodar Testes&quot; para validar sua função contra os casos visíveis e ocultos.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/70">
                          <div className="flex items-center gap-2 font-semibold">
                            {currentTests.allPassed ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <XCircle className="h-4 w-4 text-amber-500" />
                            )}
                            <span className="text-zinc-900 dark:text-white">
                              {currentTests.passedCount} de {currentTests.totalCount} testes aprovados
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-zinc-500">
                            {currentTests.durationMs} ms
                          </span>
                        </div>

                        {currentTests.compileError && (
                          <pre className="whitespace-pre-wrap rounded-xl border border-red-500/30 bg-red-950/80 p-3 font-mono text-xs text-red-200">
                            {currentTests.compileError}
                          </pre>
                        )}

                        <div className="space-y-2">
                          {currentTests.results.map((tc, idx) => (
                            <div
                              key={tc.id}
                              className={`rounded-xl border p-3 text-xs ${
                                tc.passed
                                  ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                                  : 'border-red-200 bg-red-50/60 dark:border-red-900/50 dark:bg-red-950/20'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 font-semibold">
                                  {tc.passed ? (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                                  )}
                                  <span className="text-zinc-800 dark:text-zinc-100">
                                    Teste #{idx + 1}{' '}
                                    {tc.hidden ? '(Oculto)' : `— ${tc.description}`}
                                  </span>
                                </div>
                                <span
                                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    tc.passed
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-red-500/15 text-red-700 dark:text-red-300'
                                  }`}
                                >
                                  {tc.passed ? 'Passou' : 'Falhou'}
                                </span>
                              </div>

                              {tc.hidden ? (
                                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                                  <EyeOff className="h-3.5 w-3.5" />
                                  <span>
                                    Entrada e saída deste caso de teste são ocultas.
                                  </span>
                                </p>
                              ) : (
                                <div className="mt-2 space-y-1 font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                                  <div>
                                    <span className="text-zinc-500">Entrada: </span>
                                    {formatCallSignature(currentQuestion.functionName, tc.args)}
                                  </div>
                                  <div>
                                    <span className="text-zinc-500">Esperado: </span>
                                    {formatPyValue(tc.expected)}
                                  </div>
                                  {tc.error ? (
                                    <pre className="mt-1 whitespace-pre-wrap rounded bg-red-950/70 p-2 text-red-200">
                                      {tc.error}
                                    </pre>
                                  ) : (
                                    <div>
                                      <span className="text-zinc-500">Obtido: </span>
                                      {tc.actual}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Toast discreto de avisos (anti-cola / colagem bloqueada) */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 z-40 max-w-sm rounded-xl border border-amber-500/40 bg-white/95 p-3.5 shadow-lg backdrop-blur dark:bg-zinc-900/95">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
              {toastMessage.message}
            </p>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modal de confirmação de finalização */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white">
              Finalizar Avaliação?
            </h3>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
              Você respondeu{' '}
              <strong>
                {answeredCount} de {questions.length}
              </strong>{' '}
              questões. Após confirmar, sua nota será calculada e não será possível alterar as respostas.
            </p>

            {answeredCount < questions.length && (
              <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-medium text-amber-700 dark:text-amber-300">
                Existem {questions.length - answeredCount} questão(ões) ainda não respondida(s).
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowFinishModal(false)}
                disabled={isFinishing}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Continuar Prova
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFinishModal(false);
                  onFinishExam();
                }}
                disabled={isFinishing}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
              >
                Confirmar e Enviar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
