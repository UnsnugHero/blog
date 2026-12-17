# Decisions

Technology decisions and trade-offs for unsnug.blog. Each entry says what was decided, why, and what it costs. When a decision changes, don't delete the entry: mark it **Superseded** and link the entry that replaces it.

Status values: **Accepted** (in effect, built or being built), **Planned** (decided, not built yet), **Superseded**.

Entries D1–D13 were recorded together on 2026-12-15. They collect decisions made earlier in the project.

---

## D1. Server-rendered pages with EJS, not an SPA

**Status:** Accepted

**Decision:** Express renders complete HTML pages with EJS templates. There is no client-side framework and no JSON API. Route handlers call `db.js` directly and pass a data object to `res.render`. Writes use plain HTML forms with Post/Redirect/Get.

**Why:** It's a reading site with one author. Server-rendered HTML shows quickly, works without JavaScript, and makes SEO and link previews (Open Graph) work with no extra effort. There's no build step, no bundle and no client state to keep in sync.

**Trade-offs:** Every navigation is a full page load. Interactive features (for example a live Markdown preview in the editor) need small, hand-written scripts or a server round trip. The developer's background is SPAs, so this approach is new to them.

**Consequence:** We design **routes**, not an API. Each route is defined by its method, path, auth, inputs and validation, and its outcome: a template with its data, a redirect, or a 404. The data each template receives is the contract between the route waves and the frontend waves.

---

## D2. Node, Express 5 and ES modules

**Status:** Accepted

**Decision:** Node with Express 5, using ES modules (`"type": "module"`). Code that needs a file path builds `__dirname` with `fileURLToPath(import.meta.url)` and uses absolute paths for `data/`, `views/` and `public/`.

**Why:**
- ESM is the current standard for Node modules.
- Absolute paths keep the app working whatever directory pm2 or cron start it from.

**Trade-offs:**
- Many tutorials still target Express 4. Express 5 changed route path syntax (wildcards must be named) and leaves `req.body` undefined until a body parser runs.
- There's no `__dirname` built in.

---

## D3. SQLite through better-sqlite3, with all access in `db.js`

**Status:** Accepted

**Decision:** One SQLite file at `data/blog.db`, opened with better-sqlite3 in WAL mode. `db.js` owns every query, as prepared statements compiled once at load and exposed as named functions. Each statement sits directly above the function that uses it. If the file grows too large, it can be split (connection, statements, functions). Nothing else imports the database handle. The schema is created when the table doesn't exist yet, and the file is stamped with a schema version (`PRAGMA user_version`). On startup, a database file with a different version makes `db.js` throw an error telling you to delete it, instead of running against an old schema.

**Why:**
- A single-author blog has tiny write volume, so SQLite is enough.
- There's no database server to run, secure or pay for.
- better-sqlite3 is synchronous, which keeps route handlers simple.

**Trade-offs:**
- There's no migration system yet: a schema change means deleting the database file. That's only acceptable while no real essays exist. Migrations are planned before go-live (D15).
- The app can only run as one process on one machine.
- Backups need care; see D12.

---

## D4. The essay schema and what publishing means

**Status:** Accepted (the `slug` column was dropped in Wave 2, D7). The `edited_at` behaviour is Planned until the admin routes exist.

**Decision:** `essays(id, title, body, status, created_at, published_at, edited_at)`, where `status` is `draft` or `published` (enforced by a CHECK constraint).
- `published_at` is set when an essay is first published. Unpublishing and publishing again keeps the original date, so the essay keeps its place in the list.
- `edited_at` is set only when an already-published essay is saved, not when a draft is edited.
- Public queries always filter on `status = 'published'`. `getEssayById` doesn't filter and is for admin use only.

**Why:**
- Drafts must never leak to visitors.
- Readers care about when an essay was published and whether it changed afterwards, not about how drafts were edited.

---

## D5. Markdown bodies, rendered with marked and sanitized with sanitize-html

**Status:** Planned

**Decision:** Essay bodies are stored as Markdown. At render time they're converted with `marked` and then cleaned with `sanitize-html`. Templates use `<%- %>` (unescaped output) only for that sanitized HTML. Everything else uses `<%= %>` (escaped).

**Why:**
- Markdown is pleasant to write, even on a phone.
- Storing the source rather than HTML keeps the original text and lets the rendering change later.
- Sanitizing is a safety net even with one trusted author: a pasted snippet or a compromised session shouldn't be able to put a script on the public site.

