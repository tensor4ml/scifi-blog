import { Marked } from '../vendor/marked.esm.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DEFAULT_ORIGIN = 'https://scifi.lalasola.com';

export function renderMarkdown(markdown, revision, siteOrigin) {
  const origin = siteOrigin || (typeof window !== 'undefined' && window.location?.origin) || DEFAULT_ORIGIN;
  const parser = new Marked({renderer: {
    html() { return ''; },
    link({href, tokens}) {
      const label = this.parser.parseInline(tokens);
      try {
        const url = new URL(href, origin);
        if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) return label;
        return `<a href="${escape(url.href)}" rel="noopener noreferrer">${label}</a>`;
      } catch { return label; }
    },
    image({href, text}) {
      try {
        const base = new URL(`/content/${encodeURIComponent(revision)}/`, origin);
        const url = new URL(href, base);
        if (url.origin !== base.origin || !url.pathname.startsWith(`${base.pathname}media/`)) return escape(text);
        return `<img loading="lazy" src="${escape(url.pathname)}" alt="${escape(text)}">`;
      } catch { return escape(text); }
    }
  }});
  return parser.parse(markdown);
}
