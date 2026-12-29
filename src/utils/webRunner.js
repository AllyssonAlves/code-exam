/**
 * Monta o documento HTML completo para renderização segura no iframe sandbox.
 */
export function buildWebPreviewDoc({ html = '', css = '', js = '' }) {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; padding: 16px; margin: 0; color: #18181b; background: #ffffff; }
      ${css}
    </style>
  </head>
  <body>
    ${html}
    <script>
      try {
        ${js}
      } catch (err) {
        const pre = document.createElement('pre');
        pre.style.cssText = 'margin-top:12px;padding:10px;border-radius:8px;background:#fef2f2;color:#b91c1c;font-size:12px;white-space:pre-wrap;';
        pre.textContent = 'Erro JS: ' + (err && err.message ? err.message : String(err));
        document.body.appendChild(pre);
      }
    </script>
  </body>
</html>`;
}

/**
 * Executa asserções automatizadas de HTML/CSS/JS em um iframe sandboxed isolado.
 */
export function runWebTests(codeObj, testCases = []) {
  const start = performance.now();
  const { html = '', css = '', js = '' } = codeObj || {};

  if (!testCases || testCases.length === 0) {
    return Promise.resolve({
      compileOk: true,
      compileError: null,
      results: [],
      passedCount: 0,
      totalCount: 0,
      allPassed: true,
      durationMs: Math.round(performance.now() - start),
      testedAt: new Date().toISOString(),
    });
  }

  return new Promise((resolve) => {
    const runId = `ce-web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:800px;height:600px;opacity:0;pointer-events:none;';

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        compileOk: false,
        compileError: 'Tempo limite excedido ao validar o código HTML/CSS/JS.',
        results: testCases.map((tc) => ({
          id: tc.id,
          description: tc.hidden ? 'Caso de teste oculto' : tc.description ?? '',
          hidden: Boolean(tc.hidden),
          passed: false,
          error: 'Timeout na execução do sandbox.',
        })),
        passedCount: 0,
        totalCount: testCases.length,
        allPassed: false,
        durationMs: Math.round(performance.now() - start),
        testedAt: new Date().toISOString(),
      });
    }, 3000);

    const onMessage = (event) => {
      const data = event.data;
      if (!data || data.runId !== runId || settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();

      const results = data.results ?? [];
      const passedCount = results.filter((r) => r.passed).length;
      const totalCount = results.length;

      resolve({
        compileOk: !data.runtimeError,
        compileError: data.runtimeError || null,
        results,
        passedCount,
        totalCount,
        allPassed: totalCount > 0 && passedCount === totalCount,
        durationMs: Math.round(performance.now() - start),
        testedAt: new Date().toISOString(),
      });
    };

    window.addEventListener('message', onMessage);

    const serializedTests = JSON.stringify(testCases);
    const serializedCss = JSON.stringify(css);
    const testDoc = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <style>${css}</style>
  </head>
  <body>
    ${html}
    <script>
      (function () {
        let runtimeError = null;
        try {
          ${js}
        } catch (err) {
          runtimeError = err && err.message ? err.message : String(err);
        }

        const tests = ${serializedTests};
        const rawCss = ${serializedCss};
        const results = tests.map((tc) => {
          const isHidden = Boolean(tc.hidden);
          const desc = isHidden ? 'Caso de teste oculto' : (tc.description || '');
          try {
            let passed = false;
            if (tc.type === 'exists') {
              passed = Boolean(document.querySelector(tc.selector));
            } else if (tc.type === 'count') {
              passed = document.querySelectorAll(tc.selector).length === Number(tc.expected);
            } else if (tc.type === 'text_includes') {
              const el = document.querySelector(tc.selector);
              passed = Boolean(el) && String(el.textContent || '').toLowerCase().includes(String(tc.expected || '').toLowerCase());
            } else if (tc.type === 'css_includes') {
              const normalizedCss = rawCss.replace(/\\s+/g, '').toLowerCase();
              const target = String(tc.expected || '').replace(/\\s+/g, '').toLowerCase();
              passed = normalizedCss.includes(target);
            } else if (tc.type === 'style_equals') {
              const el = document.querySelector(tc.selector);
              if (el && tc.attr) {
                const val = getComputedStyle(el)[tc.attr] || '';
                passed = String(val).toLowerCase().includes(String(tc.expected || '').toLowerCase());
              }
            } else if (tc.type === 'js_eval') {
              passed = Boolean(eval(tc.expected));
            }
            return {
              id: tc.id,
              description: desc,
              hidden: isHidden,
              passed,
              error: null,
            };
          } catch (e) {
            return {
              id: tc.id,
              description: desc,
              hidden: isHidden,
              passed: false,
              error: isHidden ? 'Erro durante verificação oculta.' : (e && e.message ? e.message : String(e)),
            };
          }
        });

        parent.postMessage({ runId: ${JSON.stringify(runId)}, runtimeError, results }, '*');
      })();
    </script>
  </body>
</html>`;

    iframe.srcdoc = testDoc;
    document.body.appendChild(iframe);
  });
}
