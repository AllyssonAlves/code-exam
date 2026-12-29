import { useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { sql } from '@codemirror/lang-sql';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  EyeOff,
  FlaskConical,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Table2,
  XCircle,
} from 'lucide-react';
import { CodeTextRenderer } from '../CodeTextRenderer';
import { QuestionMedia } from './QuestionMedia';
import { runSqlQuery, runSqlTests } from '../../utils/sqlRunner';

function SqlTable({ resultSet }) {
  if (!resultSet) return null;
  const { columns = [], values = [] } = resultSet;

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-left font-mono text-[11px]">
        <thead className="border-b border-zinc-200 bg-zinc-100/80 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          <tr>
            {columns.map((col, idx) => (
              <th key={`${col}-${idx}`} className="px-3 py-2 font-semibold">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200/70 bg-white dark:divide-zinc-800/70 dark:bg-zinc-900">
          {values.length === 0 ? (
            <tr>
              <td colSpan={Math.max(1, columns.length)} className="px-3 py-3 text-zinc-400">
                (0 linhas retornadas)
              </td>
            </tr>
          ) : (
            values.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-1.5 text-zinc-800 dark:text-zinc-200">
                    {cell === null ? <span className="italic text-zinc-400">NULL</span> : String(cell)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function SqlQuestionView({
  question,
  questionIndex,
  totalQuestions,
  value,
  testResult,
  blockPaste,
  theme,
  onChange,
  onTestResult,
  onPasteBlocked,
  onPrev,
  onNext,
}) {
  const [queryOutput, setQueryOutput] = useState(null);
  const [outputTab, setOutputTab] = useState('table'); // 'table' | 'tests'
  const [isRunning, setIsRunning] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  const extensions = useMemo(() => {
    const exts = [sql(), EditorView.lineWrapping];
    if (blockPaste) {
      exts.push(
        EditorView.domEventHandlers({
          paste(event) {
            event.preventDefault();
            onPasteBlocked?.('Colagem desativada nesta prova (blockPaste ativo).');
            return true;
          },
          drop(event) {
            event.preventDefault();
            onPasteBlocked?.('Arrastar/soltar texto no editor está desativado nesta prova.');
            return true;
          },
        })
      );
    }
    return exts;
  }, [blockPaste, onPasteBlocked]);

  const handleRunSql = async () => {
    setIsRunning(true);
    setOutputTab('table');
    try {
      const res = await runSqlQuery(question.schemaSql ?? '', value);
      setQueryOutput(res);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunTests = async () => {
    setIsTesting(true);
    setOutputTab('tests');
    try {
      const res = await runSqlTests(
        question.schemaSql ?? '',
        value,
        question.testCases ?? []
      );
      onTestResult(res);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Esquerda: Enunciado + Diagrama + Schema */}
      <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70 lg:col-span-5">
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Database className="h-3.5 w-3.5" />
                Banco de Dados · SQL
              </span>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Q{questionIndex + 1}/{totalQuestions}
              </span>
            </div>
            <span className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {question.points} pts
            </span>
          </div>

          <h2 className="mb-3 text-lg font-bold text-zinc-900 dark:text-white">
            {question.title}
          </h2>

          <CodeTextRenderer content={question.prompt} />

          <QuestionMedia imageUrl={question.imageUrl} imageCaption={question.imageCaption} />

          {question.schemaDescription && (
            <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/70">
              <div className="mb-1.5 font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Estrutura das Tabelas
              </div>
              <pre className="whitespace-pre-wrap font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                {question.schemaDescription}
              </pre>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <button
            type="button"
            disabled={questionIndex === 0}
            onClick={onPrev}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </button>
          <button
            type="button"
            disabled={questionIndex === totalQuestions - 1}
            onClick={onNext}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Próxima
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Direita: Editor SQL + Resultado em Tabela / Testes */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/80">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span className="font-mono text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                consulta.sql (SQLite)
              </span>
              {blockPaste && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  <Lock className="h-3 w-3" />
                  Cola bloqueada
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onChange(question.starterCode ?? '')}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Restaurar</span>
              </button>

              <button
                type="button"
                onClick={handleRunSql}
                disabled={isRunning || isTesting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-700 dark:hover:bg-zinc-600"
              >
                {isRunning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current" />
                )}
                Executar SQL
              </button>

              {(question.testCases ?? []).length > 0 && (
                <button
                  type="button"
                  onClick={handleRunTests}
                  disabled={isRunning || isTesting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
                >
                  {isTesting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FlaskConical className="h-3.5 w-3.5" />
                  )}
                  Rodar Testes
                </button>
              )}
            </div>
          </div>

          <div className="text-sm">
            <CodeMirror
              value={value}
              height="290px"
              theme={theme === 'dark' ? oneDark : 'light'}
              extensions={extensions}
              onChange={(val) => onChange(val)}
              basicSetup={{
                lineNumbers: true,
                highlightActiveLineGutter: true,
                autocompletion: true,
              }}
            />
          </div>
        </div>

        {/* Painel de Saída SQL */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-1 border-b border-zinc-200 bg-zinc-50 px-4 py-2 dark:border-zinc-800 dark:bg-zinc-950/80">
            <button
              type="button"
              onClick={() => setOutputTab('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                outputTab === 'table'
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Resultado SQL
            </button>
            {(question.testCases ?? []).length > 0 && (
              <button
                type="button"
                onClick={() => setOutputTab('tests')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  outputTab === 'tests'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Casos de Teste
                {testResult && (
                  <span
                    className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      testResult.allPassed
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {testResult.passedCount}/{testResult.totalCount}
                  </span>
                )}
              </button>
            )}
          </div>

          <div className="min-h-[180px] max-h-[280px] overflow-y-auto p-4">
            {outputTab === 'table' ? (
              !queryOutput ? (
                <p className="font-mono text-xs text-zinc-400">
                  Clique em &quot;Executar SQL&quot; para consultar o banco SQLite em memória.
                </p>
              ) : !queryOutput.ok ? (
                <pre className="whitespace-pre-wrap rounded-xl border border-red-500/30 bg-red-950/80 p-3 font-mono text-xs text-red-200">
                  {queryOutput.error}
                </pre>
              ) : queryOutput.resultSets.length === 0 ? (
                <p className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  Comando executado com sucesso ({queryOutput.durationMs} ms). Nenhuma tabela retornada.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="text-[11px] font-mono text-zinc-500">
                    Executado em {queryOutput.durationMs} ms
                  </div>
                  {queryOutput.resultSets.map((rs, i) => (
                    <SqlTable key={i} resultSet={rs} />
                  ))}
                </div>
              )
            ) : !testResult ? (
              <p className="font-mono text-xs text-zinc-400">
                Clique em &quot;Rodar Testes&quot; para validar sua consulta SQL.
              </p>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/70">
                  <span className="font-semibold">
                    {testResult.passedCount} de {testResult.totalCount} testes aprovados
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {testResult.durationMs} ms
                  </span>
                </div>
                {testResult.results.map((tc, idx) => (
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
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-500" />
                        )}
                        <span>
                          Teste #{idx + 1} {tc.hidden ? '(Oculto)' : `— ${tc.description}`}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold uppercase">
                        {tc.passed ? 'Passou' : 'Falhou'}
                      </span>
                    </div>
                    {tc.hidden ? (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-zinc-500">
                        <EyeOff className="h-3 w-3" />
                        <span>Dados deste caso de teste são ocultos.</span>
                      </p>
                    ) : tc.error ? (
                      <pre className="mt-2 whitespace-pre-wrap rounded bg-red-950/70 p-2 font-mono text-[11px] text-red-200">
                        {tc.error}
                      </pre>
                    ) : (
                      !tc.passed && (
                        <div className="mt-2 space-y-1 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
                          <div>Esperado: {JSON.stringify(tc.expectedRows)}</div>
                          <div>Obtido: {JSON.stringify(tc.actualRows)}</div>
                        </div>
                      )
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
