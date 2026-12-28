function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    let rand = Math.random();
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      rand = buf[0] / (0xffffffff + 1);
    }
    const j = Math.floor(rand * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Cria um snapshot imutável da prova para a sessão do aluno,
 * aplicando embaralhamento de questões e alternativas quando configurado.
 */
export function prepareExamSnapshot(exam) {
  if (!exam) return exam;

  const baseQuestions = (exam.questions ?? []).map((q) => {
    if (q.type === 'multiple_choice' && Array.isArray(q.options)) {
      const nextOptions = exam.shuffleOptions ? shuffleArray(q.options) : [...q.options];
      return {
        ...q,
        options: nextOptions,
      };
    }
    return { ...q };
  });

  return {
    ...exam,
    questions: exam.shuffleQuestions ? shuffleArray(baseQuestions) : baseQuestions,
  };
}

/**
 * Calcula a pontuação final da prova a partir das respostas e resultados dos testes.
 * Questões de múltipla escolha valem pontuação integral se corretas.
 * Questões de programação valem pontuação proporcional aos casos de teste aprovados.
 */
export function calculateExamResult({ exam, answers, codeTestResults }) {
  let totalPoints = 0;
  let earnedPoints = 0;

  const questionResults = exam.questions.map((question) => {
    const maxPoints = Number(question.points ?? 1);
    totalPoints += maxPoints;

    if (question.type === 'multiple_choice') {
      const selected = answers[question.id] ?? null;
      const isCorrect = selected !== null && selected === question.correctOption;
      const pointsEarned = isCorrect ? maxPoints : 0;
      earnedPoints += pointsEarned;

      const options = question.options ?? [];
      const selectedIdx = selected ? options.findIndex((o) => o.id === selected) : -1;
      const correctIdx = options.findIndex((o) => o.id === question.correctOption);

      const displaySelectedOption =
        selectedIdx >= 0 ? String.fromCharCode(65 + selectedIdx) : selected;
      const displayCorrectOption =
        correctIdx >= 0 ? String.fromCharCode(65 + correctIdx) : question.correctOption;

      return {
        questionId: question.id,
        title: question.title,
        type: question.type,
        answered: selected !== null,
        selectedOption: selected,
        correctOption: question.correctOption,
        displaySelectedOption,
        displayCorrectOption,
        isCorrect,
        pointsEarned,
        maxPoints,
      };
    }

    const testResult = codeTestResults[question.id] ?? null;
    const totalTests = question.testCases?.length ?? 0;
    const passedTests = testResult ? testResult.passedCount : 0;
    const ratio = totalTests > 0 ? passedTests / totalTests : 0;
    const pointsEarned = Number((maxPoints * ratio).toFixed(2));
    earnedPoints += pointsEarned;

    const studentCode = answers[question.id] ?? question.starterCode ?? '';
    const hasModifiedCode = studentCode.trim() !== (question.starterCode ?? '').trim();

    return {
      questionId: question.id,
      title: question.title,
      type: question.type,
      answered: hasModifiedCode || Boolean(testResult),
      tested: Boolean(testResult),
      passedTests,
      totalTests,
      allPassed: Boolean(testResult?.allPassed),
      pointsEarned,
      maxPoints,
      code: studentCode,
    };
  });

  const roundedEarned = Number(earnedPoints.toFixed(2));
  const percentage = totalPoints > 0 ? Math.round((roundedEarned / totalPoints) * 100) : 0;
  const grade10 = totalPoints > 0 ? Number(((roundedEarned / totalPoints) * 10).toFixed(1)) : 0;

  return {
    earnedPoints: roundedEarned,
    totalPoints,
    percentage,
    grade10,
    questionResults,
  };
}

export function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
