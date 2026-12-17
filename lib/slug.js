const MAX_WORDS = 5;

// Builds a URL slug from a title; never stored, so it always follows the current title (decisions.md D7)
export function slugify(title) {
  const words = String(title ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // drop accents split off by NFKD: "é" -> "e"
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, MAX_WORDS);

  return words.join('-') || 'untitled';
}

// The one place the essay URL format lives (decisions.md D7)
export function essayPath(essay) {
  return `/essays/${essay.id}/${slugify(essay.title)}`;
}
