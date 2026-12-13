import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMarkdown } from '../site/assets/js/markdown.js';
import { buildPageMeta } from '../site/assets/js/seo-06.mjs';
import { renderHome, renderArticle } from '../site/assets/js/views-07.mjs';
import { renderHead, renderDocument } from '../scripts/render_pages.mjs';

const templatePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site/index.html');
const templateHtml = fs.readFileSync(templatePath, 'utf-8');

test('renderMarkdown blocks raw HTML, unsafe links, and outside media while using root-relative image paths', () => {
  const md = [
    '<script>alert(1)</script>',
    '[bad](javascript:alert(1))',
    '[ok](https://example.com/a?x=1&y=2)',
    '![outside](../secret.png)',
    '![remote](https://other.test/a.png)',
    '![inside](media/cover.webp)',
  ].join('\n\n');

  const html = renderMarkdown(md, 'rev07', 'https://scifi.lalasola.com');
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('javascript:'));
  assert.ok(html.includes('href="https://example.com/a?x=1&amp;y=2"'));
  assert.ok(!html.includes('secret.png'));
  assert.ok(!html.includes('other.test'));
  assert.ok(html.includes('src="/content/rev07/media/cover.webp"'));
});

test('renderHead and renderDocument escape quotes, closing script tags, and prevent duplicate meta tags', () => {
  const post = {
    slug: 'quote-test',
    title: '제목 "따옴표" & </script><script>alert(1)</script>',
    category: 'review',
    publishedAt: '2026-12-13',
    summary: '요약 "인용" <tag>',
    tags: ['테스트'],
  };
  const meta = buildPageMeta({ pathname: '/posts/quote-test/', data: { posts: [post] }, post });
  const head = renderHead(meta);
  assert.ok(!head.includes('</script><script>'));

  const ldMatch = head.match(/<script id="scifi-ld-json" type="application\/ld\+json">(.*?)<\/script>/);
  assert.ok(ldMatch);
  const parsedLd = JSON.parse(ldMatch[1]);
  assert.equal(parsedLd.headline, post.title);
  assert.equal(parsedLd.image[0], 'https://scifi.lalasola.com/assets/images/planet-03.webp');

  const doc = renderDocument({
    templateHtml,
    pageKind: 'article',
    revision: 'rev07',
    meta,
    mainHtml: renderArticle(post, '<p>본문</p>'),
  });
  assert.equal(doc.match(/<title>/g)?.length, 1);
  assert.equal(doc.match(/rel="canonical"/g)?.length, 1);
  assert.ok(doc.includes('google-site-verification'));
  assert.ok(doc.includes('<time datetime="2026-12-13">2026.12.13</time>'));
});

test('renderHome handles 0, 10, and 11 posts with pagination controls only for 11+', () => {
  const emptyHtml = renderHome({ posts: [], home: { coverStory: null, recommendations: [], shelves: [] } });
  assert.ok(emptyHtml.includes('등록된 글이 없습니다.'));
  assert.ok(!emptyHtml.includes('class="pages"'));

  const tenPosts = Array.from({ length: 10 }, (_, i) => ({
    slug: `p-${i}`,
    title: `글 ${i}`,
    category: 'review',
    publishedAt: '2026-12-13',
    summary: '요약',
  }));
  const tenHtml = renderHome({ posts: tenPosts, home: { coverStory: null, recommendations: [], shelves: [] } });
  assert.ok(!tenHtml.includes('class="pages"'));

  const elevenPosts = [
    ...tenPosts,
    { slug: 'p-10', title: '글 10', category: 'review', publishedAt: '2026-12-13', summary: '요약' },
  ];
  const elevenHtml = renderHome({ posts: elevenPosts, home: { coverStory: null, recommendations: [], shelves: [] } });
  assert.ok(elevenHtml.includes('class="pages"'));
  assert.ok(elevenHtml.includes('aria-current="page"'));
});
