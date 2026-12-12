import { Marked } from '../vendor/marked.esm.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function renderMarkdown(markdown, revision) {
  const parser = new Marked({renderer: {
    html() { return ''; },
    link({href, tokens}) {
      const label = this.parser.parseInline(tokens);
      try {
        const url = new URL(href, window.location.origin);
        if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) return label;
        return `<a href="${escape(url.href)}" rel="noopener noreferrer">${label}</a>`;
      } catch { return label; }
    },
    image({href, text}) {
      try {
        const base = new URL(`/content/${encodeURIComponent(revision)}/`, window.location.origin);
        const url = new URL(href, base);
        if (url.origin !== base.origin || !url.pathname.startsWith(`${base.pathname}media/`)) return escape(text);
        return `<img loading="lazy" src="${escape(url.href)}" alt="${escape(text)}">`;
      } catch { return escape(text); }
    }
  }});
  return parser.parse(markdown);
}
