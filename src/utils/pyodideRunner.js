import { APP_CONFIG } from '../config';

let pyodideInstance = null;
let pyodideLoadPromise = null;
let currentStatus = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
let lastLoadError = null;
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

function ensurePyodideScriptLoaded() {
  if (typeof window.loadPyodide === 'function') {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector('script[src*="pyodide.js"]');
    if (existingScript) {
      if (typeof window.loadPyodide === 'function') {
        resolve();
        return;
      }
      const onLoad = () => {
        if (typeof window.loadPyodide === 'function') {
          resolve();
        } else {
          reject(new Error('Script do Pyodide carregado, mas loadPyodide não está disponível.'));
        }
      };
      const onError = () => reject(new Error('Falha ao baixar o script do Pyodide via CDN.'));
      existingScript.addEventListener('load', onLoad, { once: true });
      existingScript.addEventListener('error', onError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = `${APP_CONFIG.pyodideIndexUrl}pyodide.js`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Não foi possível carregar o Pyodide da CDN. Verifique sua conexão.'));
    document.head.appendChild(script);
  });
}

export async function initPyodide() {
  if (pyodideInstance) {
    if (currentStatus !== 'ready') setStatus('ready', null);
    return pyodideInstance;
  }

  if (pyodideLoadPromise) {
    return pyodideLoadPromise;
  }

  setStatus('loading', null);

  pyodideLoadPromise = (async () => {
    try {
      await ensurePyodideScriptLoaded();
      const instance = await window.loadPyodide({
        indexURL: APP_CONFIG.pyodideIndexUrl,
      });
      pyodideInstance = instance;
      setStatus('ready', null);
      return instance;
    } catch (err) {
      pyodideLoadPromise = null;
      const message = err instanceof Error ? err.message : 'Erro desconhecido ao inicializar Python.';
      setStatus('error', message);
      throw err;
    }
  })();

  return pyodideLoadPromise;
}

/**
 * Executa código Python arbitrário com captura limpa de stdout/stderr e tratamento de exceções.
 */
export async function runPythonCode(code) {
  const start = performance.now();
  const pyodide = await initPyodide();

  const runnerScript = `
import io
import contextlib
import traceback
import json

def _codeexam_run_user_code(source_code):
    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    namespace = {"__name__": "__main__"}
    error_text = None
    try:
        compiled = compile(source_code, "<codigo_aluno>", "exec")
        with contextlib.redirect_stdout(stdout_buf), contextlib.redirect_stderr(stderr_buf):
            exec(compiled, namespace)
    except BaseException:
        error_text = traceback.format_exc()
    return json.dumps({
        "ok": error_text is None,
        "stdout": stdout_buf.getvalue(),
        "stderr": stderr_buf.getvalue(),
        "error": error_text,
    })
`;

  await pyodide.runPythonAsync(runnerScript);
  pyodide.globals.set('_ce_source', code ?? '');
  try {
    const rawResult = await pyodide.runPythonAsync('_codeexam_run_user_code(_ce_source)');
    const parsed = JSON.parse(rawResult);
    return {
      ...parsed,
      durationMs: Math.round(performance.now() - start),
    };
  } finally {
    pyodide.globals.delete('_ce_source');
  }
}

/**
 * Executa casos de teste automatizados contra a função definida pelo aluno.
 * Para testes ocultos (hidden: true), oculta entrada, saída esperada e saída obtida.
 */
export async function runPythonTests(code, functionName, testCases) {
  const start = performance.now();
  const pyodide = await initPyodide();

  const testRunnerScript = `
import io
import contextlib
import traceback
import json

def _codeexam_values_equal(actual, expected):
    # Em Python, bool é subclasse de int (True == 1 e False == 0).
    # Garantimos distinção explícita quando esperado ou obtido for booleano.
    if isinstance(expected, bool) or isinstance(actual, bool):
        return type(actual) is type(expected) and actual == expected
    return actual == expected

def _codeexam_run_tests(source_code, func_name, tests_json):
    tests = json.loads(tests_json)
    results = []

    compile_stdout = io.StringIO()
    compile_stderr = io.StringIO()
    base_namespace = {"__name__": "__codeexam_test__"}

    try:
        compiled = compile(source_code, "<codigo_aluno>", "exec")
        with contextlib.redirect_stdout(compile_stdout), contextlib.redirect_stderr(compile_stderr):
            exec(compiled, base_namespace)
    except BaseException:
        err = traceback.format_exc()
        for tc in tests:
            is_hidden = bool(tc.get("hidden", False))
            results.append({
                "id": tc["id"],
                "description": "Caso de teste oculto" if is_hidden else tc.get("description", ""),
                "hidden": is_hidden,
                "passed": False,
                "args": None if is_hidden else tc.get("args", []),
                "expected": None if is_hidden else tc.get("expected"),
                "actual": None,
                "error": "Erro de compilação ou inicialização do código." if is_hidden else err,
            })
        return json.dumps({
            "compileOk": False,
            "compileError": err,
            "results": results,
        })

    func = base_namespace.get(func_name)
    if func is None or not callable(func):
        missing_msg = f"Função '{func_name}' não foi encontrada ou não é chamável."
        for tc in tests:
            is_hidden = bool(tc.get("hidden", False))
            results.append({
                "id": tc["id"],
                "description": "Caso de teste oculto" if is_hidden else tc.get("description", ""),
                "hidden": is_hidden,
                "passed": False,
                "args": None if is_hidden else tc.get("args", []),
                "expected": None if is_hidden else tc.get("expected"),
                "actual": None,
                "error": "Função requerida ausente." if is_hidden else missing_msg,
            })
        return json.dumps({
            "compileOk": False,
            "compileError": missing_msg,
            "results": results,
        })

    for tc in tests:
        is_hidden = bool(tc.get("hidden", False))
        args = tc.get("args", [])
        expected = tc.get("expected")
        call_stdout = io.StringIO()
        call_stderr = io.StringIO()
        try:
            # Cópia profunda via json para evitar mutação acidental entre testes
            safe_args = json.loads(json.dumps(args))
            with contextlib.redirect_stdout(call_stdout), contextlib.redirect_stderr(call_stderr):
                actual = func(*safe_args)
            passed = _codeexam_values_equal(actual, expected)
            results.append({
                "id": tc["id"],
                "description": "Caso de teste oculto" if is_hidden else tc.get("description", ""),
                "hidden": is_hidden,
                "passed": bool(passed),
                "args": None if is_hidden else args,
                "expected": None if is_hidden else expected,
                "actual": None if is_hidden else repr(actual),
                "error": None,
            })
        except BaseException:
            err = traceback.format_exc()
            results.append({
                "id": tc["id"],
                "description": "Caso de teste oculto" if is_hidden else tc.get("description", ""),
                "hidden": is_hidden,
                "passed": False,
                "args": None if is_hidden else args,
                "expected": None if is_hidden else expected,
                "actual": None,
                "error": "Exceção durante a execução do teste oculto." if is_hidden else err,
            })

    return json.dumps({
        "compileOk": True,
        "compileError": None,
        "results": results,
    })
`;

  await pyodide.runPythonAsync(testRunnerScript);
  pyodide.globals.set('_ce_test_source', code ?? '');
  pyodide.globals.set('_ce_test_func', functionName);
  pyodide.globals.set('_ce_test_cases', JSON.stringify(testCases));

  try {
    const raw = await pyodide.runPythonAsync(
      '_codeexam_run_tests(_ce_test_source, _ce_test_func, _ce_test_cases)'
    );
    const parsed = JSON.parse(raw);
    const passedCount = parsed.results.filter((r) => r.passed).length;
    const totalCount = parsed.results.length;

    return {
      ...parsed,
      passedCount,
      totalCount,
      allPassed: totalCount > 0 && passedCount === totalCount,
      durationMs: Math.round(performance.now() - start),
      testedAt: new Date().toISOString(),
    };
  } finally {
    pyodide.globals.delete('_ce_test_source');
    pyodide.globals.delete('_ce_test_func');
    pyodide.globals.delete('_ce_test_cases');
  }
}
