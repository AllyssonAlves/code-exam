import { useState } from 'react';
import { Code2, HelpCircle, Plus, Trash2, X } from 'lucide-react';

function createEmptyMcQuestion(idx) {
  return {
    id: `q-${Date.now()}-${idx}`,
    type: 'multiple_choice',
    title: 'Nova Questão Teórica',
    points: 2,
    prompt: 'Escreva o enunciado da questão aqui.',
    options: [
      { id: 'A', text: 'Alternativa A' },
      { id: 'B', text: 'Alternativa B' },
      { id: 'C', text: 'Alternativa C' },
      { id: 'D', text: 'Alternativa D' },
    ],
    correctOption: 'A',
  };
}

function createEmptyCodingQuestion(idx) {
  return {
    id: `q-${Date.now()}-${idx}`,
    type: 'coding',
    title: 'Nova Questão Python',
    points: 3,
    language: 'python',
    functionName: 'resolver',
    prompt: 'Implemente a função `resolver(x)` que retorna...',
    starterCode: 'def resolver(x):\n    pass\n',
    testCases: [
      {
        id: `tc-${Date.now()}-1`,
        description: 'Caso de teste 1',
        args: [2],
        expected: 4,
        hidden: false,
      },
      {
        id: `tc-${Date.now()}-2`,
        description: 'Caso oculto',
        args: [0],
        expected: 0,
        hidden: true,
      },
    ],
  };
}

