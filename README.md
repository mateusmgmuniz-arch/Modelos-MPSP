# Modelos de Texto (MPSP)

Aplicação web para gerenciar modelos de texto com editor rico, pesquisa e cópia com formatação preservada.

## Visão geral

- **Frontend:** React + Vite + TypeScript + Tiptap
- **Backend:** Node.js + Express + SQLite (dev/local)
- **Banco opcional:** Postgres (prod)
- **Auth:** JWT com refresh token
- **Deploy:** Docker Compose

## Recursos principais

- CRUD completo de modelos (criar, editar, duplicar, arquivar e excluir)
- Campos: título, categoria, tags, conteúdo (HTML), última atualização e autor
- Busca por título/conteúdo e filtros por categoria/tags
- Cópia com formatação usando `navigator.clipboard.write()` e fallback compatível
- Controle de acesso por função: admin, editor, leitor
- Auditoria simples de ações
- Importação em lote por CSV
- Exportação em HTML e DOCX

## Estrutura

```
/frontend
/backend
/docker-compose.yml
```

## Como rodar localmente

### Backend

```bash
cd backend
npm install
npm run dev
```

A API inicia em `http://localhost:4000`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

A interface inicia em `http://localhost:5173`.

### Docker Compose

```bash
docker compose up --build
```

## Credenciais iniciais

- **E-mail:** `admin@local`
- **Senha:** `admin123`

## CSV de importação

Formato com cabeçalho:

```csv
titulo,categoria,tags,html
"Convite","Comunicação","reunião,agenda","<p>Conteúdo...</p>"
```

- `tags` deve usar vírgula como separador.
- `html` deve conter o conteúdo do modelo.

## Exportação

- `GET /templates/:id/export?format=html`
- `GET /templates/:id/export?format=docx`

## Testes

Backend:

```bash
cd backend
npm test
```

Frontend (Playwright):

```bash
cd frontend
npm test
```
