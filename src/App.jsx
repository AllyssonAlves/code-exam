import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StartScreen } from './components/StartScreen';
import { ExamScreen } from './components/ExamScreen';
import { ResultScreen } from './components/ResultScreen';
import { TeacherDashboard } from './components/TeacherDashboard';
import { TeacherLoginModal } from './components/teacher/TeacherLoginModal';
import { calculateExamResult, formatDuration, prepareExamSnapshot } from './utils/scoring';
import {
  clearSession,
  loadSession,
  loadTheme,
  saveSession,
  saveTheme,
} from './utils/storage';
import {
  appendResultLog,
  clearStudentSubmissions,
  loadAuthenticatedStudent,
  loadCatalog,
  loadResultsLog,
  loadSettings,
  loadStudents,
  loadSubmissions,
  mergeStudentSubmissions,
  resetCatalogToDefault,
  resetStudentsToDefault,
  saveAuthenticatedStudent,
  saveCatalog,
  saveResultsLog,
  saveSettings,
  saveStudentSubmission,
  saveStudents,
} from './utils/store';
import { fetchStudentSubmissionsFromWebhook } from './utils/sheetsSync';
import { runPythonTests } from './utils/pyodideRunner';
import { runSqlTests } from './utils/sqlRunner';
import { runWebTests } from './utils/webRunner';

