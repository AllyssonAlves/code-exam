/* eslint-disable no-restricted-globals */
let pyodideInstance = null;
let loadPromise = null;

async function ensurePyodide(indexUrl) {
  if (pyodideInstance) return pyodideInstance;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const base = indexUrl || 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';
    importScripts(`${base}pyodide.js`);
    const instance = await self.loadPyodide({ indexURL: base });
    pyodideInstance = instance;
    return instance;
  })();

  try {
    return await loadPromise;
  } catch (err) {
    loadPromise = null;
    throw err;
  }
}

const RUN_CODE_HELPER = `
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

const RUN_TESTS_HELPER = `
import io
import contextlib
import traceback
import json

def _codeexam_values_equal(actual, expected):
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

self.onmessage = async (event) => {
  const { id, type, indexUrl, code, functionName, testCases } = event.data || {};

  try {
    if (type === 'init') {
      await ensurePyodide(indexUrl);
      self.postMessage({ id, type: 'init_done', ok: true });
      return;
    }

    if (type === 'runCode') {
      const pyodide = await ensurePyodide(indexUrl);
      const start = performance.now();
      await pyodide.runPythonAsync(RUN_CODE_HELPER);
      pyodide.globals.set('_ce_source', code ?? '');
      try {
        const raw = await pyodide.runPythonAsync('_codeexam_run_user_code(_ce_source)');
        const parsed = JSON.parse(raw);
        self.postMessage({
          id,
          type: 'result',
          ok: true,
          payload: {
            ...parsed,
            durationMs: Math.round(performance.now() - start),
          },
        });
      } finally {
        pyodide.globals.delete('_ce_source');
      }
      return;
    }

    if (type === 'runTests') {
      const pyodide = await ensurePyodide(indexUrl);
      const start = performance.now();
      await pyodide.runPythonAsync(RUN_TESTS_HELPER);
      pyodide.globals.set('_ce_test_source', code ?? '');
      pyodide.globals.set('_ce_test_func', functionName);
      pyodide.globals.set('_ce_test_cases', JSON.stringify(testCases ?? []));
      try {
        const raw = await pyodide.runPythonAsync(
          '_codeexam_run_tests(_ce_test_source, _ce_test_func, _ce_test_cases)'
        );
        const parsed = JSON.parse(raw);
        const passedCount = parsed.results.filter((r) => r.passed).length;
        const totalCount = parsed.results.length;
        self.postMessage({
          id,
          type: 'result',
          ok: true,
          payload: {
            ...parsed,
            passedCount,
            totalCount,
            allPassed: totalCount > 0 && passedCount === totalCount,
            durationMs: Math.round(performance.now() - start),
            testedAt: new Date().toISOString(),
          },
        });
      } finally {
        pyodide.globals.delete('_ce_test_source');
        pyodide.globals.delete('_ce_test_func');
        pyodide.globals.delete('_ce_test_cases');
      }
    }
  } catch (err) {
    self.postMessage({
      id,
      type: 'error',
      ok: false,
      error: err instanceof Error ? err.message : 'Erro desconhecido no worker Python.',
    });
  }
};
