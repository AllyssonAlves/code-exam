import { ChevronLeft, ChevronRight, FileText, Lock } from 'lucide-react';
import { CodeTextRenderer } from '../CodeTextRenderer';
import { QuestionMedia } from './QuestionMedia';

export function EssayQuestionView({
  question,
  questionIndex,
  totalQuestions,
  value,
  blockPaste,
  onChange,
  onPasteBlocked,
  onPrev,
  onNext,
}) {
  const text = typeof value === 'string' ? value : '';
  const charCount = text.length;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 px-2.5 py-1 text-xs font-semibold text-purple-600 dark:text-purple-400">
            <FileText className="h-3.5 w-3.5" />
            Questão Dissertativa
          </span>
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Questão {questionIndex + 1} de {totalQuestions}
          </span>
        </div>
        <span className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          {question.points} pts (correção docente)
        </span>
      </div>

      <h2 className="mb-4 text-xl font-bold text-zinc-900 dark:text-white">
        {question.title}
      </h2>

      <CodeTextRenderer content={question.prompt} />

      <QuestionMedia imageUrl={question.imageUrl} imageCaption={question.imageCaption} />

      <div className="mt-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <label htmlFor={`essay-${question.id}`} className="font-medium text-zinc-700 dark:text-zinc-300">
            Sua resposta dissertativa
          </label>
          <div className="flex items-center gap-2">
            {blockPaste && (
              <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                <Lock className="h-3 w-3" />
                Cola bloqueada
              </span>
            )}
            <span className="font-mono text-[11px]">
              {wordCount} {wordCount === 1 ? 'palavra' : 'palavras'} · {charCount} caracteres
            </span>
          </div>
        </div>

        <textarea
          id={`essay-${question.id}`}
          rows={9}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => {
            if (blockPaste) {
              e.preventDefault();
              onPasteBlocked?.('Colagem desativada nesta avaliação.');
            }
          }}
          onDrop={(e) => {
            if (blockPaste) {
              e.preventDefault();
              onPasteBlocked?.('Arrastar texto está desativado nesta avaliação.');
            }
          }}
          placeholder="Redija sua resposta de forma clara e fundamentada..."
          className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-sm leading-relaxed text-zinc-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
        />
      </div>

      <div className="mt-8 flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <button
          type="button"
          disabled={questionIndex === 0}
          onClick={onPrev}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </button>
        <button
          type="button"
          disabled={questionIndex === totalQuestions - 1}
          onClick={onNext}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Próxima
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
