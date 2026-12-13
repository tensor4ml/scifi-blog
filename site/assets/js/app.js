import { categories, groupPosts, pageFor, formatDate } from './home-03.mjs';
import { renderMarkdown } from './markdown.js';
import { buildPageMeta } from './seo-06.mjs';

const app = document.querySelector('#app');
const currentCategory = new URLSearchParams(location.search).get('category');
if (location.pathname.startsWith('/archive/')) {
  const currentLink = document.querySelector(currentCategory ? `nav a[href="/archive/?category=${currentCategory}"]` : 'nav a[href="/archive/"]');
  currentLink?.setAttribute('aria-current', 'page');
}
const labels = {review:'작품 리뷰', author:'소설가 이야기', wishlist:'관심 도서', essay:'기록과 생각'};
const escapeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const card = post => `<article class="card">${post.image ? `<img loading="lazy" src="${escapeText(post.image)}" alt="${escapeText(post.imageAlt)}">` : ''}<h3><a href="/posts/${encodeURIComponent(post.slug)}/">${escapeText(post.title)}</a></h3><p>${escapeText(post.author)}</p><p>${escapeText(post.summary)}</p><span class="status">${post.readingStatus === 'read' ? '읽음' : post.readingStatus === 'unread' ? '아직 읽지 않음' : ''}</span></article>`;
try {
  const response = await fetch('/content/index.json', {cache:'no-cache'});
  if (!response.ok) throw new Error('목록을 불러오지 못했습니다');
  const data = await response.json();
  const posts = data.posts;
  const bySlug = slug => posts.find(post => post.slug === slug);
  if (location.pathname.startsWith('/archive/')) {
    const params = new URLSearchParams(location.search);
    const query = (params.get('q') || '').trim().toLowerCase();
    const filtered = posts.filter(post => (!params.get('category') || post.category === params.get('category')) && (!params.get('tag') || (post.tags || []).includes(params.get('tag'))) && [post.title, post.bookTitle, post.author].some(value => (value || '').toLowerCase().includes(query)));
    app.innerHTML = `<h1>전체 목록</h1><div class="grid">${filtered.map(card).join('')}</div>${filtered.length ? '' : '<p>검색 결과가 없습니다. <a href="/archive/">초기화</a></p>'}`;
    applyPageMeta(buildPageMeta({ pathname: location.pathname, search: location.search, data, siteOrigin: location.origin }));
  } else if (location.pathname.startsWith('/posts/')) {
    const post = bySlug(location.pathname.split('/')[2]);
    if (!post) {
      app.innerHTML = '<p>글을 찾을 수 없습니다. <a href="/archive/">전체 목록</a></p>';
      applyPageMeta(buildPageMeta({ pathname: location.pathname, search: location.search, data, post: null, siteOrigin: location.origin }));
    } else {
      const body = await fetch(post.markdownPath);
      if (!body.ok) throw new Error('본문을 불러오지 못했습니다');
      const text = await body.text();
      app.innerHTML = `<article><p>${escapeText(labels[post.category])}</p><h1>${escapeText(post.title)}</h1><p>${escapeText(post.summary)}</p><div class="body">${renderMarkdown(text, data.revision)}</div><a href="/archive/">전체 목록</a></article>`;
      applyPageMeta(buildPageMeta({ pathname: location.pathname, search: location.search, data, post, siteOrigin: location.origin }));
    }
  } else {
    renderHome(data, bySlug);
    applyPageMeta(buildPageMeta({ pathname: location.pathname, search: location.search, data, siteOrigin: location.origin }));
  }
} catch (error) { app.textContent = '콘텐츠를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'; console.error(error); }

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
    observer.observe(header, {box: 'border-box'});
    measureHeader();
  } catch (error) {
    console.warn('기본 헤더를 유지합니다.', error);
  }
}