**Trade-offs:** Rendering on every request is wasted work. At this traffic it doesn't matter; caching the rendered HTML can come later if it ever does.

---

## D6. Dates as UTC ISO strings, set in JavaScript

**Status:** Accepted

**Decision:** Timestamps are stored as UTC ISO 8601 strings in TEXT columns. They're produced by `new Date().toISOString()` in JavaScript and passed into queries, not SQL defaults. They're formatted for display at render time.

**Why:**
- ISO strings sort correctly as text and are readable in the database.
- Producing them in one place, in JS, keeps the format consistent.
- Converting to local time is a display concern.

**Trade-offs:** The display formatting has to choose a time zone deliberately. The server runs in UTC, not the author's zone.

---

## D7. Essay URLs are ID plus slug, and the slug is never stored

**Status:** Accepted for the data layer (no `slug` column, `lib/slug.js`). The redirect is Planned for the routes in Wave 3.

**Decision:** Essay URLs look like `/essays/42/why-i-like-rain`.
- The route finds the essay by its `id` alone. The slug part only makes the URL readable.
- The slug isn't stored. It's generated from the current title whenever a link is built. The generator:
  - converts accents to plain letters
  - lowercases
  - splits the title into words at anything that isn't a letter or digit
  - keeps the first 5 words, joined with hyphens (`Why I Like Rain On Tuesday Mornings` becomes `why-i-like-rain-on`)
  - falls back to `untitled` for an empty result, such as a title with no Latin letters or digits
- `essayPath(essay)` in `lib/slug.js` is the only place the URL format is built.
- The `id` column keeps `AUTOINCREMENT`, so a deleted essay's ID, and with it its URL, is never given to a new essay.
- If the slug in a request doesn't match the current one (an old title, a typo, or a missing slug as in `/essays/42`), the route answers with a `301` redirect to the current URL.

**Why:**
- The title can change at any time, even after publishing, and the URL follows it.
- Every link ever shared keeps working, because the ID never changes and the redirect fixes the rest.
- It's simpler than storing slugs: no `UNIQUE` column, no collision suffixes (`-2`), no history table of old slugs.

**Trade-offs:**
- URLs carry a number.
- Sequential IDs show roughly how many essays exist, drafts included. A short random ID could replace the number later if that matters.
- The 5-word cap truncates the slugs of long titles. The ID identifies the essay, so the slug only has to hint at it.
- There's no character limit: very long words make long URLs. Titles are kept sensible by the author instead.
- Each slug variant is a different URL for the same page. The 301 redirect and, in Wave 6, a canonical link tag keep search engines pointed at one URL.

**Replaces:** an earlier plan to store a slug made once at creation and never change it. That plan left URLs that no longer matched a retitled essay.

---

## D8. Single-admin authentication

**Status:** Planned

**Decision:**
- **Password:** one admin password, stored as a bcrypt hash in `.env` alongside `SESSION_SECRET` and loaded with dotenv. The app refuses to start if either is missing.
- **Session:** `cookie-session`, with cookies set `httpOnly`, `sameSite: 'strict'`, and `secure` in production.
- **Protection:** `requireAdmin` middleware on every write route, including POST handlers, not just the pages that show forms.
- **Login:** `POST /login` is rate-limited.

**Why:**
- With one author there are no user accounts to manage, so a users table, registration and password reset would be pure overhead.
- Cookie-based sessions fit server-rendered forms.
- `sameSite: 'strict'` blocks cross-site form posts, so no separate CSRF token is needed.

**Trade-offs:**
- Changing the password means generating a new hash and restarting the app.
- With cookie-session the session lives in the cookie itself, so a stolen cookie stays valid until `SESSION_SECRET` is rotated. Rotating it logs everyone out, which is acceptable with a single user.

---

## D9. Hosting on a single VM behind NGINX

**Status:** Accepted (binding to 127.0.0.1 is Planned for the `server.js` skeleton)

**Decision:**
- One DigitalOcean VM.
- NGINX terminates HTTPS (certbot) and proxies to the app on `127.0.0.1:3000`, passing `Host`, `X-Forwarded-For` and `X-Forwarded-Proto`.
- ufw allows only SSH, 80 and 443.
- pm2 runs the app as `app` from `ecosystem.config.cjs`, without `--watch`.
- Express sets `trust proxy` to `1`.
- The app binds to `127.0.0.1`.