export function App() {
  const [catalog, setCatalog] = useState(() => loadCatalog());
  const [students, setStudents] = useState(() => loadStudents());
  const [settings, setSettings] = useState(() => loadSettings());
  const [submissions, setSubmissions] = useState(() => loadSubmissions());
  const [resultsLog, setResultsLog] = useState(() => loadResultsLog());
  const [authenticatedStudent, setAuthenticatedStudent] = useState(() =>
    loadAuthenticatedStudent()
  );

  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [teacherMode, setTeacherMode] = useState(false);
  const [isSyncingStudentSubs, setIsSyncingStudentSubs] = useState(false);

  const [theme, setTheme] = useState(() => loadTheme());
  const [session, setSession] = useState(() => loadSession());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isFinishing, setIsFinishing] = useState(false);

  const finishingRef = useRef(false);

  const years = catalog.years ?? [];
  const exams = catalog.exams ?? [];

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  const activeExam = useMemo(() => {
    if (!session?.examId) return null;
    if (session.examSnapshot && session.examSnapshot.id === session.examId) {
      return session.examSnapshot;
    }
    return exams.find((e) => e.id === session.examId) ?? null;
  }, [exams, session?.examId, session?.examSnapshot]);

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

        for (const question of activeExam.questions) {
          if (question.type === 'coding') {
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
                // Mantém resultado anterior caso offline
              }
            }
          } else if (question.type === 'sql') {
            const studentSql =
              session.answers?.[question.id] ?? question.starterCode ?? '';
            const existingResult = updatedTestResults[question.id];
            const needsEval =
              !existingResult || existingResult.evaluatedCode !== studentSql;

            if (needsEval && (question.testCases ?? []).length > 0) {
              try {
                const testOutput = await runSqlTests(
                  question.schemaSql ?? '',
                  studentSql,
                  question.testCases ?? []
                );
                updatedTestResults[question.id] = {
                  ...testOutput,
                  evaluatedCode: studentSql,
                };
              } catch {
                // Ignora
              }
            }
          } else if (question.type === 'web') {
            const files =
              session.answers?.[question.id] ??
              question.starterFiles ?? {
                html: question.starterHtml ?? '',
                css: question.starterCss ?? '',
                js: question.starterJs ?? '',
              };
            const serializedFiles = JSON.stringify(files);
            const existingResult = updatedTestResults[question.id];
            const needsEval =
              !existingResult || existingResult.evaluatedCode !== serializedFiles;

            if (needsEval && (question.testCases ?? []).length > 0) {
              try {
                const testOutput = await runWebTests(files, question.testCases ?? []);
                updatedTestResults[question.id] = {
                  ...testOutput,
                  evaluatedCode: serializedFiles,
                };
              } catch {
                // Ignora
              }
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

        const resultSummary = calculateExamResult({
          exam: activeExam,
          answers: session.answers ?? {},
          codeTestResults: updatedTestResults,
        });

        const finishedAtIso = new Date(finishedAtMs).toISOString();
        const recordId = `${activeExam.id}__${(
          session.studentEmail || session.studentName
        )
          .trim()
          .toLowerCase()}__${finishedAtIso}`;

        if (session.studentEmail) {
          const nextSubs = saveStudentSubmission(session.studentEmail, activeExam.id, {
            submittedAt: finishedAtIso,
            grade10: resultSummary.grade10,
            percentage: resultSummary.percentage,
            earnedPoints: resultSummary.earnedPoints,
            totalPoints: resultSummary.totalPoints,
            timeSpentSeconds,
            autoFinished,
            correctionStatus: resultSummary.hasManualQuestions
              ? 'Aguardando correção'
              : 'Corrigida',
            sumWithQualitative: resultSummary.sumWithQualitative,
            qualitativeMaxPoints: resultSummary.qualitativeMaxPoints,
            qualitativeContribution: resultSummary.qualitativeContribution,
          });
          setSubmissions(nextSubs);
        }

        const fullPayload = {
          app: 'CodeExam',
          recordId,
          examId: activeExam.id,
          planMestraCode: activeExam.planMestraCode ?? '',
          examPeriod: activeExam.examPeriod ?? '1º Período',
          examCategory: activeExam.examCategory ?? 'Parcial',
          examTitle: activeExam.title,
          year: activeExam.year ?? session.studentYear ?? '',
          subject: activeExam.subject ?? '',
          studentName: session.studentName,
          studentEmail: session.studentEmail ?? '',
          studentYear: session.studentYear ?? activeExam.year ?? '',
          studentClass: session.studentClass,
          startedAt: session.startedAt,
          finishedAt: finishedAtIso,
          autoFinished: Boolean(autoFinished),
          timeSpentSeconds,
          timeSpentFormatted: formatDuration(timeSpentSeconds),
          score: {
            earnedPoints: resultSummary.earnedPoints,
            totalPoints: resultSummary.totalPoints,
            autoGradablePoints: resultSummary.autoGradablePoints,
            hasManualQuestions: resultSummary.hasManualQuestions,
            grade10: resultSummary.grade10,
            percentage: resultSummary.percentage,
            sumWithQualitative: resultSummary.sumWithQualitative,
            qualitativeMaxPoints: resultSummary.qualitativeMaxPoints,
            qualitativeContribution: resultSummary.qualitativeContribution,
          },
          antiCheat: {
            tabSwitchCount: (session.tabSwitchLog ?? []).length,
            events: session.tabSwitchLog ?? [],
          },
          questions: resultSummary.questionResults,
        };

        const nextLog = appendResultLog({
          recordId,
          submittedAt: finishedAtIso,
          year: fullPayload.year,
          studentClass: session.studentClass,
          subject: fullPayload.subject,
          examTitle: activeExam.title,
          examId: activeExam.id,
          planMestraCode: activeExam.planMestraCode ?? '',
          examPeriod: activeExam.examPeriod ?? '1º Período',
          examCategory: activeExam.examCategory ?? 'Parcial',
          studentName: session.studentName,
          studentEmail: session.studentEmail ?? '',
          grade10: resultSummary.grade10,
          earnedPoints: resultSummary.earnedPoints,
          totalPoints: resultSummary.totalPoints,
          percentage: resultSummary.percentage,
          timeSpentFormatted: fullPayload.timeSpentFormatted,
          tabSwitchCount: fullPayload.antiCheat.tabSwitchCount,
          correctionStatus: resultSummary.hasManualQuestions
            ? 'Aguardando correção'
            : 'Corrigida',
          payload: fullPayload,
        });
        setResultsLog(nextLog);

        setSession((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            status: 'finished',
            recordId,
            finishedAt: finishedAtIso,
            autoFinished,
            timeSpentSeconds,
            codeTestResults: updatedTestResults,
          };
        });

        if (typeof document !== 'undefined' && document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      } finally {
        finishingRef.current = false;
        setIsFinishing(false);
      }
    },
    [session, activeExam]
  );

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

  const handleStudentLogin = (studentObj) => {
    saveAuthenticatedStudent(studentObj);
    setAuthenticatedStudent(studentObj);
  };

  const handleStudentLogout = () => {
    saveAuthenticatedStudent(null);
    setAuthenticatedStudent(null);
  };

  const handleUpdateCatalog = (nextCatalog) => {
    saveCatalog(nextCatalog);
    setCatalog(nextCatalog);
  };

  const handleUpdateStudents = (nextStudents) => {
    saveStudents(nextStudents);
    setStudents(nextStudents);
  };

  const handleUpdateSettings = (nextSettings) => {
    saveSettings(nextSettings);
    setSettings(nextSettings);
  };

  const handleResetCatalog = () => {
    const restored = resetCatalogToDefault();
    setCatalog(restored);
  };

  const handleResetStudents = () => {
    const restored = resetStudentsToDefault();
    setStudents(restored);
  };

  const handleClearStudentSubmissions = (studentEmail) => {
    const nextSubs = clearStudentSubmissions(studentEmail);
    setSubmissions(nextSubs);
  };

  const handleUpdateResultRecord = (updatedRecord) => {
    const nextLog = resultsLog.some((r) => r.recordId === updatedRecord.recordId)
      ? resultsLog.map((r) => (r.recordId === updatedRecord.recordId ? updatedRecord : r))
      : [updatedRecord, ...resultsLog];
    saveResultsLog(nextLog);
    setResultsLog(nextLog);

    if (updatedRecord.studentEmail && updatedRecord.examId) {
      const qFeedbacks = (updatedRecord.payload?.questions ?? [])
        .filter((q) => String(q.teacherFeedback || '').trim() !== '')
        .map((q) => ({
          questionId: q.questionId,
          title: q.title,
          feedback: String(q.teacherFeedback || '').trim(),
          pointsEarned: Number(q.pointsEarned ?? 0),
          maxPoints: Number(q.maxPoints ?? 0),
        }));

      const nextSubs = saveStudentSubmission(updatedRecord.studentEmail, updatedRecord.examId, {
        submittedAt: updatedRecord.submittedAt,
        grade10: updatedRecord.grade10,
        percentage: updatedRecord.percentage,
        earnedPoints: updatedRecord.earnedPoints,
        totalPoints: updatedRecord.totalPoints,
        timeSpentSeconds: updatedRecord.payload?.timeSpentSeconds ?? 0,
        autoFinished: Boolean(updatedRecord.payload?.autoFinished),
        correctionStatus: updatedRecord.correctionStatus || 'Corrigida',
        teacherFeedback: String(updatedRecord.payload?.teacherFeedback || '').trim(),
        questionFeedbacks: qFeedbacks,
        sumWithQualitative: Boolean(updatedRecord.payload?.score?.sumWithQualitative),
        qualitativeMaxPoints: updatedRecord.payload?.score?.qualitativeMaxPoints ?? null,
        qualitativeContribution: updatedRecord.payload?.score?.qualitativeContribution ?? null,
        behaviorBonus: updatedRecord.payload?.score?.behaviorBonus ?? null,
        finalQualitativeGrade: updatedRecord.payload?.score?.finalQualitativeGrade ?? null,
      });
      setSubmissions(nextSubs);
    }
  };

  const syncStudentSubmissionsFromSheets = useCallback(
    async (studentEmail) => {
      const cleanEmail = (studentEmail || '').trim().toLowerCase();
      const cleanUrl = (settings.webhookUrl || '').trim();
      if (!cleanEmail || !cleanUrl) return;
      setIsSyncingStudentSubs(true);
      try {
        const remoteMap = await fetchStudentSubmissionsFromWebhook(cleanUrl, cleanEmail);
        if (remoteMap && Object.keys(remoteMap).length > 0) {
          const merged = mergeStudentSubmissions(cleanEmail, remoteMap);
          setSubmissions(merged);
        }
      } catch {
        // Silencioso para não atrapalhar acesso offline
      } finally {
        setIsSyncingStudentSubs(false);
      }
    },
    [settings.webhookUrl]
  );

  useEffect(() => {
    if (!authenticatedStudent?.email || teacherMode || session?.status === 'in_progress') {
      return;
    }
    syncStudentSubmissionsFromSheets(authenticatedStudent.email);
  }, [
    authenticatedStudent?.email,
    teacherMode,
    session?.status,
    syncStudentSubmissionsFromSheets,
  ]);

  const handleStartExam = ({
    studentName,
    studentEmail,
    studentYear,
    studentClass,
    exam,
  }) => {
    const startMs = Date.now();
    const examSnapshot = prepareExamSnapshot(exam);
    const initialAnswers = {};
    for (const q of examSnapshot.questions) {
      if (q.type === 'coding' || q.type === 'sql') {
        initialAnswers[q.id] = q.starterCode ?? '';
      } else if (q.type === 'web') {
        initialAnswers[q.id] = q.starterFiles ?? {
          html: q.starterHtml ?? '',
          css: q.starterCss ?? '',
          js: q.starterJs ?? '',
        };
      } else if (q.type === 'essay') {
        initialAnswers[q.id] = '';
      }
    }

    setNowMs(startMs);
    setSession({
      status: 'in_progress',
      examId: examSnapshot.id,
      examSnapshot,
      studentName,
      studentEmail,
      studentYear,
      studentClass,
      startedAt: new Date(startMs).toISOString(),
      endTimeMs: startMs + examSnapshot.durationMinutes * 60 * 1000,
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

  const handleMarkSessionSynced = useCallback((syncMessage) => {
    setSession((prev) => {
      if (!prev || prev.status !== 'finished') return prev;
      return {
        ...prev,
        webhookSynced: true,
        webhookSyncMessage: syncMessage || '',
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
        recordId={session.recordId}
        studentName={session.studentName}
        studentEmail={session.studentEmail}
        studentYear={session.studentYear}
        studentClass={session.studentClass}
        webhookUrl={settings.webhookUrl}
        alreadySynced={Boolean(session.webhookSynced)}
        initialSyncMessage={session.webhookSyncMessage ?? ''}
        onMarkSynced={handleMarkSessionSynced}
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

  if (teacherMode) {
    return (
      <TeacherDashboard
        years={years}
        exams={exams}
        students={students}
        submissions={submissions}
        resultsLog={resultsLog}
        settings={settings}
        onUpdateCatalog={handleUpdateCatalog}
        onUpdateStudents={handleUpdateStudents}
        onUpdateSettings={handleUpdateSettings}
        onResetCatalog={handleResetCatalog}
        onResetStudents={handleResetStudents}
        onClearStudentSubmissions={handleClearStudentSubmissions}
        onUpdateResultRecord={handleUpdateResultRecord}
        onExit={() => setTeacherMode(false)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  const activeStudentSubmissions = authenticatedStudent?.email
    ? submissions[authenticatedStudent.email.trim().toLowerCase()] ?? {}
    : {};

  return (
    <>
      <StartScreen
        years={years}
        exams={exams}
        students={students}
        settings={settings}
        studentSubmissions={activeStudentSubmissions}
        isSyncingSubmissions={isSyncingStudentSubs}
        onRefreshSubmissions={() =>
          authenticatedStudent?.email &&
          syncStudentSubmissionsFromSheets(authenticatedStudent.email)
        }
        authenticatedStudent={authenticatedStudent}
        onStudentLogin={handleStudentLogin}
        onStudentLogout={handleStudentLogout}
        onOpenTeacherPanel={() => setTeacherModalOpen(true)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onStartExam={handleStartExam}
      />

      {teacherModalOpen && (
        <TeacherLoginModal
          expectedEmail={settings.teacherEmail}
          expectedHash={settings.teacherPasswordHash}
          onSuccess={() => {
            setTeacherModalOpen(false);
            setTeacherMode(true);
          }}
          onClose={() => setTeacherModalOpen(false)}
        />
      )}
    </>
  );
}

export default App;
