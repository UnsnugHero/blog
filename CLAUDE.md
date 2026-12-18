# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A small personal blog (essays) built with Express 5 and SQLite (`better-sqlite3`), written as ES modules (`"type": "module"`). Pages are server-rendered with EJS. The public site (home list, essay pages, About, 404) is built; login and admin routes are still to come (on the `admin` branch, decisions.md D20).

## Commands

- Install: `npm install`
- Run locally: `npm start` (http://localhost:3000; set `PORT` to use another port)
- Seed sample data: `node scripts/seed.js`. It inserts three essays and prints checks of the query functions. It is not idempotent: a second run inserts the essays again as duplicates, so delete `data/blog.db` first to re-seed.
- Test: `npm test` (`node --test`, files in `test/`). Tests set `DB_PATH=:memory:` before importing `db.js`; each test file runs in its own process with a fresh database (decisions.md D17). There is no linter or build step.

## Architecture

- **`app.js`** builds and exports the Express app (EJS views from `views/`, `trust proxy` set to 1 for NGINX, routes, 404 catch-all) and never listens. **`server.js`** only imports it and listens on `127.0.0.1` at `PORT` (default 3000), so tests can run the app on a random port (decisions.md D2, D9). Absolute paths use `import.meta.dirname`. There is no `public/` folder yet: add it and `express.static` with the first static file.
- **`routes/public.js`** is an Express Router with the public pages (decisions.md D18): `GET /` (20 per page, `?page=N`, empty state) `GET /essays/:id[/:slug]` (published only; a wrong or missing slug gets a 301 to `essayPath`) and `GET /about` (`content/about.md`, rendered with `renderMarkdown` once at startup, so edits need a restart). Anything they don't handle falls through to the 404 in `app.js`.
- **Routes prepare display-ready data** (decisions.md D21): templates get values like `{ title, date: { iso, text }, html }` and contain no logic. Dates come from `formatDate` in `lib/dates.js` (America/New_York, `17 December 2026`, decisions.md D6), shown in `<time datetime>`. Markdown goes through `renderMarkdown` in `lib/markdown.js` (marked, then sanitize-html defaults, decisions.md D5); `<%- %>` is used only for its output.
- **`db.js`** owns all database access. Importing it opens the database at `DB_PATH` (default `data/blog.db`, creating `data/` if needed), turns on WAL mode, and creates the `essays` table if it's missing, stamping the file with `PRAGMA user_version`. There is no migration system: on a version mismatch `db.js` throws and the old database file must be deleted (bump `SCHEMA_VERSION` with any schema change). Queries are prepared statements made once at module load, each declared directly above the exported function that uses it (`const getEssayByIdStmt = db.prepare(...)`), exposed as named functions (decisions.md D16): public `getPublishedEssays`, `countPublishedEssays`, `getPublishedEssayById`; admin `getAllEssays`, `countAllEssays`, `getEssayById`, `createEssay`, `updateEssay`, `publishEssay`, `unpublishEssay`, `deleteEssay`. Lists take optional `{ limit, offset }` and leave out `body`; writes take an optional `now` and return `true`/`false` (`createEssay` returns the new id). Add new queries the same way rather than calling `db` from elsewhere.
- **`essays` table**: `status` is `'draft'` or `'published'` (CHECK constraint). Timestamps are ISO-8601 strings in TEXT columns (`created_at`, `published_at`, `edited_at`). Public-facing queries must filter on `status = 'published'` so drafts never leak. `getEssayById` does not filter, so it is for admin use only.
- **Essay URLs** are `/essays/:id/:slug` (decisions.md D7). The slug is never stored: `lib/slug.js` builds it from the current title (`slugify`, first 5 words), and `essayPath(essay)` is the only place the URL is built. Look essays up by `id`.

## Deployment

Pushing to `main` deploys to production. On the server, the app lives in `/var/www/app` and runs under pm2 as `app` (`ecosystem.config.cjs`). `github.sh` runs from cron about every two minutes: it does `git pull --ff-only origin main`, runs `npm ci --omit=dev` only when `package.json` or `package-lock.json` changed, then `pm2 restart app`. Consequences:

- Anything committed to `main` is live within minutes, so don't push work in progress there.
- History on the server must fast-forward: never rewrite or force-push `main`.
- Runtime dependencies must be in `dependencies`, not `devDependencies`.
- The production database is `data/blog.db` on the server (gitignored) and survives deploys.

# Development

The developer is the architect and Claude is the coder. Work follows the waves in the checklist artifact, one step at a time:

- For each step, the developer and Claude first agree on the architecture and decisions: Claude proposes options and trade-offs, and the developer decides
- Claude writes code only once those decisions are agreed
- The developer reviews the code, and Claude makes the requested changes
- A step is finished when the developer says so
- Technology decisions and trade-offs are recorded in docs/decisions.md
- Code comments are one line: a pithy comment, followed by the decision it comes from if needed (e.g. `// Never seed prod (decisions.md D11)`)
- Tests never reference docs/decisions.md: test files, `describe` blocks and test names describe only the behaviour being checked (e.g. `keeps only the first 5 words`, not `follows the D7 rules`)
