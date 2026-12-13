import { groupPosts } from './home-03.mjs';
import { renderMarkdown } from './markdown.js';
import { buildPageMeta } from './seo-06.mjs';
import {
  labels,
  escapeText,
  renderCard,
  renderArchive,
  renderArticle,
  renderNotFound,
  renderCategoryPage,
  renderHome,
  renderFooter,
} from './views-07.mjs';

const app = document.querySelector('#app');
const pageKind = app?.dataset?.scifiPage || 'spa';
const pageRevision = app?.dataset?.scifiRevision || '';
const currentCategory = new URLSearchParams(location.search).get('category');

if (location.pathname.startsWith('/archive/')) {
  const currentLink = document.querySelector(currentCategory ? `nav a[href="/archive/?category=${currentCategory}"]` : 'nav a[href="/archive/"]');
  currentLink?.setAttribute('aria-current', 'page');
}

function extendHomeCover() {
  const header = document.querySelector('header');
  if (!header || typeof ResizeObserver !== 'function') return;

  // Only the cover consumes the measurement, so resizing it cannot resize the header.
  function measureHeader() {
    const height = header.getBoundingClientRect().height;
    app.style.setProperty('--header-height', height > 0 ? height + 'px' : '0px');
    header.classList.toggle('over-cover', height > 0);
  }

  try {
    const observer = new ResizeObserver(measureHeader);
    observer.observe(header, { box: 'border-box' });
    measureHeader();
  } catch (error) {
    console.warn('기본 헤더를 유지합니다.', error);
  }
}

function bindHomePagination(posts) {
  const groups = groupPosts(posts);
  for (const [key, list] of Object.entries(groups)) {
    const container = document.getElementById('list-' + key);
    if (!container) continue;
    const display = requested => {
      container.innerHTML = renderCategoryPage(key, list, requested);
    };
    container.addEventListener('click', event => {
      const button = event.target.closest('button[data-page]');
      if (!button) return;
      display(Number(button.dataset.page));
      container.querySelector('[aria-current]')?.focus({ preventScroll: true });
      const status = app.querySelector('[role=status]');
      if (status) status.textContent = labels[key] + ' ' + button.dataset.page + '페이지';
    });
  }
}

function showStatusNotice(message) {
  let notice = app.querySelector('[data-scifi-notice]');
  if (!notice) {
    notice = document.createElement('p');
    notice.setAttribute('data-scifi-notice', '');
    notice.setAttribute('role', 'status');
    app.prepend(notice);
  }
  notice.textContent = message;
}

