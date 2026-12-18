// Every reader sees dates in the author's zone (decisions.md D6)
const TIME_ZONE = 'America/New_York';

const formatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TIME_ZONE,
});

export function formatDate(iso) {
  return formatter.format(new Date(iso));
}
