import { essayPath } from '../lib/slug.js';

// Never seed prod; check before db.js loads, as importing it opens the DB (decisions.md D11)
if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed: NODE_ENV is "production".');
  process.exit(1);
}

const { createEssay, publishEssay, getPublishedEssays, getPublishedEssayById } = await import('../db.js');

// Helper: an ISO timestamp N days in the past
const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

const fakeEssays = [
  {
    title: 'Why I Like Rain',
    body: '# Rain\n\nI like the **sound** of it on the roof.\n\n- It is calming\n- It is cozy\n\n> A quote, to test blockquote styling.',
    createdDaysAgo: 10,
    publishedDaysAgo: 9,
  },
  {
    title: 'Notes on Learning Node',
    body: 'Coming from Angular, the server side feels *different*.\n\nHere is a [link](https://nodejs.org) to test links.',
    createdDaysAgo: 3,
    publishedDaysAgo: 2,
  },
  {
    title: 'An Unfinished Thought',
    body: 'This one is still a draft and should never appear publicly.',
    createdDaysAgo: 1,
    publishedDaysAgo: null,
  },
];

// Created as drafts, then published later, like real essays
const [rainId, , draftId] = fakeEssays.map(({ title, body, createdDaysAgo, publishedDaysAgo }) => {
  const id = createEssay({ title, body }, daysAgo(createdDaysAgo));
  if (publishedDaysAgo !== null) publishEssay(id, daysAgo(publishedDaysAgo));
  return id;
});

console.log('Published essays (expect 2, newest first):');
console.log(getPublishedEssays().map((e) => `${essayPath(e)} | ${e.published_at}`));

console.log('\nPublished lookup by id (expect a title):');
console.log(getPublishedEssayById(rainId)?.title);

console.log('\nDraft lookup by id (expect undefined):');
console.log(getPublishedEssayById(draftId));
