import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import examsData from './data/exams.json';
import { StartScreen } from './components/StartScreen';
import { ExamScreen } from './components/ExamScreen';
import { ResultScreen } from './components/ResultScreen';
import { calculateExamResult } from './utils/scoring';
import {
  clearSession,
  loadSession,
  loadTheme,
  saveSession,
  saveTheme,
} from './utils/storage';
import { runPythonTests } from './utils/pyodideRunner';

export function App() {
  const years = examsData.years ?? [];
  const exams = examsData.exams ?? [];
  const [theme, setTheme] = useState(() => loadTheme());
  const [session, setSession] = useState(() => loadSession());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isFinishing, setIsFinishing] = useState(false);

  const finishingRef = useRef(false);

  // Sincroniza classe dark no <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persiste sessão no localStorage a cada atualização
  useEffect(() => {
    saveSession(session);
  }, [session]);

  const activeExam = useMemo(() => {
    if (!session?.examId) return null;
    return exams.find((e) => e.id === session.examId) ?? null;
  }, [exams, session?.examId]);

  const remainingSeconds = useMemo(() => {
    if (!session || session.status !== 'in_progress' || !session.endTimeMs) return 0;
    return Math.max(0, Math.ceil((session.endTimeMs - nowMs) / 1000));
  }, [session, nowMs]);

  const finishExam = useCallback(
    async (autoFinished = false) => {
      if (finishingRef.current || !session || !activeExam || session.status !== 'in_progress') {
        return;
      }
      finishingRef.current = true;
      setIsFinishing(true);

      try {
        const updatedTestResults = { ...(session.codeTestResults ?? {}) };

        // Avalia automaticamente questões de programação cujo código foi alterado e ainda não foi testado após a última edição
        for (const question of activeExam.questions) {
          if (question.type !== 'coding') continue;
          const studentCode =
            session.answers?.[question.id] ?? question.starterCode ?? '';
          const existingResult = updatedTestResults[question.id];
          const needsEval =
            !existingResult || existingResult.evaluatedCode !== studentCode;

          if (needsEval) {
            try {
              const testOutput = await runPythonTests(
                studentCode,
                question.functionName,
                question.testCases ?? []
              );
              updatedTestResults[question.id] = {
                ...testOutput,
                evaluatedCode: studentCode,
              };
            } catch {
              // Se Pyodide não puder rodar (ex: offline), mantém resultado anterior ou vazio sem travar entrega
            }
          }
        }

        const finishedAtMs = Date.now();
        const startedAtMs = new Date(session.startedAt).getTime();
        const totalDurationSeconds = activeExam.durationMinutes * 60;
        const rawSpent = Math.max(0, Math.round((finishedAtMs - startedAtMs) / 1000));
        const timeSpentSeconds = autoFinished
          ? totalDurationSeconds
          : Math.min(totalDurationSeconds, rawSpent);

        setSession((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            status: 'finished',
            finishedAt: new Date(finishedAtMs).toISOString(),
            autoFinished,
            timeSpentSeconds,
            codeTestResults: updatedTestResults,
          };
        });
      } finally {
        finishingRef.current = false;
        setIsFinishing(false);
      }
    },
    [session, activeExam]
  );

  // Cronômetro regressivo baseado em timestamp absoluto (resiste a F5)
  useEffect(() => {
    if (!session || session.status !== 'in_progress') return;

    const interval = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (session.endTimeMs && current >= session.endTimeMs) {
        clearInterval(interval);
        finishExam(true);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [session, finishExam]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleStartExam = ({ studentName, studentYear, studentClass, exam }) => {
    const startMs = Date.now();
    const initialAnswers = {};
    for (const q of exam.questions) {
      if (q.type === 'coding') {
        initialAnswers[q.id] = q.starterCode ?? '';
      }
    }

    setNowMs(startMs);
    setSession({
      status: 'in_progress',
      examId: exam.id,
      studentName,
      studentYear,
      studentClass,
      startedAt: new Date(startMs).toISOString(),
      endTimeMs: startMs + exam.durationMinutes * 60 * 1000,
      answers: initialAnswers,
      codeTestResults: {},
      tabSwitchLog: [],
    });
  };

  const handleAnswerChange = useCallback((questionId, value) => {
    setSession((prev) => {
      if (!prev || prev.status !== 'in_progress') return prev;
      return {
        ...prev,
        answers: {
          ...prev.answers,
          [questionId]: value,
        },
      };
    });
  }, []);

  const handleTestResult = useCallback((questionId, testOutput) => {
    setSession((prev) => {
      if (!prev || prev.status !== 'in_progress') return prev;
      const evaluatedCode = prev.answers?.[questionId] ?? '';
      return {
        ...prev,
        codeTestResults: {
          ...prev.codeTestResults,
          [questionId]: {
            ...testOutput,
            evaluatedCode,
          },
        },
      };
    });
  }, []);

  const handleTabSwitch = useCallback((eventEntry) => {
    setSession((prev) => {
      if (!prev || prev.status !== 'in_progress') return prev;
      return {
        ...prev,
        tabSwitchLog: [...(prev.tabSwitchLog ?? []), eventEntry],
      };
    });
  }, []);

  const handleRestart = () => {
    clearSession();
    setSession(null);
  };

  if (session?.status === 'in_progress' && activeExam) {
    return (
      <ExamScreen
        exam={activeExam}
        studentName={session.studentName}
        studentClass={session.studentClass}
        answers={session.answers ?? {}}
        codeTestResults={session.codeTestResults ?? {}}
        tabSwitchLog={session.tabSwitchLog ?? []}
        remainingSeconds={remainingSeconds}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onAnswerChange={handleAnswerChange}
        onTestResult={handleTestResult}
        onTabSwitch={handleTabSwitch}
        onFinishExam={() => finishExam(false)}
        isFinishing={isFinishing}
      />
    );
  }

  if (session?.status === 'finished' && activeExam) {
    const result = calculateExamResult({
      exam: activeExam,
      answers: session.answers ?? {},
      codeTestResults: session.codeTestResults ?? {},
    });

    return (
      <ResultScreen
        exam={activeExam}
        studentName={session.studentName}
        studentYear={session.studentYear}
        studentClass={session.studentClass}
        result={result}
        timeSpentSeconds={session.timeSpentSeconds ?? 0}
        tabSwitchLog={session.tabSwitchLog ?? []}
        startedAt={session.startedAt}
        finishedAt={session.finishedAt}
        autoFinished={session.autoFinished}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onRestart={handleRestart}
      />
    );
  }

  return (
    <StartScreen
      years={years}
      exams={exams}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      onStartExam={handleStartExam}
    />
  );
}

export default App;
