import { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Maximize,
  Plus,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { downloadJsonFile } from '../../utils/store';
import { ExamEditorModal } from './ExamEditorModal';

export function ExamsTab({
  years,
  exams,
  webhookUrl = '',
  adminToken = '',
  onUpdateCatalog,
}) {
  const [filterYear, setFilterYear] = useState('ALL');
  const [editingTarget, setEditingTarget] = useState(null); // null | { mode: 'create' | 'edit', exam? }
  const fileInputRef = useRef(null);

  const filteredExams = useMemo(() => {
    return exams.filter((e) => (filterYear === 'ALL' ? true : e.year === filterYear));
  }, [exams, filterYear]);

  const handleSaveExam = (savedExam) => {
    if (editingTarget?.mode === 'edit') {
      onUpdateCatalog({
        years,
        exams: exams.map((e) => (e.id === savedExam.id ? savedExam : e)),
      });
    } else {
      onUpdateCatalog({
        years,
        exams: [savedExam, ...exams],
      });
    }
    setEditingTarget(null);
  };

  const handleDuplicateExam = (exam) => {
    const copy = {
      ...exam,
      id: `${exam.id}-copia-${Date.now()}`,
      title: `${exam.title} (Cópia)`,
    };
    onUpdateCatalog({ years, exams: [copy, ...exams] });
  };

  const handleTogglePublished = (examId) => {
    onUpdateCatalog({
      years,
      exams: exams.map((e) =>
        e.id === examId ? { ...e, published: e.published === false } : e
      ),
    });
  };

  const handleTogglePaste = (examId) => {
    onUpdateCatalog({
      years,
      exams: exams.map((e) =>
        e.id === examId ? { ...e, blockPaste: !e.blockPaste } : e
      ),
    });
  };

  const handleToggleCorrection = (examId) => {
    onUpdateCatalog({
      years,
      exams: exams.map((e) =>
        e.id === examId
          ? { ...e, showCorrectionOnResult: e.showCorrectionOnResult === false }
          : e
      ),
    });
  };

  const handleToggleFullscreen = (examId) => {
    onUpdateCatalog({
      years,
      exams: exams.map((e) =>
        e.id === examId ? { ...e, requireFullscreen: !e.requireFullscreen } : e
      ),
    });
  };

  const handleDeleteExam = (exam) => {
    if (!window.confirm(`Excluir a avaliação "${exam.title}"?`)) return;
    onUpdateCatalog({
      years,
      exams: exams.filter((e) => e.id !== exam.id),
    });
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''));
        if (!Array.isArray(parsed.exams)) {
          alert('Arquivo inválido: esperado { "years": [...], "exams": [...] }.');
          return;
        }
        onUpdateCatalog({
          years: Array.isArray(parsed.years) ? parsed.years : years,
          exams: parsed.exams,
        });
      } catch {
        alert('Erro ao ler arquivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="ALL">Todas as séries</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.label}
              </option>
            ))}
          </select>
          <span className="text-xs text-zinc-500">
            {filteredExams.length} {filteredExams.length === 1 ? 'avaliação' : 'avaliações'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar JSON
          </button>
          <button
            type="button"
            onClick={() => downloadJsonFile('exams.json', { years, exams })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar exams.json
          </button>
          <button
            type="button"
            onClick={() => setEditingTarget({ mode: 'create' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Nova Prova
          </button>
        </div>
      </div>

      <div className="grid gap-3">
        {filteredExams.map((exam) => {
          const isPublished = exam.published !== false;
          const totalPts = exam.questions.reduce((acc, q) => acc + Number(q.points ?? 1), 0);

          return (
            <div
              key={exam.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-2xs transition hover:border-zinc-300 dark:border-zinc-800/90 dark:bg-zinc-900/60 dark:hover:border-zinc-700 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-md bg-blue-500/10 px-2 py-0.5 font-semibold text-blue-600 dark:text-blue-400">
                    {exam.year}
                  </span>
                  <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {exam.subject}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-semibold ${
                      isPublished
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                        : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {isPublished ? 'Publicada' : 'Oculta'}
                  </span>
                  {(exam.shuffleQuestions || exam.shuffleOptions) && (
                    <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-medium text-indigo-600 dark:text-indigo-400">
                      Embaralhada
                    </span>
                  )}
                  {exam.showCorrectionOnResult === false && (
                    <span className="rounded-md bg-amber-500/10 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                      Gabarito oculto
                    </span>
                  )}
                  {exam.requireFullscreen && (
                    <span className="rounded-md bg-blue-500/10 px-2 py-0.5 font-medium text-blue-600 dark:text-blue-400">
                      Tela cheia
                    </span>
                  )}
                  {exam.planMestraCode && (
                    <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                      Plan Mestra: {exam.planMestraCode}
                    </span>
                  )}
                  {exam.examPeriod && (
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {exam.examPeriod}
                    </span>
                  )}
                  {exam.examCategory && (
                    <span className="rounded-md bg-violet-500/10 px-2 py-0.5 font-semibold text-violet-700 dark:text-violet-300">
                      {exam.examCategory}
                      {exam.sumWithQualitative ? ` (soma até ${exam.qualitativeMaxPoints ?? 4} pts)` : ''}
                    </span>
                  )}
                </div>

                <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {exam.title}
                </h3>

                <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Turmas: {(exam.allowedClasses ?? []).join(', ') || 'Todas'}</span>
                  <span>·</span>
                  <span>{exam.durationMinutes} min</span>
                  <span>·</span>
                  <span>
                    {exam.questions.length} questões ({totalPts} pts)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleTogglePublished(exam.id)}
                  title={isPublished ? 'Ocultar dos alunos' : 'Publicar para alunos'}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {isPublished ? (
                    <>
                      <Eye className="h-3.5 w-3.5 text-emerald-500" />
                      Visível
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-zinc-400" />
                      Oculta
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleTogglePaste(exam.id)}
                  title="Alternar bloqueio de cola"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {exam.blockPaste ? (
                    <>
                      <Lock className="h-3.5 w-3.5 text-amber-500" />
                      Cola bloq.
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5 text-zinc-400" />
                      Cola livre
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleCorrection(exam.id)}
                  title="Ocultar ou mostrar gabarito ao finalizar"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {exam.showCorrectionOnResult === false ? 'Gabarito oculto' : 'Gabarito visível'}
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleFullscreen(exam.id)}
                  title="Alternar exigência de Tela Cheia"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Maximize
                    className={`h-3.5 w-3.5 ${
                      exam.requireFullscreen ? 'text-blue-500' : 'text-zinc-400'
                    }`}
                  />
                  {exam.requireFullscreen ? 'Tela cheia' : 'Janela normal'}
                </button>

                <button
                  type="button"
                  onClick={() => setEditingTarget({ mode: 'edit', exam })}
                  title="Editar prova e questões"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar
                </button>

                <button
                  type="button"
                  onClick={() => handleDuplicateExam(exam)}
                  title="Duplicar prova"
                  className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteExam(exam)}
                  title="Excluir prova"
                  className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-red-50 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {editingTarget && (
        <ExamEditorModal
          years={years}
          initialExam={editingTarget.exam ?? null}
          webhookUrl={webhookUrl}
          adminToken={adminToken}
          onSave={handleSaveExam}
          onClose={() => setEditingTarget(null)}
        />
      )}
    </div>
  );
}
