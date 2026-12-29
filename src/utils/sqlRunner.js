import initSqlJs from 'sql.js';

let sqlModulePromise = null;

function getWasmUrl() {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}sql-wasm.wasm`;
}

export async function initSqlEngine() {
  if (sqlModulePromise) return sqlModulePromise;

  sqlModulePromise = initSqlJs({
    locateFile: () => getWasmUrl(),
  }).catch((err) => {
    sqlModulePromise = null;
    throw err;
  });

  return sqlModulePromise;
}

/**
 * Executa uma consulta SQL em banco SQLite em memória inicializado com schemaSql.
 */
export async function runSqlQuery(schemaSql, studentSql) {
  const start = performance.now();
  let db = null;
  try {
    const SQL = await initSqlEngine();
    db = new SQL.Database();
    if (schemaSql && schemaSql.trim()) {
      db.run(schemaSql);
    }
    const query = (studentSql ?? '').trim();
    if (!query) {
      return {
        ok: false,
        resultSets: [],
        error: 'Digite uma instrução SQL antes de executar.',
        durationMs: Math.round(performance.now() - start),
      };
    }
    const resultSets = db.exec(query);
    return {
      ok: true,
      resultSets,
      error: null,
      durationMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    return {
      ok: false,
      resultSets: [],
      error: err instanceof Error ? err.message : 'Erro ao executar comando SQL.',
      durationMs: Math.round(performance.now() - start),
    };
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // Ignora
      }
    }
  }
}

function normalizeRows(values) {
  return JSON.stringify(values ?? []);
}

function normalizeCols(columns) {
  return JSON.stringify((columns ?? []).map((c) => String(c).toLowerCase()));
}

/**
 * Valida a consulta SQL do aluno contra os casos de teste definidos na questão.
 */
export async function runSqlTests(schemaSql, studentSql, testCases = []) {
  const start = performance.now();
  let SQL;
  try {
    SQL = await initSqlEngine();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Falha ao carregar motor SQLite.';
    return {
      compileOk: false,
      compileError: msg,
      results: [],
      passedCount: 0,
      totalCount: testCases.length,
      allPassed: false,
      durationMs: Math.round(performance.now() - start),
      testedAt: new Date().toISOString(),
    };
  }

  const results = [];
  const query = (studentSql ?? '').trim();

  if (!query) {
    const msg = 'Digite sua consulta SQL antes de rodar os testes.';
    return {
      compileOk: false,
      compileError: msg,
      results: testCases.map((tc) => ({
        id: tc.id,
        description: tc.hidden ? 'Caso de teste oculto' : tc.description ?? '',
        hidden: Boolean(tc.hidden),
        passed: false,
        error: tc.hidden ? 'Consulta vazia.' : msg,
      })),
      passedCount: 0,
      totalCount: testCases.length,
      allPassed: false,
      durationMs: Math.round(performance.now() - start),
      testedAt: new Date().toISOString(),
    };
  }

  for (const tc of testCases) {
    const isHidden = Boolean(tc.hidden);
    let db = null;
    try {
      db = new SQL.Database();
      if (schemaSql && schemaSql.trim()) {
        db.run(schemaSql);
      }

      let targetResultSets = [];
      if (tc.validationQuery && tc.validationQuery.trim()) {
        db.run(query);
        targetResultSets = db.exec(tc.validationQuery);
      } else {
        targetResultSets = db.exec(query);
      }

      const lastSet =
        targetResultSets.length > 0
          ? targetResultSets[targetResultSets.length - 1]
          : { columns: [], values: [] };

      const actualRows = lastSet.values ?? [];
      const actualCols = lastSet.columns ?? [];

      const rowsMatch = normalizeRows(actualRows) === normalizeRows(tc.expectedRows ?? []);
      const colsMatch =
        Array.isArray(tc.expectedColumns) && tc.expectedColumns.length > 0
          ? normalizeCols(actualCols) === normalizeCols(tc.expectedColumns)
          : true;

      const passed = rowsMatch && colsMatch;
      results.push({
        id: tc.id,
        description: isHidden ? 'Caso de teste oculto' : tc.description ?? '',
        hidden: isHidden,
        passed,
        expectedRows: isHidden ? null : tc.expectedRows ?? [],
        actualRows: isHidden ? null : actualRows,
        expectedColumns: isHidden ? null : tc.expectedColumns ?? null,
        actualColumns: isHidden ? null : actualCols,
        error: null,
      });
    } catch (err) {
      results.push({
        id: tc.id,
        description: isHidden ? 'Caso de teste oculto' : tc.description ?? '',
        hidden: isHidden,
        passed: false,
        expectedRows: isHidden ? null : tc.expectedRows ?? [],
        actualRows: null,
        error: isHidden
          ? 'Erro de sintaxe ou execução SQL durante o teste oculto.'
          : err instanceof Error
            ? err.message
            : 'Erro SQL.',
      });
    } finally {
      if (db) {
        try {
          db.close();
        } catch {
          // Ignora
        }
      }
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = results.length;

  return {
    compileOk: true,
    compileError: null,
    results,
    passedCount,
    totalCount,
    allPassed: totalCount > 0 && passedCount === totalCount,
    durationMs: Math.round(performance.now() - start),
    testedAt: new Date().toISOString(),
  };
}
