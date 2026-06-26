# Atlas — CBSE Class 12 Commerce Study Companion

A calm, premium, **local-first** study app for one student's board run. Atlas answers
one question perfectly every day: *“What should I do right now?”* — and backs it with a
study engine, spaced-repetition learning tools, and an AI tutor/coach.

Built for **iPad + laptop**, no login, installable as a **PWA**, works offline for
everything except the AI features (which need internet by nature).

## Highlights

- **Today** — one clear primary mission chosen by the study engine, plus optional picks.
- **Smart Study Engine** — time budgeting, gap-×-weightage-×-difficulty prioritisation,
  daily missions, backlog recovery, marks prediction, momentum & subject health.
- **Real CBSE 2025-26 syllabus** for all five subjects (Accountancy, Business Studies,
  Economics, English Core, Applied Maths) with NCERT / DK Goel / Sandeep Garg chapter
  mapping and curated (always-valid) resource links.
- **Learning tools** — flashcards with SM-2 spaced repetition, board-level quizzes,
  full mock papers with model answers.
- **AI system** — context-aware tutor/doubt-solver, adaptive coach, flashcard / quiz /
  mock-paper generators. Vendor-abstracted (`AIProvider`), ships a Claude adapter.
- **Analytics** — predicted score vs target, momentum, weak-topic detection, weekly
  editorial report, burnout alerts.
- **Experience** — command palette (⌘K), keyboard shortcuts, fluid motion, glassmorphism,
  reduced-motion support, accessibility-first.

## Tech

React 18 · Vite · TypeScript · Tailwind · Radix · Framer Motion · Dexie (IndexedDB) ·
Zustand · cmdk · KaTeX · Recharts · vite-plugin-pwa.

## Run

```bash
npm install
npm run dev        # development
npm run build      # production build (dist/)
npm run preview    # preview the build
npm run typecheck  # tsc --noEmit
```

## Connecting AI

AI features use **your own Anthropic API key**, entered in **Settings**. The key is stored
only on your device (IndexedDB) and sent directly to Anthropic — never to any server.
Get a key at https://console.anthropic.com/settings/keys. Everything non-AI works without it.

## Data & privacy

All progress, flashcards, chat and settings live in your browser's IndexedDB. Export a
JSON backup or reset everything from **Settings → Your data**. Nothing is uploaded.
