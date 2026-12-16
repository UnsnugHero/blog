# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A small personal blog (essays) built with Express 5 and SQLite (`better-sqlite3`), written as ES modules (`"type": "module"`). It is early-stage: `server.js` is still a hello-world stub on port 3000, and the data layer in `db.js` is ahead of it. `ejs` (templating) and `ws` (WebSockets) are installed but not used yet.

## Commands

- Install: `npm install`
- Run locally: `node server.js` (http://localhost:3000)
- Seed sample data: `node scripts/seed.js`. It inserts three essays and prints checks of the query functions. It is not idempotent: a second run fails on the `UNIQUE` slug constraint, so delete `data/blog.db` first to re-seed.
- There is no test suite, linter or build step (`npm test` is the npm placeholder and exits 1).

## Architecture

- **`db.js`** owns all database access. Importing it opens `data/blog.db` (creating `data/` if needed), turns on WAL mode, and runs `CREATE TABLE IF NOT EXISTS` for the schema. There is no migration system, so schema changes to an existing table must be applied by hand. Queries are prepared statements made once at module load and exposed as named functions (`createEssay`, `getPublishedEssayBySlug`, `getEssayById`, `getPublishedEssays`). Add new queries the same way rather than calling `db` from elsewhere.
- **`essays` table**: `status` is `'draft'` or `'published'` (CHECK constraint). Timestamps are ISO-8601 strings in TEXT columns (`created_at`, `published_at`, `edited_at`). Public-facing queries must filter on `status = 'published'` so drafts never leak. `getEssayById` does not filter, so it is for admin use only.
- Essay `body` is Markdown (see the seed data), so rendering will need a Markdown step.

## Deployment

Pushing to `main` deploys to production. On the server, the app lives in `/var/www/app` and runs under pm2 as `app` (`ecosystem.config.cjs`). `github.sh` runs from cron about every two minutes: it does `git pull --ff-only origin main`, runs `npm ci --omit=dev` only when `package.json` or `package-lock.json` changed, then `pm2 restart app`. Consequences:

- Anything committed to `main` is live within minutes, so don't push work in progress there.
- History on the server must fast-forward: never rewrite or force-push `main`.
- Runtime dependencies must be in `dependencies`, not `devDependencies`.
- The production database is `data/blog.db` on the server (gitignored) and survives deploys.

# Development

Development on this project will take a spec-driven approach. The developer will write the spec with the assistance of Claude based on a checklist artifact that was made to structure the waves of development. The spec is influenced by this checklist, and the spec is used iteratively to write code.

The typical spec-driven development flow will be structured as follows:

- If no spec exists for a given wave, the spec is written iteratively with Claude
- The developer will prompt Claude to develop code for a given spec
- The developer will review the code generated for a given spec, and if revisions are needed, the spec is first updated if needed, and then the code follows
- Iterations repeat until a singular spec is called finished by the developer
- Technology decisions and trade-offs are recorded in a docs/decisions.md file
- Code comments are one line: a pithy comment, followed by the spec or decision it comes from if needed (e.g. `// Never seed prod (decisions.md D11)`)