**Why:**
- It's cheap and simple to understand.
- NGINX handles TLS, so the app doesn't have to.
- `trust proxy` makes `req.secure` and `req.ip` correct behind NGINX. Secure cookies and rate limiting depend on that.
- Binding to localhost backs up the firewall.

**Trade-offs:**
- The VM is a single point of failure.
- OS updates, certificate renewal and backups are our job.

---

## D10. Deploying by pulling `main` from cron

**Status:** Accepted

**Decision:** Cron runs `github.sh` every 2 minutes, wrapped in `flock -n`, and logs through `logger -t github.sh` (read with `journalctl -t github.sh`). The script:
1. runs `git pull --ff-only`
2. runs `npm ci --omit=dev` only if a package file changed
3. restarts pm2 only if the commit changed

**Why:** There's no CI service or deploy credentials to manage, and pushing to `main` is the whole release process.

**Trade-offs, and the rules that follow from them:**
- Anything merged to `main` is live within about 2 minutes. Work happens on branches and merges only when a wave works locally.
- Admin or write routes never reach `main` before auth is merged with them.
- `main` must never be rewritten or force-pushed.
- Runtime dependencies belong in `dependencies`, and `package-lock.json` is committed with every `package.json` change.
- If install or restart fails after a successful pull, the next cron run sees no new commit and doesn't retry. Check the journal after deploys.

---

## D11. The production database is never seeded

