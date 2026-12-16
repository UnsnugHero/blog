// Never seed the production database (see docs/decisions.md, D11).
// This check must run before db.js loads: importing db.js opens the database
// file and creates the table. Static imports run before any code in this file,
// so db.js is loaded with a dynamic import() after the check instead.
if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed: NODE_ENV is "production".');
  process.exit(1);
}

const { createEssay, getPublishedEssays, getPublishedEssayBySlug } = await import('../db.js');

// Helper: an ISO timestamp N days in the past
const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

const fakeEssays = [
  {
    title: 'Why I Like Rain',
    slug: 'why-i-like-rain',
    body: '# Rain\n\nI like the **sound** of it on the roof.\n\n- It is calming\n- It is cozy\n\n> A quote, to test blockquote styling.',
    status: 'published',
    created_at: daysAgo(10),
    published_at: daysAgo(9),
  },
  {
    title: 'Notes on Learning Node',
    slug: 'notes-on-learning-node',
    body: 'Coming from Angular, the server side feels *different*.\n\nHere is a [link](https://nodejs.org) to test links.',
    status: 'published',
    created_at: daysAgo(3),
    published_at: daysAgo(2),
  },
  {
    title: 'An Unfinished Thought',
    slug: 'an-unfinished-thought',
    body: 'This one is still a draft and should never appear publicly.',
    status: 'draft',
    created_at: daysAgo(1),
    published_at: null,
  },
];

for (const essay of fakeEssays) {
  createEssay(essay);
}

console.log('Published essays (expect 2, newest first):');
console.log(getPublishedEssays().map((e) => `${e.slug} | ${e.published_at}`));

console.log('\nPublished lookup (expect an object):');
console.log(getPublishedEssayBySlug('why-i-like-rain')?.title);

console.log('\nDraft lookup (expect undefined):');
console.log(getPublishedEssayBySlug('an-unfinished-thought'));