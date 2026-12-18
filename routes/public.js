import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import { getPublishedEssays, countPublishedEssays, getPublishedEssayById } from '../db.js';
import { essayPath, slugify } from '../lib/slug.js';
import { renderMarkdown } from '../lib/markdown.js';
import { formatDate } from '../lib/dates.js';

const router = Router();

// Essays per home page (decisions.md D18)
const PAGE_SIZE = 20;

// A date for templates: exact UTC moment plus the display text (decisions.md D6)
const dateView = (iso) => (iso ? { iso, text: formatDate(iso) } : null);

const pagePath = (page) => (page === 1 ? '/' : `/?page=${page}`);

router.get('/', (req, res, next) => {
  const raw = req.query.page;
  if (raw !== undefined && !/^[1-9]\d*$/.test(raw)) return next();
  const page = raw === undefined ? 1 : Number(raw);

  // An empty site still has page 1, for the empty state
  const lastPage = Math.max(1, Math.ceil(countPublishedEssays() / PAGE_SIZE));
  if (page > lastPage) return next();

  const essays = getPublishedEssays({ limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  res.render('home', {
    essays: essays.map((e) => ({ title: e.title, path: essayPath(e), date: dateView(e.published_at) })),
    newerPath: page > 1 ? pagePath(page - 1) : null,
    olderPath: page < lastPage ? pagePath(page + 1) : null,
  });
});

// Found by id alone; a wrong or missing slug redirects to the current URL (decisions.md D7)
function showEssay(req, res, next) {
  if (!/^\d+$/.test(req.params.id)) return next();
  const essay = getPublishedEssayById(Number(req.params.id));
  if (!essay) return next();
  if (req.params.slug !== slugify(essay.title)) return res.redirect(301, essayPath(essay));

  res.render('essay', {
    title: essay.title,
    date: dateView(essay.published_at),
    updated: dateView(essay.edited_at),
    html: renderMarkdown(essay.body),
  });
}

// Read once at startup; a missing file stops the app from starting
const aboutHtml = renderMarkdown(fs.readFileSync(path.join(import.meta.dirname, '..', 'content', 'about.md'), 'utf8'));

router.get('/about', (req, res) => {
  res.render('about', { html: aboutHtml });
});

router.get('/essays/:id', showEssay);
router.get('/essays/:id/:slug', showEssay);

export default router;