if (pageKind === 'article' || pageKind === '404') {
  // Static article and 404 pages already contain complete content and metadata.
} else if (pageKind === 'home') {
  extendHomeCover();
  try {
    const response = await fetch('/content/index.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('목록을 불러오지 못했습니다');
    const data = await response.json();
    if (pageRevision && data.revision !== pageRevision) {
      showStatusNotice('새 콘텐츠가 게시되었습니다. 페이지를 새로고침해 주세요.');
    } else {
      bindHomePagination(data.posts);
    }
  } catch (error) {
    console.error(error);
    showStatusNotice('최신 목록을 불러오지 못했습니다. 현재 표시된 목록을 유지합니다.');
  }
} else if (pageKind === 'archive') {
  const params = new URLSearchParams(location.search);
  const query = (params.get('q') || '').trim().toLowerCase();
  const tag = params.get('tag');
  if (query || tag) {
    try {
      const response = await fetch('/content/index.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error('목록을 불러오지 못했습니다');
      const data = await response.json();
      if (pageRevision && data.revision !== pageRevision) {
        showStatusNotice('새 콘텐츠가 게시되었습니다. 페이지를 새로고침해 주세요.');
      } else {
        const filtered = data.posts.filter(post =>
          (!params.get('category') || post.category === params.get('category')) &&
          (!tag || (post.tags || []).includes(tag)) &&
          [post.title, post.bookTitle, post.author].some(value => (value || '').toLowerCase().includes(query))
        );
        app.innerHTML = `<h1>전체 목록</h1><div class="grid">${filtered.map(renderCard).join('')}</div>${filtered.length ? '' : '<p>검색 결과가 없습니다. <a href="/archive/">초기화</a></p>'}`;
      }
    } catch (error) {
      console.error(error);
      showStatusNotice('검색 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  }
} else {
  // Fallback SPA mode when site/index.html is served directly without prerendering.
  try {
    const response = await fetch('/content/index.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('목록을 불러오지 못했습니다');
    const data = await response.json();
    const posts = data.posts;
    const bySlug = slug => posts.find(post => post.slug === slug);
    if (location.pathname.startsWith('/archive/')) {
      const params = new URLSearchParams(location.search);
      const query = (params.get('q') || '').trim().toLowerCase();
      const filtered = posts.filter(post =>
        (!params.get('category') || post.category === params.get('category')) &&
        (!params.get('tag') || (post.tags || []).includes(params.get('tag'))) &&
        [post.title, post.bookTitle, post.author].some(value => (value || '').toLowerCase().includes(query))
      );
      app.innerHTML = `<h1>전체 목록</h1><div class="grid">${filtered.map(renderCard).join('')}</div>${filtered.length ? '' : '<p>검색 결과가 없습니다. <a href="/archive/">초기화</a></p>'}`;
      applyPageMeta(buildPageMeta({ pathname: location.pathname, search: location.search, data, siteOrigin: location.origin }));
    } else if (location.pathname.startsWith('/posts/')) {
      const post = bySlug(location.pathname.split('/')[2]);
      if (!post) {
        app.innerHTML = renderNotFound();
        applyPageMeta(buildPageMeta({ pathname: location.pathname, search: location.search, data, post: null, siteOrigin: location.origin }));
      } else {
        const body = await fetch(post.markdownPath);
        if (!body.ok) throw new Error('본문을 불러오지 못했습니다');
        const text = await body.text();
        app.innerHTML = renderArticle(post, renderMarkdown(text, data.revision, location.origin));
        applyPageMeta(buildPageMeta({ pathname: location.pathname, search: location.search, data, post, siteOrigin: location.origin }));
      }
    } else {
      const brandHtml = document.querySelector('.masthead a')?.innerHTML;
      app.className = 'home';
      app.removeAttribute('aria-live');
      app.innerHTML = renderHome(data, brandHtml);
      app.insertAdjacentHTML('afterend', renderFooter(brandHtml));
      extendHomeCover();
      bindHomePagination(posts);
      applyPageMeta(buildPageMeta({ pathname: location.pathname, search: location.search, data, siteOrigin: location.origin }));
    }
  } catch (error) {
    app.textContent = '콘텐츠를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';
    console.error(error);
  }
}

function upsertMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function applyPageMeta(meta) {
  document.title = meta.title;
  upsertMeta('name', 'description', meta.description);

  const existingRobots = document.head.querySelector('meta[name="robots"]');
  if (meta.robots) upsertMeta('name', 'robots', meta.robots);
  else existingRobots?.remove();

  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', meta.canonical);

  upsertMeta('property', 'og:type', meta.og.type);
  upsertMeta('property', 'og:site_name', meta.og.siteName);
  upsertMeta('property', 'og:locale', meta.og.locale);
  upsertMeta('property', 'og:title', meta.og.title);
  upsertMeta('property', 'og:description', meta.og.description);
  upsertMeta('property', 'og:url', meta.og.url);
  upsertMeta('property', 'og:image', meta.og.image);

  upsertMeta('name', 'twitter:card', meta.twitter.card);
  upsertMeta('name', 'twitter:title', meta.twitter.title);
  upsertMeta('name', 'twitter:description', meta.twitter.description);
  upsertMeta('name', 'twitter:image', meta.twitter.image);

  const existingLd = document.getElementById('scifi-ld-json');
  if (meta.jsonLd) {
    const script = existingLd || document.createElement('script');
    script.id = 'scifi-ld-json';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(meta.jsonLd);
    if (!existingLd) document.head.appendChild(script);
  } else {
    existingLd?.remove();
  }
}
