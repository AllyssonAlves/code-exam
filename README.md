# CodeExam

Plataforma open source de provas teóricas e práticas de Computação, Programação e Tecnologia, desenvolvida como SPA 100% client-side (sem necessidade de backend próprio) e pronta para hospedagem gratuita no **GitHub Pages**.

## Principais Recursos

- **Login do Aluno por E-mail Institucional e Senha:** o aluno acessa com e-mail institucional e senha gerada pelo professor, visualizando automaticamente apenas as disciplinas e avaliações liberadas para a sua série (**1º Ano**, **2º Ano** ou **3º Ano**) e turma.
- **Painel do Professor Integrado:** área protegida por senha para gerenciar alunos, gerar/resetar senhas (armazenadas com hash SHA-256), importar alunos em lote (CSV), criar/editar/publicar provas e configurar turmas e disciplinas.
- **Execução Python real no navegador:** utiliza **Pyodide** (WebAssembly) via CDN oficial para executar código Python do aluno e validar casos de teste visíveis e ocultos diretamente no cliente.
- **Editor estilo IDE:** CodeMirror 6 (`@uiw/react-codemirror`) com realce de sintaxe Python, tema escuro/claro minimalista e opção configurável para bloquear colagem (`blockPaste`).
- **Anti-Cola Leve e Persistência:** monitoramento de `visibilitychange` e `blur`, finalização automática ao zerar o cronômetro e salvamento contínuo no `localStorage`.
- **Relatório e Integração:** cálculo automático da nota, download do relatório completo em `.json` e suporte a envio via `fetch` (`POST`) para Google Apps Script (Google Sheets) ou Supabase.

---

## Como Rodar Localmente

```bash
npm install
npm run dev
```

Para gerar o build de produção:

```bash
npm run build
```

---

## Credenciais Iniciais de Demonstração

### Área do Professor
- **E-mail institucional padrão:** `allyson.carvalho@prof.ce.gov.br`
- **Senha inicial padrão:** `prof@codeexam`
- Após entrar, você pode redefinir a senha (e o e-mail) imediatamente no **Painel do Professor → Turmas & Configurações** (ou atualizando `TEACHER_DEFAULT_EMAIL` / `TEACHER_DEFAULT_PASSWORD_HASH` em `src/config.js`).

### Alunos de Exemplo (`src/data/students.json`)
Todos os alunos de demonstração iniciam com a senha **`aluno123`**:
- `maria.oliveira@aluno.ce.gov.br` (`1º Ano A`)
- `joao.santos@aluno.ce.gov.br` (`1º Ano C`)
- `lucas.ferreira@aluno.ce.gov.br` (`2º Ano A`)
- `ana.costa@aluno.ce.gov.br` (`3º Ano A`)

---

## Integração com a Planilha Mestra (Google Planilhas)

O projeto inclui o script pronto em [`google-apps-script/Code.gs`](google-apps-script/Code.gs) para enviar automaticamente uma cópia de todas as notas e respostas para sua planilha **Plan Mestra DDS BT** (gravando o histórico completo na aba `Notas_CodeExam` e, quando a prova possui **Código na Plan Mestra DDS BT** como `LOG-1DDS-A1`, preenchendo automaticamente as colunas `A:E` da aba `Respostas do Site` entre as linhas 6 e 2005 sem sobrescrever as fórmulas de `F:J` para alimentar **Notas** e **Boletim**):

1. Abra a planilha **Plan Mestra DDS BT** no Google Planilhas.
2. Acesse **Extensões → Apps Script**.
3. Cole o conteúdo de `google-apps-script/Code.gs` e salve.
4. Clique em **Implantar → Nova implantação → App da Web**:
   - **Executar como:** Eu (`allyson.carvalho@prof.ce.gov.br`)
   - **Quem pode acessar:** Qualquer pessoa
5. Copie a URL `/exec` gerada e cole em `SUBMIT_WEBHOOK_URL` dentro de `src/config.js` (para que todos os alunos enviem automaticamente) e/ou teste em **Painel do Professor → Turmas & Configurações**.

---

## Fluxo no GitHub Pages (Sem Backend)

Como o GitHub Pages serve arquivos estáticos:
1. Edições feitas no **Painel do Professor** ficam salvas imediatamente no navegador atual (`localStorage`).
2. Para publicar novos alunos, senhas resetadas ou novas provas para **todos os dispositivos**, use os botões **Exportar `students.json`** e **Exportar `exams.json`** no painel e substitua os arquivos correspondentes em `src/data/` antes de fazer `git push` para a branch `main`.

---

## Como Publicar no GitHub Pages

O projeto já está configurado com `base: './'` no `vite.config.js` e o workflow `.github/workflows/deploy.yml`:

1. Envie o código para a branch `main` do seu repositório no GitHub.
2. Em **Settings → Pages**, selecione **GitHub Actions** em **Source**.
3. A cada `push` na branch `main`, o build e a publicação ocorrem automaticamente.
