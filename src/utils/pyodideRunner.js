import { APP_CONFIG } from '../config';

const EXECUTION_TIMEOUT_MS = 3500;

let worker = null;
let readyPromise = null;
let currentStatus = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
let lastLoadError = null;
let requestSeq = 1;
const pendingRequests = new Map();
const listeners = new Set();

function notifyListeners() {
  for (const listener of listeners) {
    listener({ status: currentStatus, error: lastLoadError });
  }
}

function setStatus(status, error = null) {
  currentStatus = status;
  lastLoadError = error;
  notifyListeners();
}

export function getPyodideStatus() {
  return { status: currentStatus, error: lastLoadError };
}

export function subscribePyodideStatus(listener) {
  listeners.add(listener);
  listener({ status: currentStatus, error: lastLoadError });
  return () => listeners.delete(listener);
}

function getWorkerUrl() {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}pyodide-worker.js`;
}

function resetWorker(reasonError = null) {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  readyPromise = null;
  for (const [, pending] of pendingRequests) {
    if (pending.timer) clearTimeout(pending.timer);
    pending.reject(
      new Error(reasonError || 'O ambiente Python foi reiniciado.')
    );
  }
  pendingRequests.clear();
}

function ensureWorkerInstance() {
  if (worker) return worker;

  const instance = new Worker(getWorkerUrl());
  instance.onmessage = (event) => {
    const { id, type, ok, payload, error } = event.data || {};
    const pending = pendingRequests.get(id);
    if (!pending) return;

    if (pending.timer) clearTimeout(pending.timer);
    pendingRequests.delete(id);

    if (ok || type === 'init_done') {
      pending.resolve(payload);
    } else {
      pending.reject(new Error(error || 'Erro ao executar código no worker Python.'));
    }
  };

  instance.onerror = (err) => {
    const message = err?.message || 'Falha interna no Web Worker do Python.';
    resetWorker(message);
    setStatus('error', message);
  };

  worker = instance;
  return instance;
}

/**
 * Inicializa o Pyodide em Web Worker separado (sem travar a interface).
 */
export async function initPyodide() {
  if (worker && currentStatus === 'ready') {
    return worker;
  }

  if (readyPromise) {
    return readyPromise;
  }

  setStatus('loading', null);

  readyPromise = new Promise((resolve, reject) => {
    const activeWorker = ensureWorkerInstance();
    const id = requestSeq++;

    pendingRequests.set(id, {
      timer: null,
      resolve: () => {
        setStatus('ready', null);
        resolve(activeWorker);
      },
      reject: (err) => {
        readyPromise = null;
        const msg = err instanceof Error ? err.message : 'Falha ao carregar Python.';
        setStatus('error', msg);
        reject(err);
      },
    });

    activeWorker.postMessage({
      id,
      type: 'init',
      indexUrl: APP_CONFIG.pyodideIndexUrl,
    });
  });

  return readyPromise;
}

function executeInWorkerWithTimeout(messagePayload, timeoutMs = EXECUTION_TIMEOUT_MS) {
  return new Promise(async (resolve, reject) => {
    try {
      const activeWorker = await initPyodide();
      const id = requestSeq++;

      const timer = setTimeout(() => {
        pendingRequests.delete(id);
        const timeoutMsg = `Tempo limite de execução excedido (${(timeoutMs / 1000).toFixed(1)}s). Verifique se há algum loop infinito no código.`;
        resetWorker(timeoutMsg);
        // Prepara novo worker limpo em segundo plano para a próxima tentativa
        setStatus('idle', null);
        initPyodide().catch(() => {});
        reject(new Error(timeoutMsg));
      }, timeoutMs);

      pendingRequests.set(id, {
        timer,
        resolve,
        reject,
      });

      activeWorker.postMessage({
        id,
        indexUrl: APP_CONFIG.pyodideIndexUrl,
        ...messagePayload,
      });
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Executa código Python arbitrário em Web Worker com captura de stdout/stderr e proteção contra loop infinito.
 */
export async function runPythonCode(code) {
  try {
    return await executeInWorkerWithTimeout({
      type: 'runCode',
      code: code ?? '',
    });
  } catch (err) {
    return {
      ok: false,
      stdout: '',
      stderr: '',
      error: err instanceof Error ? err.message : 'Erro ao executar código Python.',
      durationMs: EXECUTION_TIMEOUT_MS,
      timedOut: true,
    };
  }
}

/**
 * Executa casos de teste automatizados em Web Worker com proteção contra loop infinito.
 */
export async function runPythonTests(code, functionName, testCases) {
  try {
    return await executeInWorkerWithTimeout({
      type: 'runTests',
      code: code ?? '',
      functionName,
      testCases: testCases ?? [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao executar os testes.';
    const safeTests = testCases ?? [];
    return {
      compileOk: false,
      compileError: message,
      results: safeTests.map((tc) => ({
        id: tc.id,
        description: tc.hidden ? 'Caso de teste oculto' : tc.description ?? '',
        hidden: Boolean(tc.hidden),
        passed: false,
        args: tc.hidden ? null : tc.args ?? [],
        expected: tc.hidden ? null : tc.expected,
        actual: null,
        error: tc.hidden ? 'Tempo limite excedido ou erro de execução.' : message,
      })),
      passedCount: 0,
      totalCount: safeTests.length,
      allPassed: false,
      durationMs: EXECUTION_TIMEOUT_MS,
      testedAt: new Date().toISOString(),
    };
  }
}