function renderHome(data, bySlug) {
  const cover = bySlug(data.home.coverStory);
  const recommendations = (data.home.recommendations || []).map(bySlug).filter(Boolean);
  const groups = groupPosts(data.posts);
  const shelves = (data.home.shelves || []).map(shelf => {
    const books = shelf.books.map(bySlug).filter(Boolean);
    return books.length ? `<section class="shelf"><h2>${escapeText(shelf.title)}</h2>
      <div class="grid">${books.map(card).join('')}</div></section>` : '';
  });
  app.className = 'home';
  app.removeAttribute('aria-live');
  app.innerHTML = `
    <div class="feature">
      ${cover?.coverStoryImage ? `<img class="backdrop" src="${escapeText(cover.coverStoryImage)}" alt="${escapeText(cover.coverStoryImageAlt)}">` :
      '<picture><source media="(max-width: 760px)" srcset="/assets/images/planet-mobile-03.webp"><img class="backdrop" src="/assets/images/planet-03.webp" alt=""></picture>'}
      <section class="cover">${cover ? `<span class="label">커버 스토리</span><h1><a href="/posts/${encodeURIComponent(cover.slug)}/">${escapeText(cover.title)}</a></h1><p>${escapeText(cover.summary)}</p><p class="cover-description">SF는 과학과 상상력을 바탕으로 미래와 낯선 세계를 그리며, 기술의 변화와 인간의 삶에 새로운 질문을 던지는 장르입니다.</p><p class="cover-description" lang="en">Science fiction draws on science and imagination to envision the future and unfamiliar worlds, raising new questions about technological change and human life. Explore the books, writers, and ideas that take us beyond the familiar.</p>` : '<h1>SCIFI</h1>'}</section>
      ${recommendations.length ? `<section class="recommended"><h2>추천 읽을거리</h2>
        ${recommendations.map((post,i) => `<a href="/posts/${encodeURIComponent(post.slug)}/"><b>0${i+1}</b>${escapeText(post.title)}<span aria-hidden="true">↗</span></a>`).join('')}</section>` : ''}
    </div>
    ${shelves.join('')}
    <div class="lists">${Object.keys(groups).map(key => `
      <section><h2>${labels[key]} <small>${categories[key]}</small></h2>
      <div id="list-${key}"></div></section>`).join('')}</div>
    <div class="sr-only" role="status"></div>`;
  app.insertAdjacentHTML('afterend', renderFooter());
  extendHomeCover();

  for (const [key, posts] of Object.entries(groups)) {
    const container = document.getElementById('list-' + key);
    const display = requested => {
      const {page, total, items} = pageFor(posts, requested);
      container.innerHTML = items.map(post => `
        <div class="row"><a href="/posts/${encodeURIComponent(post.slug)}/">${escapeText(post.title)}</a>
        <time datetime="${escapeText(post.publishedAt)}">${escapeText(formatDate(post.publishedAt))}</time></div>`).join('') || '<p>등록된 글이 없습니다.</p>';
      if (total <= 1) return;
      const start = Math.max(1, Math.min(page - 2, total - 4));
      const numbers = Array.from({length: Math.min(5,total)}, (_, i) => start + i);
      container.insertAdjacentHTML('beforeend', `
        <nav class="pages" aria-label="${labels[key]} 페이지">
          <button data-page="${page-1}" aria-label="이전" ${page===1?'disabled':''}>‹</button>
          ${numbers.map(n => `<button data-page="${n}" ${n===page?'aria-current="page"':''}>${n}</button>`).join('')}
          <button data-page="${page+1}" aria-label="다음" ${page===total?'disabled':''}>›</button>
        </nav>`);
    };
    display(1);
    container.addEventListener('click', event => {
      const button = event.target.closest('button[data-page]');
      if (!button) return;
      display(Number(button.dataset.page));
      container.querySelector('[aria-current]').focus({preventScroll:true});
      app.querySelector('[role=status]').textContent = labels[key] + ' ' + button.dataset.page + '페이지';
    });
  }
}

function renderFooter() {
  return `<footer>
    <a href="/" class="signature"><img width="88" height="88" src="/assets/images/book-star-03.webp" alt="">${document.querySelector('.masthead a').innerHTML}</a>
    <div>© 2026 lalalsola.com. All rights reserved.
      <blockquote>“지금 우리 삶의 가장 슬픈 면은 과학이 지식을 모으는 속도가 사회가 지혜를 모으는 속도보다 빠르다는 것이다.”
        <em lang="en">“The saddest aspect of life right now is that science gathers knowledge faster than society gathers wisdom.”</em>
        <cite>아이작 아시모프 · Isaac Asimov</cite>
      </blockquote>
    </div></footer>`;
}
