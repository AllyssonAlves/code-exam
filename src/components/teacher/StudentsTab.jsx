import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { generateReadablePassword, hashPassword } from '../../utils/crypto';
import { fetchStudentsFromWebhook } from '../../utils/sheetsSync';
import { downloadJsonFile } from '../../utils/store';

export function StudentsTab({
  years,
  students,
  submissions = {},
  webhookUrl = '',
  adminToken = '',
  onUpdateStudents,
  onClearStudentSubmissions,
}) {
  const [search, setSearch] = useState('');
  const [filterYear, setFilterYear] = useState('ALL');
  const [filterClass, setFilterClass] = useState('ALL');

  // Modais e estados de criação/edição/reset
  const [editingStudent, setEditingStudent] = useState(null); // null | { mode: 'create'|'edit', ... }
  const [resetTarget, setResetTarget] = useState(null); // student obj
  const [resetPasswordInput, setResetPasswordInput] = useState('');
  const [latestCredentialSlip, setLatestCredentialSlip] = useState(null); // { name, email, className, password }
  const [copiedSlip, setCopiedSlip] = useState(false);

  // Importação em lote
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkResults, setBulkResults] = useState(null);
  const [bulkError, setBulkError] = useState('');
  const [syncStudentsMsg, setSyncStudentsMsg] = useState({ tone: '', text: '' });
  const [isSyncingStudents, setIsSyncingStudents] = useState(false);

  const fileInputRef = useRef(null);

  const handleSyncStudentsFromSheet = async () => {
    const cleanUrl = (webhookUrl || '').trim();
    if (!cleanUrl) return;
    setIsSyncingStudents(true);
    setSyncStudentsMsg({ tone: '', text: '' });
    try {
      const sheetStudents = await fetchStudentsFromWebhook(cleanUrl, adminToken);
      const defaultHash = await hashPassword('aluno123');
      const byEmail = new Map(
        students.map((s) => [String(s.email || '').trim().toLowerCase(), s])
      );

      let added = 0;
      let updated = 0;
      const merged = [...students];

      for (const remote of sheetStudents) {
        const email = String(remote.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) continue;
        const name = String(remote.name || '').trim();
        const className = String(remote.className || '2DDS').trim();
        const year =
          String(remote.year || '').trim() ||
          (className.startsWith('1')
            ? '1º Ano'
            : className.startsWith('3')
              ? '3º Ano'
              : '2º Ano');
        const active = remote.active !== false;

        const existing = byEmail.get(email);
        if (existing) {
          const idx = merged.findIndex((s) => s.id === existing.id);
          if (idx >= 0) {
            merged[idx] = {
              ...existing,
              name: name || existing.name,
              year,
              className,
              active,
            };
            updated += 1;
          }
        } else {
          const created = {
            id: `stu-${remote.registration || Date.now()}-${added}`,
            name: name || email.split('@')[0],
            email,
            year,
            className,
            passwordHash: defaultHash,
            active,
            createdAt: new Date().toISOString(),
          };
          merged.push(created);
          byEmail.set(email, created);
          added += 1;
        }
      }

      onUpdateStudents(merged);
      setSyncStudentsMsg({
        tone: 'success',
        text: `Sincronizado com Plan Mestra: ${added} aluno(s) novo(s) (senha inicial "aluno123") e ${updated} atualizado(s).`,
      });
    } catch (err) {
      setSyncStudentsMsg({
        tone: 'error',
        text: `Erro ao sincronizar alunos: ${
          err instanceof Error ? err.message : 'erro de rede'
        }`,
      });
    } finally {
      setIsSyncingStudents(false);
    }
  };

  const allClassesForFilter = useMemo(() => {
    if (filterYear === 'ALL') {
      return years.flatMap((y) => y.classes ?? []);
    }
    return years.find((y) => y.id === filterYear)?.classes ?? [];
  }, [years, filterYear]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (filterYear !== 'ALL' && s.year !== filterYear) return false;
      if (filterClass !== 'ALL' && s.className !== filterClass) return false;
      if (q) {
        const match =
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [students, filterYear, filterClass, search]);

  const openCreateModal = () => {
    const defaultYear = years[0]?.id ?? '1º Ano';
    const defaultClass = years[0]?.classes?.[0] ?? '1º Ano A';
    setEditingStudent({
      mode: 'create',
      name: '',
      email: '',
      year: defaultYear,
      className: defaultClass,
      password: generateReadablePassword(8),
      active: true,
      error: '',
    });
  };

  const openEditModal = (student) => {
    setEditingStudent({
      mode: 'edit',
      id: student.id,
      name: student.name,
      email: student.email,
      year: student.year,
      className: student.className,
      active: student.active !== false,
      error: '',
    });
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;

    const name = editingStudent.name.trim();
    const email = editingStudent.email.trim().toLowerCase();

    if (!name) {
      setEditingStudent((prev) => ({ ...prev, error: 'Informe o nome completo.' }));
      return;
    }
    if (!email || !email.includes('@')) {
      setEditingStudent((prev) => ({ ...prev, error: 'Informe um e-mail institucional válido.' }));
      return;
    }

    const duplicate = students.find(
      (s) => s.email.trim().toLowerCase() === email && s.id !== editingStudent.id
    );
    if (duplicate) {
      setEditingStudent((prev) => ({ ...prev, error: 'Já existe um aluno cadastrado com este e-mail.' }));
      return;
    }

    if (editingStudent.mode === 'create') {
      const plainPassword = (editingStudent.password ?? '').trim();
      if (plainPassword.length < 4) {
        setEditingStudent((prev) => ({
          ...prev,
          error: 'A senha deve ter pelo menos 4 caracteres.',
        }));
        return;
      }
      const passwordHash = await hashPassword(plainPassword);
      const newStudent = {
        id: `stu-${Date.now()}`,
        name,
        email,
        year: editingStudent.year,
        className: editingStudent.className,
        passwordHash,
        active: editingStudent.active,
        createdAt: new Date().toISOString(),
      };
      onUpdateStudents([newStudent, ...students]);
      setLatestCredentialSlip({
        name,
        email,
        className: editingStudent.className,
        password: plainPassword,
      });
      setCopiedSlip(false);
      setEditingStudent(null);
      return;
    }

    // Modo edição
    const updated = students.map((s) =>
      s.id === editingStudent.id
        ? {
            ...s,
            name,
            email,
            year: editingStudent.year,
            className: editingStudent.className,
            active: editingStudent.active,
          }
        : s
    );
    onUpdateStudents(updated);
    setEditingStudent(null);
  };

  const openResetModal = (student) => {
    setResetTarget(student);
    setResetPasswordInput(generateReadablePassword(8));
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    const plain = resetPasswordInput.trim();
    if (plain.length < 4) return;
    const passwordHash = await hashPassword(plain);

    const updated = students.map((s) =>
      s.id === resetTarget.id ? { ...s, passwordHash } : s
    );
    onUpdateStudents(updated);
    setLatestCredentialSlip({
      name: resetTarget.name,
      email: resetTarget.email,
      className: resetTarget.className,
      password: plain,
    });
    setCopiedSlip(false);
    setResetTarget(null);
  };

  const handleToggleActive = (studentId) => {
    onUpdateStudents(
      students.map((s) =>
        s.id === studentId ? { ...s, active: s.active === false } : s
      )
    );
  };

  const handleDeleteStudent = (student) => {
    if (!window.confirm(`Remover o aluno "${student.name}" (${student.email})?`)) return;
    onUpdateStudents(students.filter((s) => s.id !== student.id));
  };

  const handleCopySlip = async () => {
    if (!latestCredentialSlip) return;
    const text = `CodeExam - Acesso do Aluno\nNome: ${latestCredentialSlip.name}\nTurma: ${latestCredentialSlip.className}\nE-mail: ${latestCredentialSlip.email}\nSenha: ${latestCredentialSlip.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSlip(true);
      setTimeout(() => setCopiedSlip(false), 2500);
    } catch {
      // Ignora
    }
  };

  const handleBulkImport = async () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setBulkError('Cole ao menos uma linha no formato: Nome;email;1º Ano;1º Ano A');
      return;
    }

    setBulkError('');
    const existingEmails = new Set(students.map((s) => s.email.toLowerCase()));
    const createdStudents = [];
    const credentialRows = [];

    for (let i = 0; i < lines.length; i += 1) {
      const parts = lines[i].split(/[;,]/).map((p) => p.trim());
      if (parts.length < 4) {
        setBulkError(`Linha ${i + 1} inválida. Use 4 colunas: Nome;email;Série;Turma`);
        return;
      }
      const [name, rawEmail, year, className] = parts;
      const email = rawEmail.toLowerCase();
      if (!name || !email.includes('@')) {
        setBulkError(`Linha ${i + 1}: nome ou e-mail inválido.`);
        return;
      }
      if (existingEmails.has(email)) {
        continue; // Ignora duplicados já existentes
      }
      existingEmails.add(email);
      const plainPassword = generateReadablePassword(8);
      const passwordHash = await hashPassword(plainPassword);
      createdStudents.push({
        id: `stu-${Date.now()}-${i}`,
        name,
        email,
        year,
        className,
        passwordHash,
        active: true,
        createdAt: new Date().toISOString(),
      });
      credentialRows.push({ name, email, year, className, password: plainPassword });
    }

    if (createdStudents.length > 0) {
      onUpdateStudents([...createdStudents, ...students]);
    }
    setBulkResults(credentialRows);
  };

  const handleDownloadBulkCsv = () => {
    if (!bulkResults?.length) return;
    const header = 'Nome;Email;Serie;Turma;Senha\n';
    const body = bulkResults
      .map((r) => `${r.name};${r.email};${r.year};${r.className};${r.password}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'codeexam-credenciais-alunos.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportJsonFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''));
        const list = Array.isArray(parsed) ? parsed : parsed.students;
        if (!Array.isArray(list)) {
          alert('Arquivo inválido: esperado { "students": [...] }.');
          return;
        }
        onUpdateStudents(list);
      } catch {
        alert('Erro ao ler arquivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const classesForFormYear =
    years.find((y) => y.id === editingStudent?.year)?.classes ?? [];

  return (
    <div className="space-y-5">
      {/* Banner com última credencial gerada/resetada */}
      {syncStudentsMsg.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            syncStudentsMsg.tone === 'error'
              ? 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {syncStudentsMsg.text}
        </div>
      )}

      {latestCredentialSlip && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3.5 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-emerald-800 dark:text-emerald-300">
              Credencial gerada para {latestCredentialSlip.name} ({latestCredentialSlip.className})
            </div>
            <div className="font-mono text-zinc-700 dark:text-zinc-200">
              E-mail: <strong>{latestCredentialSlip.email}</strong> · Senha:{' '}
              <strong>{latestCredentialSlip.password}</strong>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySlip}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
            >
              {copiedSlip ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedSlip ? 'Copiado!' : 'Copiar acesso'}
            </button>
            <button
              type="button"
              onClick={() => setLatestCredentialSlip(null)}
              className="rounded-lg p-1 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Barra de ações e filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome ou e-mail..."
              className="w-56 rounded-xl border border-zinc-200 bg-white py-2 pl-8 pr-3 text-xs text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>

          <select
            value={filterYear}
            onChange={(e) => {
              setFilterYear(e.target.value);
              setFilterClass('ALL');
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="ALL">Todas as séries</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.label}
              </option>
            ))}
          </select>

          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="ALL">Todas as turmas</option>
            {allClassesForFilter.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(webhookUrl || '').trim() && (
            <button
              type="button"
              onClick={handleSyncStudentsFromSheet}
              disabled={isSyncingStudents}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-60 dark:text-emerald-300"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncingStudents ? 'animate-spin' : ''}`}
              />
              Sincronizar Alunos da Plan Mestra
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJsonFile}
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
            onClick={() => downloadJsonFile('students.json', { students })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar students.json
          </button>
          <button
            type="button"
            onClick={() => {
              setBulkResults(null);
              setBulkError('');
              setShowBulkModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Users className="h-3.5 w-3.5" />
            Importar em Lote
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Novo Aluno
          </button>
        </div>
      </div>

      {/* Tabela de Alunos */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-2xs dark:border-zinc-800/90 dark:bg-zinc-900/60">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200/80 bg-zinc-50/70 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Aluno</th>
                <th className="px-4 py-3">E-mail Institucional</th>
                <th className="px-4 py-3">Série / Turma</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                    Nenhum aluno encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => {
                  const isActive = student.active !== false;
                  const studentSubs = submissions[student.email.trim().toLowerCase()] ?? {};
                  const completedCount = Object.keys(studentSubs).length;
                  return (
                    <tr
                      key={student.id}
                      className="transition hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                    >
                      <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                        <div>{student.name}</div>
                        {completedCount > 0 && (
                          <div className="mt-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            {completedCount} {completedCount === 1 ? 'prova concluída' : 'provas concluídas'} neste navegador
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                        {student.email}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {student.className}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isActive
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                              : 'bg-red-500/10 text-red-700 dark:text-red-400'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isActive ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                          />
                          {isActive ? 'Ativo' : 'Bloqueado'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openResetModal(student)}
                            title="Resetar senha"
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            <KeyRound className="h-3 w-3 text-amber-500" />
                            Resetar senha
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(student)}
                            title="Editar aluno"
                            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          {completedCount > 0 && onClearStudentSubmissions && (
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Limpar o histórico de provas concluídas de "${student.name}" neste navegador para liberar nova tentativa?`
                                  )
                                ) {
                                  onClearStudentSubmissions(student.email);
                                }
                              }}
                              title="Liberar nova tentativa"
                              className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
                            >
                              <RotateCcw className="h-3.5 w-3.5 text-blue-500" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleActive(student.id)}
                            title={isActive ? 'Bloquear acesso' : 'Reativar acesso'}
                            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
                          >
                            {isActive ? (
                              <UserX className="h-3.5 w-3.5 text-amber-500" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(student)}
                            title="Remover aluno"
                            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-red-50 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Criar / Editar Aluno */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveStudent}
            className="w-full max-w-md animate-fade-up rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {editingStudent.mode === 'create' ? 'Cadastrar Novo Aluno' : 'Editar Aluno'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="rounded-lg p-1 text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Nome completo
                </label>
                <input
                  type="text"
                  value={editingStudent.name}
                  onChange={(e) =>
                    setEditingStudent((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  E-mail institucional
                </label>
                <input
                  type="email"
                  value={editingStudent.email}
                  onChange={(e) =>
                    setEditingStudent((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="aluno@aluno.ce.gov.br"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Série / Ano
                  </label>
                  <select
                    value={editingStudent.year}
                    onChange={(e) => {
                      const nextYear = e.target.value;
                      const nextClasses =
                        years.find((y) => y.id === nextYear)?.classes ?? [];
                      setEditingStudent((prev) => ({
                        ...prev,
                        year: nextYear,
                        className: nextClasses[0] ?? '',
                      }));
                    }}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {years.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Turma
                  </label>
                  <select
                    value={editingStudent.className}
                    onChange={(e) =>
                      setEditingStudent((prev) => ({ ...prev, className: e.target.value }))
                    }
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {classesForFormYear.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editingStudent.mode === 'create' && (
                <div>
                  <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Senha inicial do aluno
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editingStudent.password}
                      onChange={(e) =>
                        setEditingStudent((prev) => ({ ...prev, password: e.target.value }))
                      }
                      className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingStudent((prev) => ({
                          ...prev,
                          password: generateReadablePassword(8),
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Gerar
                    </button>
                  </div>
                </div>
              )}

              {editingStudent.error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 font-medium text-red-600 dark:text-red-400">
                  {editingStudent.error}
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Salvar Aluno
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Resetar Senha */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmReset}
            className="w-full max-w-sm animate-fade-up rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Resetar Senha
            </h3>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Definir nova senha para <strong>{resetTarget.name}</strong> ({resetTarget.email}).
            </p>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Nova senha
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={resetPasswordInput}
                  onChange={(e) => setResetPasswordInput(e.target.value)}
                  className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => setResetPasswordInput(generateReadablePassword(8))}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Gerar
                </button>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
              >
                Confirmar Reset
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Importação em Lote */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg animate-fade-up rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Cadastro em Lote com Senhas Automáticas
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-lg p-1 text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!bulkResults ? (
              <div className="mt-4 space-y-3 text-xs">
                <p className="text-zinc-500 dark:text-zinc-400">
                  Cole uma lista de alunos (um por linha) no formato:{' '}
                  <code className="rounded bg-zinc-100 px-1 py-0.5 dark:bg-zinc-800">
                    Nome;email;Série;Turma
                  </code>
                </p>
                <textarea
                  rows={7}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`Maria Silva;maria.silva@aluno.ce.gov.br;1º Ano;1º Ano A\nPedro Souza;pedro.souza@aluno.ce.gov.br;2º Ano;2º Ano B`}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
                {bulkError && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 font-medium text-red-600 dark:text-red-400">
                    {bulkError}
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowBulkModal(false)}
                    className="rounded-xl border border-zinc-200 px-3.5 py-2 font-medium text-zinc-600 dark:border-zinc-800 dark:text-zinc-300"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkImport}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 font-semibold text-white dark:bg-white dark:text-zinc-900"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Gerar Acessos
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4 text-xs">
                <p className="text-emerald-600 dark:text-emerald-400 font-medium">
                  {bulkResults.length} aluno(s) cadastrado(s) com senhas exclusivas! Baixe o CSV abaixo para distribuir as senhas.
                </p>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-950">
                      <tr>
                        <th className="p-2">Nome</th>
                        <th className="p-2">E-mail</th>
                        <th className="p-2">Senha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {bulkResults.map((r) => (
                        <tr key={r.email}>
                          <td className="p-2">{r.name}</td>
                          <td className="p-2">{r.email}</td>
                          <td className="p-2 font-bold">{r.password}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadBulkCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Baixar CSV com Senhas
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBulkModal(false)}
                    className="rounded-xl border border-zinc-200 px-4 py-2 font-medium text-zinc-700 dark:border-zinc-800 dark:text-zinc-300"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
