import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Code2,
  Info,
  KeyRound,
  Settings,
  Users,
} from 'lucide-react';
import { TEACHER_DEFAULT_PASSWORD_HASH } from '../config';
import { ThemeToggle } from './ThemeToggle';
import { StudentsTab } from './teacher/StudentsTab';
import { ExamsTab } from './teacher/ExamsTab';
import { ResultsTab } from './teacher/ResultsTab';
import { SettingsTab } from './teacher/SettingsTab';

export function TeacherDashboard({
  years,
  exams,
  students,
  submissions = {},
  resultsLog = [],
  settings,
  onUpdateCatalog,
  onUpdateStudents,
  onUpdateSettings,
  onResetCatalog,
  onResetStudents,
  onClearStudentSubmissions,
  onUpdateResultRecord,
  onExit,
  theme,
  onToggleTheme,
}) {
  const [activeTab, setActiveTab] = useState('students'); // 'students' | 'exams' | 'results' | 'settings'

  const tabs = [
    { id: 'students', label: `Alunos & Senhas (${students.length})`, icon: Users },
    { id: 'exams', label: `Provas (${exams.length})`, icon: BookOpen },
    { id: 'results', label: `Notas & Entregas (${resultsLog.length})`, icon: Award },
    { id: 'settings', label: 'Turmas & Configurações', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#09090b]">
      {/* Topbar Minimalista */}
      <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-white dark:text-zinc-900">
              <Code2 className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Painel do Professor
              </h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {settings.teacherEmail} · Gestão de alunos, acessos, provas e turmas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Voltar para Login do Aluno</span>
            </button>
            <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Alerta imediato para resetar a senha padrão */}
        {settings.teacherPasswordHash === TEACHER_DEFAULT_PASSWORD_HASH && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>
                Você está usando a <strong>senha padrão</strong>. Recomendamos redefini-la para proteger a Área do Professor.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-amber-500"
            >
              Redefinir Senha Agora
            </button>
          </div>
        )}

        {/* Aviso transparente sobre funcionamento estático no GitHub Pages */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-blue-500/20 bg-blue-500/[0.06] px-4 py-3 text-xs text-blue-800 dark:text-blue-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            As alterações ficam salvas imediatamente neste navegador (<code>localStorage</code>). Para disponibilizar novos alunos, senhas resetadas ou novas provas para todos os dispositivos no GitHub Pages, clique em <strong>Exportar students.json</strong> / <strong>Exportar exams.json</strong> e atualize os arquivos em <code>src/data/</code> no repositório.
          </p>
        </div>

        {/* Navegação de Abas */}
        <div className="flex flex-wrap gap-1.5 border-b border-zinc-200/80 pb-3 dark:border-zinc-800/80">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'students' && (
          <StudentsTab
            years={years}
            students={students}
            submissions={submissions}
            webhookUrl={settings.webhookUrl}
            adminToken={settings.adminToken}
            onUpdateStudents={onUpdateStudents}
            onClearStudentSubmissions={onClearStudentSubmissions}
          />
        )}

        {activeTab === 'exams' && (
          <ExamsTab
            years={years}
            exams={exams}
            webhookUrl={settings.webhookUrl}
            adminToken={settings.adminToken}
            onUpdateCatalog={onUpdateCatalog}
          />
        )}

        {activeTab === 'results' && (
          <ResultsTab
            years={years}
            exams={exams}
            students={students}
            resultsLog={resultsLog}
            webhookUrl={settings.webhookUrl}
            adminToken={settings.adminToken}
            onUpdateResultRecord={onUpdateResultRecord}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            years={years}
            exams={exams}
            settings={settings}
            onUpdateCatalog={onUpdateCatalog}
            onUpdateSettings={onUpdateSettings}
            onResetCatalog={onResetCatalog}
            onResetStudents={onResetStudents}
          />
        )}
      </main>
    </div>
  );
}
