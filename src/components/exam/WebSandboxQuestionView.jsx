import { useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FlaskConical,
  Globe,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { CodeTextRenderer } from '../CodeTextRenderer';
import { QuestionMedia } from './QuestionMedia';
import { buildWebPreviewDoc, runWebTests } from '../../utils/webRunner';

export function WebSandboxQuestionView({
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
  const [activeFile, setActiveFile] = useState('html'); // 'html' | 'css' | 'js'
  const [outputTab, setOutputTab] = useState('preview'); // 'preview' | 'tests'
  const [previewNonce, setPreviewNonce] = useState(0);
  const [isTesting, setIsTesting] = useState(false);

  const files = useMemo(() => {
    const fallback = question.starterFiles ?? {
      html: question.starterHtml ?? '',
      css: question.starterCss ?? '',
      js: question.starterJs ?? '',
    };
    if (value && typeof value === 'object') {
      return {
        html: value.html ?? fallback.html ?? '',
        css: value.css ?? fallback.css ?? '',
        js: value.js ?? fallback.js ?? '',
      };
    }
    return fallback;
  }, [value, question]);

  const extensions = useMemo(() => {
    const langExt =
      activeFile === 'css' ? css() : activeFile === 'js' ? javascript() : html();
    const exts = [langExt, EditorView.lineWrapping];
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
  }, [activeFile, blockPaste, onPasteBlocked]);

  const previewDoc = useMemo(() => buildWebPreviewDoc(files), [files]);

  const handleFileChange = (nextContent) => {
    onChange({
      ...files,
      [activeFile]: nextContent,
    });
  };

  const handleReset = () => {
    onChange(
      question.starterFiles ?? {
        html: question.starterHtml ?? '',
        css: question.starterCss ?? '',
        js: question.starterJs ?? '',
      }
    );
    setPreviewNonce((n) => n + 1);
  };

  const handleRunTests = async () => {
    setIsTesting(true);
    setOutputTab('tests');
    try {
      const res = await runWebTests(files, question.testCases ?? []);
      onTestResult(res);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Esquerda: Enunciado + Diagrama */}
      <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70 lg:col-span-5">
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                <Globe className="h-3.5 w-3.5" />
                Sandbox Web · HTML/CSS/JS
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

      {/* Direita: Editor com abas HTML/CSS/JS + Preview em iframe sandbox */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/80">
            <div className="flex items-center gap-1">
              {[
                { id: 'html', label: 'index.html' },
                { id: 'css', label: 'style.css' },
                { id: 'js', label: 'script.js' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFile(tab.id)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-medium transition ${
                    activeFile === tab.id
                      ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-white'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              {blockPaste && (
                <span className="ml-1 inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  <Lock className="h-3 w-3" />
                  Cola bloq.
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Restaurar</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOutputTab('preview');
                  setPreviewNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-700 dark:bg-zinc-700 dark:hover:bg-zinc-600"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Executar Preview
              </button>

              {(question.testCases ?? []).length > 0 && (
                <button
                  type="button"
                  onClick={handleRunTests}
                  disabled={isTesting}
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
              value={files[activeFile] ?? ''}
              height="270px"
              theme={theme === 'dark' ? oneDark : 'light'}
              extensions={extensions}
              onChange={handleFileChange}
              basicSetup={{
                lineNumbers: true,
                highlightActiveLineGutter: true,
                autocompletion: true,
              }}
            />
          </div>
        </div>

        {/* Painel de Preview & Testes */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-1 border-b border-zinc-200 bg-zinc-50 px-4 py-2 dark:border-zinc-800 dark:bg-zinc-950/80">
            <button
              type="button"
              onClick={() => setOutputTab('preview')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                outputTab === 'preview'
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview ao Vivo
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
                Verificações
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

          {outputTab === 'preview' ? (
            <iframe
              key={previewNonce}
              title={`Preview Web ${question.id}`}
              sandbox="allow-scripts"
              srcDoc={previewDoc}
              className="h-64 w-full border-0 bg-white"
            />
          ) : (
            <div className="min-h-[200px] max-h-[260px] overflow-y-auto p-4">
              {!testResult ? (
                <p className="font-mono text-xs text-zinc-400">
                  Clique em &quot;Rodar Testes&quot; para verificar seu HTML, CSS e JavaScript.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/70">
                    <span className="font-semibold">
                      {testResult.passedCount} de {testResult.totalCount} verificações aprovadas
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {testResult.durationMs} ms
                    </span>
                  </div>
                  {testResult.compileError && (
                    <pre className="whitespace-pre-wrap rounded-xl bg-red-950/80 p-3 font-mono text-xs text-red-200">
                      {testResult.compileError}
                    </pre>
                  )}
                  {testResult.results.map((tc, idx) => (
                    <div
                      key={tc.id}
                      className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                        tc.passed
                          ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                          : 'border-red-200 bg-red-50/60 dark:border-red-900/50 dark:bg-red-950/20'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-medium">
                        {tc.passed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-500" />
                        )}
                        <span>
                          #{idx + 1} {tc.hidden ? '(Verificação oculta)' : tc.description}
                        </span>
                      </div>
                      {tc.hidden ? (
                        <EyeOff className="h-3.5 w-3.5 text-zinc-400" />
                      ) : (
                        <span className="text-[10px] font-bold uppercase">
                          {tc.passed ? 'Passou' : 'Falhou'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
