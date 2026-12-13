import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPageMeta, DEFAULT_SITE_URL } from '../site/assets/js/seo-06.mjs';
import { renderMarkdown } from '../site/assets/js/markdown.js';
import {
  DEFAULT_BRAND_HTML,
  escapeText,
  renderHome,
  renderFooter,
  renderArchive,
  renderArticle,
  renderNotFound,
} from '../site/assets/js/views-07.mjs';

export const GENERATOR_VERSION = '07.1';
const CATEGORIES = ['review', 'author', 'wishlist', 'essay'];

function safeJsonLd(jsonLd) {
  return JSON.stringify(jsonLd)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
}

export function renderHead(meta) {
  const parts = [
    `<title>${escapeText(meta.title)}</title>`,
    `<meta name="description" content="${escapeText(meta.description)}">`,
  ];
  if (meta.robots) {
    parts.push(`<meta name="robots" content="${escapeText(meta.robots)}">`);
  }
  parts.push(`<link rel="canonical" href="${escapeText(meta.canonical)}">`);
  parts.push(`<meta property="og:type" content="${escapeText(meta.og.type)}">`);
  parts.push(`<meta property="og:site_name" content="${escapeText(meta.og.siteName)}">`);
  parts.push(`<meta property="og:locale" content="${escapeText(meta.og.locale)}">`);
  parts.push(`<meta property="og:title" content="${escapeText(meta.og.title)}">`);
  parts.push(`<meta property="og:description" content="${escapeText(meta.og.description)}">`);
  parts.push(`<meta property="og:url" content="${escapeText(meta.og.url)}">`);
  parts.push(`<meta property="og:image" content="${escapeText(meta.og.image)}">`);
  parts.push(`<meta name="twitter:card" content="${escapeText(meta.twitter.card)}">`);
  parts.push(`<meta name="twitter:title" content="${escapeText(meta.twitter.title)}">`);
  parts.push(`<meta name="twitter:description" content="${escapeText(meta.twitter.description)}">`);
  parts.push(`<meta name="twitter:image" content="${escapeText(meta.twitter.image)}">`);
  if (meta.jsonLd) {
    parts.push(`<script id="scifi-ld-json" type="application/ld+json">${safeJsonLd(meta.jsonLd)}</script>`);
  }
  return parts.join('');
}

function replaceExactOnce(source, startMarker, endMarker, replacement) {
  const startIndex = source.indexOf(startMarker);
  const endIndex = source.indexOf(endMarker);
  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error(`템플릿 경계를 찾을 수 없습니다: ${startMarker}`);
  }
  if (source.indexOf(startMarker, startIndex + startMarker.length) !== -1) {
    throw new Error(`템플릿 경계가 중복되었습니다: ${startMarker}`);
  }
  return source.slice(0, startIndex) + replacement + source.slice(endIndex + endMarker.length);
}

export function renderDocument({ templateHtml, pageKind, revision, meta, mainHtml, footerHtml = '' }) {
  const headHtml = renderHead(meta);
  const mainBlock = pageKind === 'home'
    ? `<main id="app" class="home" data-scifi-page="home" data-scifi-revision="${escapeText(revision)}">${mainHtml}</main>${footerHtml}`
    : `<main id="app" data-scifi-page="${escapeText(pageKind)}" data-scifi-revision="${escapeText(revision)}" aria-live="polite">${mainHtml}</main>`;
  let output = replaceExactOnce(templateHtml, '<!-- SCIFI:HEAD_START -->', '<!-- SCIFI:HEAD_END -->', headHtml);
  output = replaceExactOnce(output, '<!-- SCIFI:MAIN_START -->', '<!-- SCIFI:MAIN_END -->', mainBlock);
  return output;
}

function extractBrandHtml(templateHtml) {
  const match = templateHtml.match(/<div class="masthead"><a[^>]*>([\s\S]*?)<\/a><\/div>/);
  return match ? match[1] : DEFAULT_BRAND_HTML;
}

export function renderAllPages({ targetDir, siteUrl = DEFAULT_SITE_URL, templatePath }) {
  const resolvedSiteUrl = String(siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const templateHtml = fs.readFileSync(templatePath, 'utf-8');
  const brandHtml = extractBrandHtml(templateHtml);
  const index = JSON.parse(fs.readFileSync(path.join(targetDir, 'index.json'), 'utf-8'));
  const revision = index.revision;
  const htmlRoot = path.join(targetDir, 'html');
  const createdFiles = [];

  function writePage(relativePath, content) {
    const fullPath = path.join(htmlRoot, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf-8');
    createdFiles.push(`html/${relativePath.replaceAll('\\', '/')}`);
  }

  // 1. Home
  writePage(
    'index.html',
    renderDocument({
      templateHtml,
      pageKind: 'home',
      revision,
      meta: buildPageMeta({ pathname: '/', data: index, siteOrigin: resolvedSiteUrl }),
      mainHtml: renderHome(index, brandHtml),
      footerHtml: renderFooter(brandHtml),
    }),
  );

  // 2. Archive (all + 4 categories)
  writePage(
    'archive/index.html',
    renderDocument({
      templateHtml,
      pageKind: 'archive',
      revision,
      meta: buildPageMeta({ pathname: '/archive/', search: '', data: index, siteOrigin: resolvedSiteUrl }),
      mainHtml: renderArchive(index.posts, null),
    }),
  );
  for (const category of CATEGORIES) {
    writePage(
      `archive/${category}.html`,
      renderDocument({
        templateHtml,
        pageKind: 'archive',
        revision,
        meta: buildPageMeta({
          pathname: '/archive/',
          search: `?category=${category}`,
          data: index,
          siteOrigin: resolvedSiteUrl,
        }),
        mainHtml: renderArchive(index.posts, category),
      }),
    );
  }

  // 3. Articles
  for (const post of index.posts) {
    const markdownFile = path.join(targetDir, revision, 'posts', `${post.slug}.md`);
    const markdownText = fs.readFileSync(markdownFile, 'utf-8');
    const bodyHtml = renderMarkdown(markdownText, revision, resolvedSiteUrl);
    writePage(
      `posts/${post.slug}/index.html`,
      renderDocument({
        templateHtml,
        pageKind: 'article',
        revision,
        meta: buildPageMeta({
          pathname: `/posts/${encodeURIComponent(post.slug)}/`,
          data: index,
          post,
          siteOrigin: resolvedSiteUrl,
        }),
        mainHtml: renderArticle(post, bodyHtml),
      }),
    );
  }

  // 4. 404 page
  writePage(
    '404.html',
    renderDocument({
      templateHtml,
      pageKind: '404',
      revision,
      meta: buildPageMeta({
        pathname: '/posts/',
        data: index,
        post: null,
        siteOrigin: resolvedSiteUrl,
      }),
      mainHtml: renderNotFound(),
    }),
  );

  return { generatorVersion: GENERATOR_VERSION, files: createdFiles.sort() };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    const value = argv[i + 1];
    if (!key?.startsWith('--') || value === undefined) {
      throw new Error(`잘못된 인자: ${key}`);
    }
    args[key.slice(2)] = value;
  }
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.target) throw new Error('--target 인자가 필요합니다');
  const defaultTemplate = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site/index.html');
  const result = renderAllPages({
    targetDir: path.resolve(args.target),
    siteUrl: args['site-url'] || DEFAULT_SITE_URL,
    templatePath: path.resolve(args.template || defaultTemplate),
  });
  process.stdout.write(JSON.stringify(result));
}
