# CodeMind

AI software engineering studio - a browser-based development workspace with a real file explorer, Monaco editor, a real terminal, a live preview and an AI assistant.

## Features

- **Workspace** - three-panel layout: file explorer / Monaco editor + terminal / preview + AI.
- **Real terminal** - interactive shells under a true PTY (node-pty), multiple sessions, resize support, scrollback; start a shell, `opencode`, `Claude Code` or `Codex`.
- **Real execution** - commands run inside each project's own workspace directory; dev servers get a free port and their output streams live.
- **Live preview** - embedded iframe pointed at the actual dev server, with desktop/tablet/mobile viewports, reload, fullscreen, and a same-origin proxy fallback.
- **AI assistant** - provider/model selection, streamed replies, active file sent as context. API keys are encrypted at rest (AES-256-GCM) and never returned to the browser.
- **Projects** - empty fresh workspaces, create/rename/delete, activity log.

## Stack

Next.js 15 · React 19 · TypeScript · Tailwind CSS 4 · Framer Motion · GSAP · Lenis · Monaco Editor · xterm.js · Zustand · Prisma (SQLite for local, Postgres-ready) · node-pty · Lucide icons

## Run locally

```bash
npm install
cp .env.example .env
npx prisma db push
node server.mjs          # http://localhost:3000
# or: npm run dev
```

The terminal needs `node-pty` (built at install time) and a POSIX shell (`/bin/bash`).

## Notes

- `.env` and the database are not committed.
- HAROUTER is available as an AI provider; add your own key in Settings.
- Multi-user access needs an authentication layer before deployment - the data model already has a `User`.
