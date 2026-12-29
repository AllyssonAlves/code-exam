import { useEffect, useMemo, useState } from 'react';
import {
  Code2,
  Database,
  FileText,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { fetchPlanCodesFromWebhook } from '../../utils/sheetsSync';

const DEFAULT_PLAN_MESTRA_CODES = [
  'INF-1DDS-A1',
  'INF-1DDS-A2',
  'INF-1DDS-A3',
  'LOG-1DDS-A1',
  'LOG-1DDS-A2',
  'LOG-1DDS-A3',
  'WEB-2DDS-A1',
  'WEB-2DDS-A2',
  'WEB-2DDS-A3',
  'BDD-2DDS-A1',
  'BDD-2DDS-A2',
  'BDD-2DDS-A3',
  'DIU-2DDS-A1',
  'DIU-2DDS-A2',
  'DIU-2DDS-A3',
  'APS-2DDS-A1',
  'POO-2DDS-A1',
];

function createEmptyMcQuestion(idx) {
  return {
    id: `q-${Date.now()}-${idx}`,
    type: 'multiple_choice',
    title: 'Nova Questão Teórica',
    points: 2,
    prompt: 'Escreva o enunciado da questão aqui.',
    imageUrl: '',
    imageCaption: '',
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
    imageUrl: '',
    imageCaption: '',
    starterCode: 'def resolver(x):\n    pass\n',
    testCases: [
      {
        id: `tc-${Date.now()}-1`,
        description: 'Caso de teste 1',
        argsText: '[2]',
        expectedText: '4',
        hidden: false,
      },
      {
        id: `tc-${Date.now()}-2`,
        description: 'Caso oculto',
        argsText: '[0]',
        expectedText: '0',
        hidden: true,
      },
    ],
  };
}

function createEmptySqlQuestion(idx) {
  return {
    id: `q-${Date.now()}-${idx}`,
    type: 'sql',
    title: 'Nova Consulta SQL',
    points: 3,
    prompt: 'Escreva uma consulta SQL para listar os registros solicitados.',
    imageUrl: '',
    imageCaption: '',
    schemaDescription: 'alunos(id, nome, nota)',
    schemaSql:
      "CREATE TABLE alunos (id INTEGER PRIMARY KEY, nome TEXT, nota REAL);\nINSERT INTO alunos VALUES (1, 'Ana', 8.5), (2, 'Bruno', 6.0), (3, 'Carla', 9.2);",
    starterCode: 'SELECT nome, nota FROM alunos;\n',
    testCases: [
      {
        id: `sqltc-${Date.now()}-1`,
        description: 'Retorna alunos com nota >= 7',
        expectedRowsText: '[["Carla",9.2],["Ana",8.5]]',
        expectedColumnsText: '["nome","nota"]',
        validationQuery: '',
        hidden: false,
      },
    ],
  };
}

function createEmptyWebQuestion(idx) {
  return {
    id: `q-${Date.now()}-${idx}`,
    type: 'web',
    title: 'Novo Desafio HTML/CSS/JS',
    points: 3,
    prompt: 'Implemente a página solicitada utilizando HTML, CSS e JavaScript.',
    imageUrl: '',
    imageCaption: '',
    starterFiles: {
      html: '<h1 id="titulo">Olá, Web!</h1>\n<button id="btn">Clique</button>\n',
      css: 'body { font-family: sans-serif; }\n',
      js: '// Escreva seu JavaScript aqui\n',
    },
    testCases: [
      {
        id: `webtc-${Date.now()}-1`,
        description: 'Existe um título h1#titulo',
        type: 'exists',
        selector: 'h1#titulo',
        expected: '',
        attr: '',
        hidden: false,
      },
    ],
  };
}

function createEmptyEssayQuestion(idx) {
  return {
    id: `q-${Date.now()}-${idx}`,
    type: 'essay',
    title: 'Nova Questão Dissertativa',
    points: 3,
    prompt: 'Explique com suas palavras o conceito abordado.',
    imageUrl: '',
    imageCaption: '',
  };
}

function getQuestionTypeLabel(type) {
  switch (type) {
    case 'coding':
      return 'Programação Python';
    case 'sql':
      return 'Banco de Dados (SQL)';
    case 'web':
      return 'Sandbox Web (HTML/CSS/JS)';
    case 'essay':
      return 'Dissertativa';
    default:
      return 'Múltipla Escolha';
  }
}

export function ExamEditorModal({
  years,
  initialExam,
  webhookUrl = '',
  adminToken = '',
  onSave,
  onClose,
}) {
  const defaultYear = initialExam?.year ?? years[0]?.id ?? '1º Ano';
  const defaultYearObj = years.find((y) => y.id === defaultYear) ?? years[0];
  const [remotePlanCodes, setRemotePlanCodes] = useState([]);

  useEffect(() => {
    let active = true;
    const cleanUrl = (webhookUrl || '').trim();
    if (!cleanUrl) return undefined;
    fetchPlanCodesFromWebhook(cleanUrl, adminToken)
      .then((codes) => {
        if (active && Array.isArray(codes) && codes.length > 0) {
          setRemotePlanCodes(codes);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [webhookUrl, adminToken]);

  const planCodeSuggestions = useMemo(() => {
    const merged = new Set([...remotePlanCodes, ...DEFAULT_PLAN_MESTRA_CODES]);
    return Array.from(merged).sort();
  }, [remotePlanCodes]);

  const [draft, setDraft] = useState(() => {
    if (initialExam) {
      return {
        ...initialExam,
        planMestraCode: initialExam.planMestraCode ?? '',
        examPeriod: initialExam.examPeriod ?? '1º Período',
        examCategory: initialExam.examCategory ?? 'Parcial',
        sumWithQualitative: Boolean(initialExam.sumWithQualitative),
        qualitativeMaxPoints: initialExam.qualitativeMaxPoints ?? 4,
        instructionsText: (initialExam.instructions ?? []).join('\n'),
        questions: (initialExam.questions ?? []).map((q) => {
          if (q.type === 'coding') {
            return {
              ...q,
              imageUrl: q.imageUrl ?? '',
              imageCaption: q.imageCaption ?? '',
              testCases: (q.testCases ?? []).map((tc) => ({
                ...tc,
                argsText: JSON.stringify(tc.args ?? []),
                expectedText: JSON.stringify(tc.expected ?? null),
              })),
            };
          }
          if (q.type === 'sql') {
            return {
              ...q,
              imageUrl: q.imageUrl ?? '',
              imageCaption: q.imageCaption ?? '',
              schemaDescription: q.schemaDescription ?? '',
              schemaSql: q.schemaSql ?? '',
              testCases: (q.testCases ?? []).map((tc) => ({
                ...tc,
                expectedRowsText: JSON.stringify(tc.expectedRows ?? []),
                expectedColumnsText: JSON.stringify(tc.expectedColumns ?? []),
                validationQuery: tc.validationQuery ?? '',
              })),
            };
          }
          if (q.type === 'web') {
            return {
              ...q,
              imageUrl: q.imageUrl ?? '',
              imageCaption: q.imageCaption ?? '',
              starterFiles: q.starterFiles ?? {
                html: q.starterHtml ?? '',
                css: q.starterCss ?? '',
                js: q.starterJs ?? '',
              },
              testCases: (q.testCases ?? []).map((tc) => ({
                ...tc,
                type: tc.type ?? 'exists',
                selector: tc.selector ?? '',
                expected: tc.expected ?? '',
                attr: tc.attr ?? '',
              })),
            };
          }
          return {
            ...q,
            imageUrl: q.imageUrl ?? '',
            imageCaption: q.imageCaption ?? '',
          };
        }),
      };
    }

    return {
      id: `prova-${Date.now()}`,
      planMestraCode: '',
      examPeriod: '1º Período',
      examCategory: 'Parcial',
      sumWithQualitative: false,
      qualitativeMaxPoints: 4,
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

  const handleImageFileUpload = (qIdx, file) => {
    if (!file) return;
    if (file.size > 700 * 1024) {
      setError('A imagem deve ter no máximo 700 KB para manter o arquivo leve no GitHub Pages.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateQuestion(qIdx, { imageUrl: String(reader.result ?? '') });
    };
    reader.readAsDataURL(file);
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

    const normalizedQuestions = [];
    for (let i = 0; i < draft.questions.length; i += 1) {
      const q = draft.questions[i];
      const mediaFields = {
        ...(q.imageUrl?.trim() ? { imageUrl: q.imageUrl.trim() } : {}),
        ...(q.imageCaption?.trim() ? { imageCaption: q.imageCaption.trim() } : {}),
      };

      if (q.type === 'multiple_choice') {
        normalizedQuestions.push({
          id: q.id,
          type: 'multiple_choice',
          title: q.title,
          points: Number(q.points) || 1,
          prompt: q.prompt,
          ...mediaFields,
          options: q.options,
          correctOption: q.correctOption,
        });
      } else if (q.type === 'essay') {
        normalizedQuestions.push({
          id: q.id,
          type: 'essay',
          title: q.title,
          points: Number(q.points) || 1,
          prompt: q.prompt,
          ...mediaFields,
        });
      } else if (q.type === 'sql') {
        const parsedTests = [];
        for (let t = 0; t < (q.testCases ?? []).length; t += 1) {
          const tc = q.testCases[t];
          try {
            const expectedRows = JSON.parse(tc.expectedRowsText ?? '[]');
            const expectedColumns = JSON.parse(tc.expectedColumnsText ?? '[]');
            parsedTests.push({
              id: tc.id,
              description: tc.description,
              expectedRows,
              ...(Array.isArray(expectedColumns) && expectedColumns.length > 0
                ? { expectedColumns }
                : {}),
              ...(tc.validationQuery?.trim()
                ? { validationQuery: tc.validationQuery.trim() }
                : {}),
              hidden: Boolean(tc.hidden),
            });
          } catch {
            setError(
              `Questão ${i + 1}, Teste SQL ${t + 1}: JSON inválido nas linhas ou colunas esperadas.`
            );
            return;
          }
        }
        normalizedQuestions.push({
          id: q.id,
          type: 'sql',
          title: q.title,
          points: Number(q.points) || 1,
          prompt: q.prompt,
          ...mediaFields,
          schemaDescription: q.schemaDescription ?? '',
          schemaSql: q.schemaSql ?? '',
          starterCode: q.starterCode ?? '',
          testCases: parsedTests,
        });
      } else if (q.type === 'web') {
        normalizedQuestions.push({
          id: q.id,
          type: 'web',
          title: q.title,
          points: Number(q.points) || 1,
          prompt: q.prompt,
          ...mediaFields,
          starterFiles: q.starterFiles ?? { html: '', css: '', js: '' },
          testCases: (q.testCases ?? []).map((tc) => ({
            id: tc.id,
            description: tc.description,
            type: tc.type || 'exists',
            selector: tc.selector || '',
            expected: tc.expected ?? '',
            ...(tc.attr ? { attr: tc.attr } : {}),
            hidden: Boolean(tc.hidden),
          })),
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
          ...mediaFields,
          starterCode: q.starterCode,
          testCases: parsedTests,
        });
      }
    }

    onSave({
      id: draft.id,
      planMestraCode: (draft.planMestraCode ?? '').trim().toUpperCase(),
      examPeriod: (draft.examPeriod ?? '1º Período').trim() || '1º Período',
      examCategory: (draft.examCategory ?? 'Parcial').trim() || 'Parcial',
      sumWithQualitative:
        draft.examCategory === 'Qualitativa' && Boolean(draft.sumWithQualitative),
      qualitativeMaxPoints:
        draft.examCategory === 'Qualitativa' && draft.sumWithQualitative
          ? Math.min(10, Math.max(0.5, Number(draft.qualitativeMaxPoints) || 4))
          : null,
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
                Código na Plan Mestra DDS BT (opcional)
              </label>
              <input
                type="text"
                list="plan-mestra-codes"
                value={draft.planMestraCode ?? ''}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    planMestraCode: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="Ex.: BDD-2DDS-A1 (A1/A4=Parcial, A2/A5=Qualit., A3/A6=Global)"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <datalist id="plan-mestra-codes">
                {planCodeSuggestions.map((code) => (
                  <option key={code} value={code} />
                ))}
              </datalist>
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {remotePlanCodes.length > 0
                  ? `${remotePlanCodes.length} código(s) sincronizado(s) da Plan Mestra · `
                  : ''}
                Padrão da planilha por disciplina semestral: <code>A1/A4</code> Parcial ·{' '}
                <code>A2/A5</code> Qualitativa (soma com comportamento) ·{' '}
                <code>A3/A6</code> Global (peso maior).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Período
                </label>
                <select
                  value={draft.examPeriod ?? '1º Período'}
                  onChange={(e) => setDraft((p) => ({ ...p, examPeriod: e.target.value }))}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  <option value="1º Período">1º Período</option>
                  <option value="2º Período">2º Período</option>
                  <option value="3º Período">3º Período</option>
                  <option value="4º Período">4º Período</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Tipo (Referência)
                </label>
                <select
                  value={draft.examCategory ?? 'Parcial'}
                  onChange={(e) => setDraft((p) => ({ ...p, examCategory: e.target.value }))}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  <option value="Global">Global (Principal)</option>
                  <option value="Parcial">Parcial</option>
                  <option value="Qualitativa">Qualitativa</option>
                  <option value="Recuperação">Recuperação</option>
                </select>
              </div>
            </div>

            {draft.examCategory === 'Qualitativa' && (
              <div className="rounded-xl border border-violet-500/30 bg-violet-500/[0.06] p-4 sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-violet-800 dark:text-violet-300">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.sumWithQualitative)}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, sumWithQualitative: e.target.checked }))
                    }
                  />
                  <span>Somar esta prova com a nota Qualitativa (comportamento / participação)</span>
                </label>

                {draft.sumWithQualitative && (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Valor máximo desta prova na soma Qualitativa (0,5 a 10 pts):
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="10"
                      value={draft.qualitativeMaxPoints ?? 4}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, qualitativeMaxPoints: e.target.value }))
                      }
                      className="w-24 rounded-lg border border-violet-300 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-900 outline-none dark:border-violet-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Ex.: 4,0 pts desta atividade somam com até 6,0 pts de comportamento (teto 10,0 na aba Notas/Boletim).
                    </span>
                  </div>
                )}
              </div>
            )}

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
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      questions: [...p.questions, createEmptyMcQuestion(p.questions.length + 1)],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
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
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  <Code2 className="h-3.5 w-3.5 text-emerald-500" />
                  + Python
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      questions: [...p.questions, createEmptySqlQuestion(p.questions.length + 1)],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  <Database className="h-3.5 w-3.5 text-amber-500" />
                  + SQL
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      questions: [...p.questions, createEmptyWebQuestion(p.questions.length + 1)],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  <Globe className="h-3.5 w-3.5 text-blue-500" />
                  + Web
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      questions: [...p.questions, createEmptyEssayQuestion(p.questions.length + 1)],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  <FileText className="h-3.5 w-3.5 text-purple-500" />
                  + Dissertativa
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
                    Q{qIdx + 1} · {getQuestionTypeLabel(q.type)}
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
                  <label className="mb-1 block text-zinc-500">Enunciado (suporta ```código```)</label>
                  <textarea
                    rows={3}
                    value={q.prompt}
                    onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                    className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>

                {/* Imagem / Diagrama opcional */}
                <div className="grid gap-2 rounded-xl border border-zinc-200/80 bg-white/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/50 sm:grid-cols-12">
                  <div className="flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-300 sm:col-span-12">
                    <ImageIcon className="h-3.5 w-3.5 text-blue-500" />
                    <span>Imagem ou Diagrama (opcional)</span>
                  </div>
                  <input
                    type="text"
                    placeholder="URL da imagem ou Data URI (https://...)"
                    value={q.imageUrl ?? ''}
                    onChange={(e) => updateQuestion(qIdx, { imageUrl: e.target.value })}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950 sm:col-span-6"
                  />
                  <input
                    type="text"
                    placeholder="Legenda do diagrama"
                    value={q.imageCaption ?? ''}
                    onChange={(e) => updateQuestion(qIdx, { imageCaption: e.target.value })}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950 sm:col-span-4"
                  />
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 sm:col-span-2">
                    Enviar arq.
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleImageFileUpload(qIdx, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                {q.type === 'multiple_choice' && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => (
                      <div key={opt.id} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${q.id}`}
                          checked={q.correctOption === opt.id}
                          onChange={() => updateQuestion(qIdx, { correctOption: opt.id })}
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
                )}

                {q.type === 'coding' && (
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-zinc-500">Nome da função Python</label>
                      <input
                        type="text"
                        value={q.functionName}
                        onChange={(e) => updateQuestion(qIdx, { functionName: e.target.value })}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900 sm:w-64"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-zinc-500">Código inicial</label>
                      <textarea
                        rows={3}
                        value={q.starterCode}
                        onChange={(e) => updateQuestion(qIdx, { starterCode: e.target.value })}
                        className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-zinc-600 dark:text-zinc-300">
                          Casos de Teste Python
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
                          className="inline-flex items-center gap-1 rounded border border-zinc-200 px-2 py-1 text-[11px] hover:bg-zinc-100 dark:border-zinc-800"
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
                            placeholder="args JSON"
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

                {q.type === 'sql' && (
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-zinc-500">Resumo das tabelas (exibido ao aluno)</label>
                      <input
                        type="text"
                        value={q.schemaDescription ?? ''}
                        onChange={(e) => updateQuestion(qIdx, { schemaDescription: e.target.value })}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-zinc-500">Script SQL inicial do banco (CREATE + INSERT)</label>
                      <textarea
                        rows={3}
                        value={q.schemaSql ?? ''}
                        onChange={(e) => updateQuestion(qIdx, { schemaSql: e.target.value })}
                        className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-zinc-500">SQL inicial no editor do aluno</label>
                      <textarea
                        rows={2}
                        value={q.starterCode ?? ''}
                        onChange={(e) => updateQuestion(qIdx, { starterCode: e.target.value })}
                        className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-zinc-600 dark:text-zinc-300">
                          Casos de Teste SQL (expectedRows em JSON)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuestion(qIdx, {
                              testCases: [
                                ...(q.testCases ?? []),
                                {
                                  id: `sqltc-${Date.now()}`,
                                  description: 'Novo teste SQL',
                                  expectedRowsText: '[]',
                                  expectedColumnsText: '[]',
                                  validationQuery: '',
                                  hidden: false,
                                },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-zinc-200 px-2 py-1 text-[11px] hover:bg-zinc-100 dark:border-zinc-800"
                        >
                          <Plus className="h-3 w-3" />
                          Teste SQL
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
                            placeholder='expectedRows ex: [["Ana",8.5]]'
                            value={tc.expectedRowsText}
                            onChange={(e) => {
                              const next = q.testCases.map((item, ti) =>
                                ti === tIdx ? { ...item, expectedRowsText: e.target.value } : item
                              );
                              updateQuestion(qIdx, { testCases: next });
                            }}
                            className="rounded border border-zinc-200 px-2 py-1 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-950 sm:col-span-5"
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

                {q.type === 'web' && (
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-zinc-500">HTML inicial</label>
                        <textarea
                          rows={3}
                          value={q.starterFiles?.html ?? ''}
                          onChange={(e) =>
                            updateQuestion(qIdx, {
                              starterFiles: { ...(q.starterFiles ?? {}), html: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-zinc-200 bg-white p-2 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-zinc-500">CSS inicial</label>
                        <textarea
                          rows={3}
                          value={q.starterFiles?.css ?? ''}
                          onChange={(e) =>
                            updateQuestion(qIdx, {
                              starterFiles: { ...(q.starterFiles ?? {}), css: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-zinc-200 bg-white p-2 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-zinc-500">JS inicial</label>
                        <textarea
                          rows={3}
                          value={q.starterFiles?.js ?? ''}
                          onChange={(e) =>
                            updateQuestion(qIdx, {
                              starterFiles: { ...(q.starterFiles ?? {}), js: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-zinc-200 bg-white p-2 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {q.type === 'essay' && (
                  <p className="text-[11px] text-zinc-500">
                    Questão dissertativa: o aluno redigirá um texto livre no navegador e a resposta ficará salva no relatório para correção do professor.
                  </p>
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
