import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPageMeta, SITE_NAME, DEFAULT_IMAGE_PATH } from '../site/assets/js/seo-06.mjs';

const sampleData = {
  home: { coverStory: 'cover-post' },
  posts: [
    {
      slug: 'cover-post',
      title: '커버 글',
      category: 'essay',
      publishedAt: '2026-12-12',
      summary: '커버 글 요약',
      coverStoryImage: '/content/rev1/media/cover.webp',
    },
    {
      slug: 'paper-menagerie',
      title: '종이 동물원',
      category: 'review',
      publishedAt: '2026-12-13',
      summary: '종이 호랑이 리뷰 요약',
      image: '/content/rev1/media/paper.webp',
      tags: ['켄 리우', '이민자'],
    },
    {
      slug: 'plain-essay',
      title: '이미지 없는 글',
      category: 'essay',
      publishedAt: '2026-12-11',
      summary: '에세이 요약',
    },
  ],
};

test('home page meta includes WebSite JSON-LD and cover image', () => {
  const meta = buildPageMeta({ pathname: '/', data: sampleData });
  assert.equal(meta.title, SITE_NAME);
  assert.equal(meta.canonical, 'https://scifi.lalasola.com/');
  assert.equal(meta.robots, null);
  assert.equal(meta.og.type, 'website');
  assert.equal(meta.og.image, 'https://scifi.lalasola.com/content/rev1/media/cover.webp');
  assert.equal(meta.jsonLd['@type'], 'WebSite');
  assert.equal(meta.jsonLd.inLanguage, 'ko');
});

test('archive page meta strips q and tag from canonical while keeping category', () => {
  const allMeta = buildPageMeta({ pathname: '/archive/', search: '?q=검색어&tag=태그', data: sampleData });
  assert.equal(allMeta.title, `전체 목록 — ${SITE_NAME}`);
  assert.equal(allMeta.canonical, 'https://scifi.lalasola.com/archive/');
  assert.equal(allMeta.jsonLd, null);

  const catMeta = buildPageMeta({ pathname: '/archive/', search: '?category=review&q=test', data: sampleData });
  assert.equal(catMeta.title, `작품 리뷰 — ${SITE_NAME}`);
  assert.equal(catMeta.canonical, 'https://scifi.lalasola.com/archive/?category=review');
});

test('article page meta includes Article JSON-LD and fallback image', () => {
  const withImg = buildPageMeta({
    pathname: '/posts/paper-menagerie/',
    data: sampleData,
    post: sampleData.posts[1],
  });
  assert.equal(withImg.title, `종이 동물원 — ${SITE_NAME}`);
  assert.equal(withImg.description, '종이 호랑이 리뷰 요약');
  assert.equal(withImg.canonical, 'https://scifi.lalasola.com/posts/paper-menagerie/');
  assert.equal(withImg.og.type, 'article');
  assert.equal(withImg.og.image, 'https://scifi.lalasola.com/content/rev1/media/paper.webp');
  assert.equal(withImg.jsonLd['@type'], 'Article');
  assert.equal(withImg.jsonLd.datePublished, '2026-12-13');
  assert.equal(withImg.jsonLd.keywords, '켄 리우, 이민자');

  const noImg = buildPageMeta({
    pathname: '/posts/plain-essay/',
    data: sampleData,
    post: sampleData.posts[2],
  });
  assert.equal(noImg.og.image, `https://scifi.lalasola.com${DEFAULT_IMAGE_PATH}`);
});

test('missing article sets noindex to prevent soft 404 indexing', () => {
  const meta = buildPageMeta({ pathname: '/posts/not-found/', data: sampleData, post: null });
  assert.equal(meta.title, `글을 찾을 수 없습니다 — ${SITE_NAME}`);
  assert.equal(meta.robots, 'noindex');
  assert.equal(meta.jsonLd, null);
});
