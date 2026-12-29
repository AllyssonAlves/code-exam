import { useState } from 'react';
import {
  Check,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { MASTER_SPREADSHEET_URL } from '../../config';
import { hashPassword, verifyPassword } from '../../utils/crypto';
import { pingWebhook } from '../../utils/sheetsSync';

export function SettingsTab({
  years,
  exams,
  settings,
  onUpdateCatalog,
  onUpdateSettings,
  onResetCatalog,
  onResetStudents,
}) {
  const [allowedDomain, setAllowedDomain] = useState(settings.allowedEmailDomain ?? '');
  const [webhookUrl, setWebhookUrl] = useState(settings.webhookUrl ?? '');
  const [adminToken, setAdminToken] = useState(settings.adminToken ?? '');
  const [savedBanner, setSavedBanner] = useState('');
  const [pingResult, setPingResult] = useState({ status: 'idle', text: '' });

  // Alterar e-mail / senha do professor
  const [teacherEmailInput, setTeacherEmailInput] = useState(
    settings.teacherEmail ?? 'allyson.carvalho@prof.ce.gov.br'
  );
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState({ tone: '', text: '', hash: '' });

  // Adicionar turma / disciplina por série
  const [newClassInputs, setNewClassInputs] = useState({});
  const [newSubjectInputs, setNewSubjectInputs] = useState({});

  const handleSaveGeneral = (e) => {
    e.preventDefault();
    onUpdateSettings({
      ...settings,
      allowedEmailDomain: allowedDomain.trim().toLowerCase(),
      webhookUrl: webhookUrl.trim(),
      adminToken: adminToken.trim(),
    });
    setSavedBanner('Configurações salvas neste navegador.');
    setTimeout(() => setSavedBanner(''), 3000);
  };

  const handleTestWebhook = async () => {
    setPingResult({ status: 'loading', text: '' });
    const res = await pingWebhook(webhookUrl, adminToken);
    if (res.ok) {
      const sheetInfo = res.hasSiteResponsesSheet
        ? `Conectado à planilha "${res.spreadsheetName}" (aba "Respostas do Site" detectada).`
        : `Conectado à planilha "${res.spreadsheetName}".`;

      if (res.adminTokenRequired && !res.adminTokenValid) {
        setPingResult({
          status: 'error',
          text: `${sheetInfo} Porém o Token Administrativo informado está ausente ou incorreto — leitura de alunos/notas e correções serão bloqueadas.`,
        });
      } else if (res.adminTokenRequired && res.adminTokenValid) {
        setPingResult({
          status: 'ok',
          text: `${sheetInfo} Autenticação por Token Administrativo validada!`,
        });
      } else {
        setPingResult({
          status: 'ok',
          text: `${sheetInfo} (Dica: defina CODEEXAM_ADMIN_TOKEN nas Propriedades do Script do Apps Script para proteger a leitura de alunos/notas.)`,
        });
      }
    } else {
      setPingResult({
        status: 'error',
        text: `Falha ao testar conexão: ${res.error}`,
      });
    }
  };

  const handleChangeTeacherPass = async (e) => {
    e.preventDefault();
    const normalizedEmail = teacherEmailInput.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setPassMsg({ tone: 'error', text: 'Informe um e-mail institucional válido.', hash: '' });
      return;
    }

    const ok = await verifyPassword(currentPass, settings.teacherPasswordHash);
    if (!ok) {
      setPassMsg({ tone: 'error', text: 'Senha atual incorreta.', hash: '' });
      return;
    }

    const trimmedNew = newPass.trim();
    if (trimmedNew.length < 6) {
      setPassMsg({ tone: 'error', text: 'A nova senha deve ter ao menos 6 caracteres.', hash: '' });
      return;
    }

    const nextHash = await hashPassword(trimmedNew);
    onUpdateSettings({
      ...settings,
      teacherEmail: normalizedEmail,
      teacherPasswordHash: nextHash,
    });
    setCurrentPass('');
    setNewPass('');
    setPassMsg({
      tone: 'success',
      text: 'Credenciais do Painel do Professor atualizadas neste navegador!',
      hash: nextHash,
    });
  };

  const addClassToYear = (yearId) => {
    const val = (newClassInputs[yearId] ?? '').trim();
    if (!val) return;
    const nextYears = years.map((y) => {
      if (y.id !== yearId) return y;
      if (y.classes.includes(val)) return y;
      return { ...y, classes: [...y.classes, val] };
    });
    onUpdateCatalog({ years: nextYears, exams });
    setNewClassInputs((p) => ({ ...p, [yearId]: '' }));
  };

  const removeClassFromYear = (yearId, cls) => {
    const nextYears = years.map((y) =>
      y.id === yearId ? { ...y, classes: y.classes.filter((c) => c !== cls) } : y
    );
    onUpdateCatalog({ years: nextYears, exams });
  };

  const addSubjectToYear = (yearId) => {
    const val = (newSubjectInputs[yearId] ?? '').trim();
    if (!val) return;
    const nextYears = years.map((y) => {
      if (y.id !== yearId) return y;
      if (y.subjects.includes(val)) return y;
      return { ...y, subjects: [...y.subjects, val] };
    });
    onUpdateCatalog({ years: nextYears, exams });
    setNewSubjectInputs((p) => ({ ...p, [yearId]: '' }));
  };

  const removeSubjectFromYear = (yearId, subj) => {
    const nextYears = years.map((y) =>
      y.id === yearId ? { ...y, subjects: y.subjects.filter((s) => s !== subj) } : y
    );
    onUpdateCatalog({ years: nextYears, exams });
  };

  return (
    <div className="space-y-6">
      {/* Gestão de Turmas e Disciplinas por Série */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Turmas e Disciplinas por Série (1º, 2º e 3º Ano)
        </h3>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Personalize as turmas e disciplinas disponíveis para cada série.
        </p>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {years.map((y) => (
            <div
              key={y.id}
              className="space-y-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {y.label}
              </div>

              {/* Turmas */}
              <div>
                <div className="mb-1.5 font-medium text-zinc-500">Turmas</div>
                <div className="flex flex-wrap gap-1.5">
                  {y.classes.map((cls) => (
                    <span
                      key={cls}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      {cls}
                      <button
                        type="button"
                        onClick={() => removeClassFromYear(y.id, cls)}
                        className="text-zinc-400 hover:text-red-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Ex.: 1º Ano D"
                    value={newClassInputs[y.id] ?? ''}
                    onChange={(e) =>
                      setNewClassInputs((p) => ({ ...p, [y.id]: e.target.value }))
                    }
                    className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() => addClassToYear(y.id)}
                    className="rounded-lg bg-zinc-900 px-2.5 py-1.5 text-white dark:bg-white dark:text-zinc-900"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Disciplinas */}
              <div>
                <div className="mb-1.5 font-medium text-zinc-500">Disciplinas</div>
                <div className="flex flex-wrap gap-1.5">
                  {y.subjects.map((subj) => (
                    <span
                      key={subj}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      {subj}
                      <button
                        type="button"
                        onClick={() => removeSubjectFromYear(y.id, subj)}
                        className="text-zinc-400 hover:text-red-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Nova disciplina"
                    value={newSubjectInputs[y.id] ?? ''}
                    onChange={(e) =>
                      setNewSubjectInputs((p) => ({ ...p, [y.id]: e.target.value }))
                    }
                    className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() => addSubjectToYear(y.id)}
                    className="rounded-lg bg-zinc-900 px-2.5 py-1.5 text-white dark:bg-white dark:text-zinc-900"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* E-mail Institucional & Integração Plan Mestra DDS BT */}
        <form
          onSubmit={handleSaveGeneral}
          className="space-y-4 rounded-2xl border border-zinc-200/80 bg-white p-6 text-xs shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
              Integração com Plan Mestra DDS BT
            </h3>
            <a
              href={MASTER_SPREADSHEET_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              <span>Abrir Planilha</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Cole o código de <code>google-apps-script/Code.gs</code> na planilha (<strong>Extensões → Apps Script → Implantar → App da Web</strong>) e informe abaixo a URL <code>/exec</code> gerada. Para valer em todos os computadores dos alunos, fixe essa mesma URL em <code>SUBMIT_WEBHOOK_URL</code> no arquivo <code>src/config.js</code>.
          </p>

          <div>
            <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
              URL do Apps Script / Webhook (<code>/exec</code>)
            </label>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
              Token Administrativo do Apps Script (opcional, salvo só neste navegador)
            </label>
            <input
              type="password"
              autoComplete="off"
              value={adminToken}
              onChange={(e) => setAdminToken(e.target.value)}
              placeholder="Mesmo valor de CODEEXAM_ADMIN_TOKEN nas Propriedades do Script"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              No Apps Script: <strong>Configurações do Projeto → Propriedades do script → CODEEXAM_ADMIN_TOKEN</strong>. Nunca salve esse token no repositório público.
            </p>
          </div>

          <div>
            <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
              Restringir domínio de e-mail institucional dos alunos (opcional)
            </label>
            <input
              type="text"
              value={allowedDomain}
              onChange={(e) => setAllowedDomain(e.target.value)}
              placeholder="Ex.: @aluno.ce.gov.br (vazio aceita qualquer domínio)"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          {pingResult.text && (
            <div
              className={`rounded-xl border px-3 py-2 font-medium ${
                pingResult.status === 'ok'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400'
              }`}
            >
              {pingResult.text}
            </div>
          )}

          {savedBanner && (
            <div className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              <span>{savedBanner}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="rounded-xl bg-zinc-900 px-4 py-2 font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Salvar Configurações
            </button>
            <button
              type="button"
              onClick={handleTestWebhook}
              disabled={!webhookUrl.trim() || pingResult.status === 'loading'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-4 py-2 font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {pingResult.status === 'loading' && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              Testar Conexão
            </button>
          </div>
        </form>

        {/* Senha do Professor & Reset */}
        <div className="space-y-4 rounded-2xl border border-zinc-200/80 bg-white p-6 text-xs shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <KeyRound className="h-4 w-4 text-blue-500" />
            Alterar Senha do Painel do Professor
          </h3>

          <form onSubmit={handleChangeTeacherPass} className="space-y-3">
            <div>
              <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                E-mail institucional do professor
              </label>
              <input
                type="email"
                value={teacherEmailInput}
                onChange={(e) => setTeacherEmailInput(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <input
              type="password"
              placeholder="Senha atual (padrão: prof@codeexam)"
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <input
              type="password"
              placeholder="Nova senha (mín. 6 caracteres)"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
            {passMsg.text && (
              <div
                className={`space-y-1.5 ${
                  passMsg.tone === 'success'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                <p>{passMsg.text}</p>
                {passMsg.hash && (
                  <p className="rounded-lg bg-zinc-100 p-2 font-mono text-[10px] text-zinc-600 break-all dark:bg-zinc-950 dark:text-zinc-400">
                    Para fixar no código (src/config.js): {passMsg.hash}
                  </p>
                )}
              </div>
            )}
            <button
              type="submit"
              className="rounded-xl border border-zinc-200 bg-zinc-100 px-4 py-2 font-semibold text-zinc-900 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              Atualizar E-mail e Senha
            </button>
          </form>

          <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div className="mb-2 font-medium text-zinc-500">Restaurar dados locais padrão</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Restaurar catálogo de provas para o padrão do repositório?')) {
                    onResetCatalog();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar Provas
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Restaurar lista de alunos para o padrão do repositório?')) {
                    onResetStudents();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar Alunos
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