export function ExamEditorModal({ years, initialExam, onSave, onClose }) {
  const defaultYear = initialExam?.year ?? years[0]?.id ?? '1º Ano';
  const defaultYearObj = years.find((y) => y.id === defaultYear) ?? years[0];

  const [draft, setDraft] = useState(() => {
    if (initialExam) {
      return {
        ...initialExam,
        instructionsText: (initialExam.instructions ?? []).join('\n'),
        questions: (initialExam.questions ?? []).map((q) => ({
          ...q,
          testCases: (q.testCases ?? []).map((tc) => ({
            ...tc,
            argsText: JSON.stringify(tc.args ?? []),
            expectedText: JSON.stringify(tc.expected ?? null),
          })),
        })),
      };
    }

    return {
      id: `prova-${Date.now()}`,
      year: defaultYear,
      subject: defaultYearObj?.subjects?.[0] ?? '',
      allowedClasses: defaultYearObj?.classes ?? [],
      title: 'Nova Avaliação',
      subtitle: '',
      durationMinutes: 45,
      published: true,
      blockPaste: true,
      requireFullscreen: false,
      shuffleQuestions: true,
      shuffleOptions: true,
      showCorrectionOnResult: false,
      instructionsText:
        'Leia atentamente cada enunciado.\nSeu progresso é salvo automaticamente.',
      questions: [createEmptyMcQuestion(1)],
    };
  });

  const [error, setError] = useState('');

  const yearObj = years.find((y) => y.id === draft.year) ?? years[0];
  const availableClasses = yearObj?.classes ?? [];
  const availableSubjects = yearObj?.subjects ?? [];

  const handleYearChange = (nextYearId) => {
    const nextY = years.find((y) => y.id === nextYearId);
    setDraft((prev) => ({
      ...prev,
      year: nextYearId,
      subject: nextY?.subjects?.[0] ?? '',
      allowedClasses: nextY?.classes ?? [],
    }));
  };

  const toggleAllowedClass = (cls) => {
    setDraft((prev) => {
      const current = prev.allowedClasses ?? [];
      const exists = current.includes(cls);
      return {
        ...prev,
        allowedClasses: exists
          ? current.filter((c) => c !== cls)
          : [...current, cls],
      };
    });
  };

  const updateQuestion = (qIdx, patch) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === qIdx ? { ...q, ...patch } : q)),
    }));
  };

  const removeQuestion = (qIdx) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== qIdx),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setError('Informe o título da avaliação.');
      return;
    }
    if (!draft.subject.trim()) {
      setError('Informe a disciplina.');
      return;
    }
    if ((draft.allowedClasses ?? []).length === 0) {
      setError('Selecione pelo menos uma turma autorizada.');
      return;
    }
    if ((draft.questions ?? []).length === 0) {
      setError('Adicione pelo menos uma questão.');
      return;
    }

    // Valida e converte argsText / expectedText dos casos de teste
    const normalizedQuestions = [];
    for (let i = 0; i < draft.questions.length; i += 1) {
      const q = draft.questions[i];
      if (q.type === 'multiple_choice') {
        normalizedQuestions.push({
          id: q.id,
          type: 'multiple_choice',
          title: q.title,
          points: Number(q.points) || 1,
          prompt: q.prompt,
          options: q.options,
          correctOption: q.correctOption,
        });
      } else {
        const parsedTests = [];
        for (let t = 0; t < (q.testCases ?? []).length; t += 1) {
          const tc = q.testCases[t];
          try {
            const args = JSON.parse(tc.argsText ?? '[]');
            const expected = JSON.parse(tc.expectedText ?? 'null');
            if (!Array.isArray(args)) {
              setError(`Questão ${i + 1}, Teste ${t + 1}: "args" deve ser um array JSON (ex: [1, 2]).`);
              return;
            }
            parsedTests.push({
              id: tc.id,
              description: tc.description,
              args,
              expected,
              hidden: Boolean(tc.hidden),
            });
          } catch {
            setError(`Questão ${i + 1}, Teste ${t + 1}: JSON inválido nos argumentos ou retorno esperado.`);
            return;
          }
        }
        normalizedQuestions.push({
          id: q.id,
          type: 'coding',
          title: q.title,
          points: Number(q.points) || 1,
          language: 'python',
          functionName: q.functionName.trim() || 'resolver',
          prompt: q.prompt,
          starterCode: q.starterCode,
          testCases: parsedTests,
        });
      }
    }

    onSave({
      id: draft.id,
      year: draft.year,
      subject: draft.subject.trim(),
      allowedClasses: draft.allowedClasses,
      title: draft.title.trim(),
      subtitle: draft.subtitle.trim(),
      durationMinutes: Math.max(5, Number(draft.durationMinutes) || 45),
      published: draft.published !== false,
      blockPaste: Boolean(draft.blockPaste),
      requireFullscreen: Boolean(draft.requireFullscreen),
      shuffleQuestions: Boolean(draft.shuffleQuestions),
      shuffleOptions: Boolean(draft.shuffleOptions),
      showCorrectionOnResult: draft.showCorrectionOnResult !== false,
      instructions: draft.instructionsText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      questions: normalizedQuestions,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {initialExam ? 'Editar Avaliação' : 'Nova Avaliação'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6 text-xs">
          {/* Metadados da Prova */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Título da Prova
              </label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Subtítulo / Descrição breve
              </label>
              <input
                type="text"
                value={draft.subtitle}
                onChange={(e) => setDraft((p) => ({ ...p, subtitle: e.target.value }))}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Série / Ano
              </label>
              <select
                value={draft.year}
                onChange={(e) => handleYearChange(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Disciplina
              </label>
              <select
                value={draft.subject}
                onChange={(e) => setDraft((p) => ({ ...p, subject: e.target.value }))}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {availableSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                {!availableSubjects.includes(draft.subject) && draft.subject && (
                  <option value={draft.subject}>{draft.subject}</option>
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Turmas autorizadas
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                {availableClasses.map((cls) => {
                  const checked = (draft.allowedClasses ?? []).includes(cls);
                  return (
                    <label
                      key={cls}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition ${
                        checked
                          ? 'border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                          : 'border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAllowedClass(cls)}
                        className="sr-only"
                      />
                      <span>{cls}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Tempo (min)
                </label>
                <input
                  type="number"
                  min={5}
                  value={draft.durationMinutes}
                  onChange={(e) => setDraft((p) => ({ ...p, durationMinutes: e.target.value }))}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div className="flex flex-col justify-end gap-2 pb-1">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.published !== false}
                    onChange={(e) => setDraft((p) => ({ ...p, published: e.target.checked }))}
                  />
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">Publicada</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.blockPaste)}
                    onChange={(e) => setDraft((p) => ({ ...p, blockPaste: e.target.checked }))}
                  />
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">Bloquear cola</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 sm:col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(draft.shuffleQuestions)}
                  onChange={(e) => setDraft((p) => ({ ...p, shuffleQuestions: e.target.checked }))}
                />
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Embaralhar questões
                </span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(draft.shuffleOptions)}
                  onChange={(e) => setDraft((p) => ({ ...p, shuffleOptions: e.target.checked }))}
                />
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Embaralhar alternativas (A–D)
                </span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.showCorrectionOnResult === false}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, showCorrectionOnResult: !e.target.checked }))
                  }
                />
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Ocultar gabarito ao finalizar
                </span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(draft.requireFullscreen)}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, requireFullscreen: e.target.checked }))
                  }
                />
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Exigir Modo Tela Cheia
                </span>
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Instruções (uma por linha)
              </label>
              <textarea
                rows={3}
                value={draft.instructionsText}
                onChange={(e) => setDraft((p) => ({ ...p, instructionsText: e.target.value }))}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Questões */}
          <div className="space-y-4 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Questões ({draft.questions.length})
              </h4>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      questions: [...p.questions, createEmptyMcQuestion(p.questions.length + 1)],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-indigo-500" />
                  + Múltipla Escolha
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      questions: [...p.questions, createEmptyCodingQuestion(p.questions.length + 1)],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  <Code2 className="h-3.5 w-3.5 text-emerald-500" />
                  + Programação Python
                </button>
              </div>
            </div>

            {draft.questions.map((q, qIdx) => (
              <div
                key={q.id}
                className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Q{qIdx + 1} · {q.type === 'coding' ? 'Programação Python' : 'Múltipla Escolha'}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeQuestion(qIdx)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-zinc-500">Título da questão</label>
                    <input
                      type="text"
                      value={q.title}
                      onChange={(e) => updateQuestion(qIdx, { title: e.target.value })}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-zinc-500">Pontos</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={q.points}
                      onChange={(e) => updateQuestion(qIdx, { points: e.target.value })}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-zinc-500">Enunciado (suporta ```python ... ```)</label>
                  <textarea
                    rows={3}
                    value={q.prompt}
                    onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                    className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>

                {q.type === 'multiple_choice' ? (
                  <div className="space-y-2">
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => (
                        <div key={opt.id} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${q.id}`}
                            checked={q.correctOption === opt.id}
                            onChange={() => updateQuestion(qIdx, { correctOption: opt.id })}
                            title="Marcar como correta"
                          />
                          <span className="font-bold">{opt.id}</span>
                          <input
                            type="text"
                            value={opt.text}
                            onChange={(e) => {
                              const nextOpts = q.options.map((o, oi) =>
                                oi === optIdx ? { ...o, text: e.target.value } : o
                              );
                              updateQuestion(qIdx, { options: nextOpts });
                            }}
                            className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-zinc-500">Nome da função Python</label>
                        <input
                          type="text"
                          value={q.functionName}
                          onChange={(e) => updateQuestion(qIdx, { functionName: e.target.value })}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-zinc-500">Código inicial</label>
                      <textarea
                        rows={4}
                        value={q.starterCode}
                        onChange={(e) => updateQuestion(qIdx, { starterCode: e.target.value })}
                        className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-zinc-600 dark:text-zinc-300">
                          Casos de Teste
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuestion(qIdx, {
                              testCases: [
                                ...(q.testCases ?? []),
                                {
                                  id: `tc-${Date.now()}`,
                                  description: 'Novo teste',
                                  argsText: '[1]',
                                  expectedText: '1',
                                  hidden: false,
                                },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-zinc-200 px-2 py-1 text-[11px] hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                        >
                          <Plus className="h-3 w-3" />
                          Teste
                        </button>
                      </div>
                      {(q.testCases ?? []).map((tc, tIdx) => (
                        <div
                          key={tc.id}
                          className="grid items-center gap-2 rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900 sm:grid-cols-12"
                        >
                          <input
                            type="text"
                            placeholder="Descrição"
                            value={tc.description}
                            onChange={(e) => {
                              const next = q.testCases.map((item, ti) =>
                                ti === tIdx ? { ...item, description: e.target.value } : item
                              );
                              updateQuestion(qIdx, { testCases: next });
                            }}
                            className="rounded border border-zinc-200 px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950 sm:col-span-4"
                          />
                          <input
                            type="text"
                            placeholder="args JSON ex: [[1,2]]"
                            value={tc.argsText}
                            onChange={(e) => {
                              const next = q.testCases.map((item, ti) =>
                                ti === tIdx ? { ...item, argsText: e.target.value } : item
                              );
                              updateQuestion(qIdx, { testCases: next });
                            }}
                            className="rounded border border-zinc-200 px-2 py-1 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-950 sm:col-span-3"
                          />
                          <input
                            type="text"
                            placeholder="esperado JSON"
                            value={tc.expectedText}
                            onChange={(e) => {
                              const next = q.testCases.map((item, ti) =>
                                ti === tIdx ? { ...item, expectedText: e.target.value } : item
                              );
                              updateQuestion(qIdx, { testCases: next });
                            }}
                            className="rounded border border-zinc-200 px-2 py-1 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-950 sm:col-span-2"
                          />
                          <label className="inline-flex items-center gap-1 text-[11px] sm:col-span-2">
                            <input
                              type="checkbox"
                              checked={Boolean(tc.hidden)}
                              onChange={(e) => {
                                const next = q.testCases.map((item, ti) =>
                                  ti === tIdx ? { ...item, hidden: e.target.checked } : item
                                );
                                updateQuestion(qIdx, { testCases: next });
                              }}
                            />
                            Oculto
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(qIdx, {
                                testCases: q.testCases.filter((_, ti) => ti !== tIdx),
                              })
                            }
                            className="justify-self-end text-red-500 hover:text-red-400 sm:col-span-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 font-medium text-red-600 dark:text-red-400">
              {error}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-xl bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Salvar Avaliação
          </button>
        </div>
      </form>
    </div>
  );
}
