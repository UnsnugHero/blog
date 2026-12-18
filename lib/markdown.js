import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

// Markdown to HTML, then strip anything outside sanitize-html's default allowlist (decisions.md D5)
export function renderMarkdown(body) {
  return sanitizeHtml(marked.parse(String(body ?? '')));
}