**Status:** Accepted (the seed script's guard is Planned; see Wave 1)

**Decision:** `.env` and `data/` are gitignored. The VM's database starts empty, and only real essays are ever written to it. `scripts/seed.js` is for local development and must refuse to run when `NODE_ENV=production`.

**Why:** Fake essays must never appear on the public site, and a seed run would show them as soon as the public routes exist.

---

## D12. Backups with `sqlite3 .backup`

**Status:** Planned

**Decision:**
- Back up with `sqlite3 .backup`, never a plain file copy.
- Run it from cron, keep the last N copies, and also copy them off the VM.
- Test a restore at least once.

**Why:** In WAL mode, a plain copy of a database that's in use can be inconsistent. `.backup` takes a consistent snapshot. A backup that never leaves the VM doesn't survive losing the VM.

---

## D13. Spec-driven development in waves

**Status:** Superseded by D14 (2026-12-17)

**Decision:** Work runs in waves, tracked in the checklist artifact:
1. close out foundations
2. database spec
3. route spec
4. implement routes with bare templates
5. design in Claude Design
6. frontend specs
7. frontend build
8. harden and go live with auth
9. backups

Each wave's spec is written with Claude before any code, Claude implements from the spec, and spec changes come before code changes. CLAUDE.md describes the full flow.

**Why:**
- Each wave hands the next a fixed contract: the database layer for routes, template data for design, designs for the frontend.
- Specs record intent that code alone doesn't.

**Trade-offs:** Writing the specs takes time up front. Specs only stay useful if they're kept in step with the code.

---

## D14. Architect and coder, step by step through the waves

**Status:** Accepted (2026-12-17)

**Decision:** The developer is the architect and Claude is the coder. Work runs in waves, tracked in the checklist artifact:
1. close out foundations
2. database layer
3. routes, with bare templates
4. design in Claude Design
5. frontend
6. harden and go live with auth
7. backups

For each step, we first agree on the architecture and decisions. Claude proposes options and trade-offs, and the developer decides. Claude then writes the code, and the developer reviews it. Decisions that matter beyond one step are recorded here. CLAUDE.md describes the flow.

**Why:**
- The developer keeps the design decisions without writing and maintaining a full spec document for every wave.
- Reviewing code against decisions that were agreed out loud is quicker than keeping specs in step with the code.

**Trade-offs:** Intent lives in this file, commit messages and the code, not in specs. Small decisions that never reach this file can get lost.

---

## D15. Hand-rolled migrations before go-live

**Status:** Planned (Wave 6, before the production `.env` and the auth merge)

**Decision:** Replace the version check's "delete it and restart" error with a small migration runner:
- **Migrations** are numbered `.sql` files in `migrations/` (`001-create-essays.sql`, `002-...`). Each one moves the schema forward by one version, and none is edited after it has run on the VM.
- **The runner** lives in `db.js`, about 20 lines. On startup it reads `PRAGMA user_version`, then runs each migration numbered higher than that, in order. Each migration runs in its own transaction, and the version is set to its number inside the same transaction.
- **Migration 001** is the current schema, so a brand-new database is built by running every migration from 001.
- **No library.** Every step stays visible.

**Why:**
- Once real essays live on the VM, deleting the database to change its schema isn't an option.
- Building it by hand teaches how migrations work, which is useful for full-stack work beyond this project.

**Trade-offs:**
- **Migrations only go forward.** There's no undo: a mistake is fixed with a new migration, or by restoring a backup (D12).
- **Some SQLite changes mean rebuilding the table.** Dropping a constrained column, for example, means creating a new table, copying the rows across and renaming it. The runner doesn't hide that.
- **Building it before Wave 6** means the go-live schema is already under migrations, so it never has to be converted after real data exists.

---

## D16. The query functions in `db.js`

**Status:** Accepted

**Decision:**
- **Public, published essays only:**
  - `getPublishedEssays({ limit, offset })` returns `id`, `title`, `published_at` and `edited_at`, newest `published_at` first. No bodies.
  - `countPublishedEssays()`
  - `getPublishedEssayById(id)`
- **Admin, any status:**
  - `getAllEssays({ limit, offset })`, newest `created_at` first, without bodies
  - `countAllEssays()`
  - `getEssayById(id)`
  - `createEssay({ title, body, status })` sets its own timestamps and returns the new ID.
  - `updateEssay(id, { title, body })` sets `edited_at` only if the essay is published (D4).
  - `publishEssay(id)` sets `published_at` only on the first publish (D4).
  - `unpublishEssay(id)`
  - `deleteEssay(id)` deletes permanently.
- **Conventions:**
  - **Paging:** `limit` and `offset` are optional. Leaving them out returns every row.
  - **Timestamps:** every write takes an optional `now` (an ISO string) so tests can pin dates. It defaults to the current time.
  - **Not found:** a missing essay returns `undefined` from reads and `false` from writes. Nothing throws.
  - **IDs:** functions take integers. The routes parse and validate IDs from the URL.
- **Index:** an index on `essays(status, published_at)` lets the homepage query read published essays already in date order.

**Why:**
- **Lifetime growth:** a lifetime of essays is a few thousand rows. That's trivial for SQLite, but too many for one page. Paging support in the data layer lets the routes and design decide page size (Waves 3–5) without another database change.
- **No bodies in the homepage list:** it only shows titles and dates, so the query leaves bodies out. An excerpt can be added later.
- **Keeping the first publish date:** re-publishing a fixed essay shouldn't move it to the top as if it were new.
- **Permanent delete:** it's simpler than a soft delete. The admin delete button asks for confirmation, and backups (D12) are the safety net.

**Trade-offs:**
- `LIMIT`/`OFFSET` paging gets slower on very deep pages, but not at this scale.
- A deleted essay can only come back from a backup.
- The admin list mixes drafts and published essays in one order, so drafts aren't grouped.

---

## D17. Tests with Node's built-in runner and an in-memory database

**Status:** Accepted

**Decision:**
- **Runner:** tests use `node:test` and `node:assert`, with no test dependencies. `npm test` runs `node --test`.
- **Location:** tests live in `test/` (`test/db.test.js`, `test/slug.test.js`).
- **Test database:** `db.js` reads its path from `DB_PATH`, defaulting to `data/blog.db`. Tests set `DB_PATH=:memory:`, so they never touch a real database file. `data/` is created only for a file path.
- **Isolation:** `node --test` runs each file in its own process, so each file gets a fresh database. Tests within a file create the essays they need.
- **Scope in Wave 2:** the database rules (D4, D16), the schema version check, ID reuse, and the slug rules (D7). Route tests with `supertest` come in Wave 3.

**Why:**
- **No extra tooling:** it's the simplest setup that runs in Node with nothing to install or configure.
- **No test residue:** in-memory databases leave nothing behind and can't damage local data.
- **Familiar shape:** the `describe`/`test`/`assert` style matches the Jasmine-style tests the developer already knows.

**Trade-offs:**
- **Fewer features:** `node:test` has fewer conveniences than Jest or Vitest (snapshot testing, for example). This project doesn't need them.
- **Not the production setup:** an in-memory database doesn't exercise WAL mode or file handling, so the seed script and a manual run still cover the real file path.
