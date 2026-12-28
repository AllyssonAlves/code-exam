# CodeExam

Plataforma open source de provas teóricas e práticas de Computação, Programação e Tecnologia, desenvolvida como SPA 100% client-side (sem necessidade de backend próprio) e pronta para hospedagem gratuita no **GitHub Pages**.

## Principais Recursos

- **Execução Python real no navegador:** utiliza **Pyodide** (WebAssembly) via CDN oficial para executar código Python do aluno e validar casos de teste visíveis e ocultos diretamente no cliente.
- **Editor estilo IDE:** CodeMirror 6 (`@uiw/react-codemirror`) com realce de sintaxe Python, tema escuro/claro e opção configurável para bloquear colagem (`blockPaste`).
- **Questões Mistas:**
  - **Múltipla Escolha (Teoria):** enunciados com blocos de código formatados e 4 alternativas (A–D).
  - **Programação (Python):** layout dividido (enunciado + exemplos à esquerda; editor + console/testes à direita) com botões **Executar Código** e **Rodar Testes**.
- **Anti-Cola Leve:** monitoramento de `visibilitychange` e `blur` com registro de log interno, contador no cabeçalho, aviso discreto na tela e finalização automática ao zerar o cronômetro.
- **Persistência contra F5:** todo o progresso (respostas, código, testes, cronômetro e eventos) é salvo automaticamente no `localStorage`.
- **Relatório e Integração:** cálculo automático da nota, download do relatório completo em `.json` e suporte pronto a envio via `fetch` (`POST`) para Google Apps Script (Google Sheets) ou Supabase.

---

## Como Rodar Localmente

Pré-requisitos: Node.js 18+ e npm.

```bash
# 1. Instale as dependências
npm install

# 2. Inicie o servidor de desenvolvimento
npm run dev

# 3. Gere o build de produção (opcional)
npm run build
```

---

## Como Adicionar ou Editar Provas (`src/data/exams.json`)

As séries, turmas, disciplinas e provas são definidas em `src/data/exams.json`:

```json
{
  "years": [
    {
      "id": "1º Ano",
      "label": "1º Ano",
      "classes": ["1º Ano A", "1º Ano B", "1º Ano C"],
      "subjects": ["Lógica de Programação", "Fundamentos de TI"]
    }
  ],
  "exams": [
    {
      "id": "avaliacao-02-estruturas",
      "year": "1º Ano",
      "subject": "Lógica de Programação",
      "allowedClasses": ["1º Ano A", "1º Ano B"],
      "title": "Avaliação 02 – Estruturas de Dados",
      "subtitle": "Listas, dicionários e funções.",
      "durationMinutes": 60,
      "blockPaste": true,
      "instructions": [
        "Instrução 1...",
        "Instrução 2..."
      ],
      "questions": [
        {
          "id": "q1",
          "type": "multiple_choice",
          "title": "Título da questão",
          "points": 2,
          "prompt": "Texto com `código inline` ou bloco:\n\n```python\nprint('Olá')\n```",
          "options": [
            { "id": "A", "text": "Opção A" },
            { "id": "B", "text": "Opção B" },
            { "id": "C", "text": "Opção C" },
            { "id": "D", "text": "Opção D" }
          ],
          "correctOption": "A"
        },
        {
          "id": "q2",
          "type": "coding",
          "title": "Nome do exercício",
          "points": 3,
          "language": "python",
          "functionName": "minha_funcao",
          "prompt": "Implemente `minha_funcao(x)`...",
          "starterCode": "def minha_funcao(x):\n    pass\n",
          "testCases": [
            {
              "id": "q2-t1",
              "description": "Caso visível",
              "args": [5],
              "expected": 10,
              "hidden": false
            },
            {
              "id": "q2-t2",
              "description": "Caso oculto",
              "args": [0],
              "expected": 0,
              "hidden": true
            }
          ]
        }
      ]
    }
  ]
}
```

### Campos importantes:
- `years`: define as séries (`1º Ano`, `2º Ano`, `3º Ano`), as turmas (`classes`) e as disciplinas (`subjects`) de cada série.
- `year`, `subject` e `allowedClasses`: garantem que cada prova apareça apenas para os alunos da respectiva série, disciplina e turmas autorizadas (se `allowedClasses` for omitido ou vazio, vale para todas as turmas daquela série).
- `blockPaste`: `true` bloqueia `Ctrl+V` / colar / arrastar texto dentro do editor de código; `false` permite colar normalmente.
- `testCases[].args`: array com os argumentos posicionais passados para `functionName(*args)`.
- `testCases[].hidden`: quando `true`, o aluno vê apenas se passou ou falhou no teste oculto, sem visualizar entrada ou saída esperada.

---

## Como Configurar Envio Automático (Google Sheets / Supabase)

Abra `src/config.js` e preencha `SUBMIT_WEBHOOK_URL` com a URL do seu endpoint:

```js
export const SUBMIT_WEBHOOK_URL = 'https://script.google.com/macros/s/SEU_ID/exec';
```

Se `SUBMIT_WEBHOOK_URL` permanecer vazia (`''`), a plataforma funcionará 100% offline e exibirá o botão de download do relatório `.json`.

---

## Como Publicar no GitHub Pages

O projeto já está configurado com `base: './'` no `vite.config.js` e o workflow `.github/workflows/deploy.yml`:

1. Crie um repositório no GitHub e envie o código para a branch `main`.
2. No repositório, acesse **Settings → Pages**.
3. Em **Build and deployment → Source**, selecione **GitHub Actions**.
4. A cada `push` na branch `main`, a Action fará o build (`npm run build`) e publicará a pasta `dist/` automaticamente.
