import { categories, groupPosts, pageFor, formatDate } from './home-03.mjs';

export const labels = {
  review: '작품 리뷰',
  author: '소설가 이야기',
  wishlist: '관심 도서',
  essay: '기록과 생각',
};

export const DEFAULT_BRAND_HTML = '<span class="brand-primary">BEYOND</span><span class="brand-secondary">Sci<span class="brand-accent">F</span>i</span>';

export const escapeText = value =>
  String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

export function renderCard(post) {
  const status = post.readingStatus === 'read' ? '읽음' : post.readingStatus === 'unread' ? '아직 읽지 않음' : '';
  return `<article class="card">${post.image ? `<img loading="lazy" src="${escapeText(post.image)}" alt="${escapeText(post.imageAlt)}">` : ''}<h3><a href="/posts/${encodeURIComponent(post.slug)}/">${escapeText(post.title)}</a></h3><p>${escapeText(post.author)}</p><p>${escapeText(post.summary)}</p><span class="status">${status}</span></article>`;
}

export function renderArchive(posts, category = null) {
  const heading = category && Object.hasOwn(labels, category) ? labels[category] : '전체 목록';
  const filtered = category && Object.hasOwn(labels, category)
    ? posts.filter(post => post.category === category)
    : posts;
  return `<h1>${escapeText(heading)}</h1><div class="grid">${filtered.map(renderCard).join('')}</div>${filtered.length ? '' : '<p>검색 결과가 없습니다. <a href="/archive/">초기화</a></p>'}`;
}

export function renderArticle(post, bodyHtml) {
  return `<article><p>${escapeText(labels[post.category])}</p><h1>${escapeText(post.title)}</h1><time datetime="${escapeText(post.publishedAt)}">${escapeText(formatDate(post.publishedAt))}</time><p>${escapeText(post.summary)}</p><div class="body">${bodyHtml}</div><a href="/archive/">전체 목록</a></article>`;
}

export function renderNotFound() {
  return '<p>글을 찾을 수 없습니다. <a href="/archive/">전체 목록</a></p>';
}

export function renderCategoryPage(key, posts, requested = 1) {
  const { page, total, items } = pageFor(posts, requested);
  const rows = items.map(post => `
        <div class="row"><a href="/posts/${encodeURIComponent(post.slug)}/">${escapeText(post.title)}</a>
        <time datetime="${escapeText(post.publishedAt)}">${escapeText(formatDate(post.publishedAt))}</time></div>`).join('') || '<p>등록된 글이 없습니다.</p>';
  if (total <= 1) return rows;
  const start = Math.max(1, Math.min(page - 2, total - 4));
  const numbers = Array.from({ length: Math.min(5, total) }, (_, i) => start + i);
  return `${rows}
        <nav class="pages" aria-label="${labels[key]} 페이지">
          <button data-page="${page - 1}" aria-label="이전" ${page === 1 ? 'disabled' : ''}>‹</button>
          ${numbers.map(n => `<button data-page="${n}" ${n === page ? 'aria-current="page"' : ''}>${n}</button>`).join('')}
          <button data-page="${page + 1}" aria-label="다음" ${page === total ? 'disabled' : ''}>›</button>
        </nav>`;
}

export function renderFooter(brandHtml = DEFAULT_BRAND_HTML) {
  return `<footer>
    <a href="/" class="signature"><img width="88" height="88" src="/assets/images/book-star-03.webp" alt="">${brandHtml}</a>
    <div>© 2026 lalalsola.com. All rights reserved.
      <blockquote>“지금 우리 삶의 가장 슬픈 면은 과학이 지식을 모으는 속도가 사회가 지혜를 모으는 속도보다 빠르다는 것이다.”
        <em lang="en">“The saddest aspect of life right now is that science gathers knowledge faster than society gathers wisdom.”</em>
        <cite>아이작 아시모프 · Isaac Asimov</cite>
      </blockquote>
    </div></footer>`;
}

export function renderHome(data, brandHtml = DEFAULT_BRAND_HTML) {
  const posts = data?.posts || [];
  const bySlug = slug => posts.find(post => post.slug === slug);
  const cover = data?.home?.coverStory ? bySlug(data.home.coverStory) : null;
  const recommendations = (data?.home?.recommendations || []).map(bySlug).filter(Boolean);
  const groups = groupPosts(posts);
  const shelves = (data?.home?.shelves || []).map(shelf => {
    const books = shelf.books.map(bySlug).filter(Boolean);
    return books.length ? `<section class="shelf"><h2>${escapeText(shelf.title)}</h2>
      <div class="grid">${books.map(renderCard).join('')}</div></section>` : '';
  });
  return `
    <div class="feature">
      ${cover?.coverStoryImage ? `<img class="backdrop" src="${escapeText(cover.coverStoryImage)}" alt="${escapeText(cover.coverStoryImageAlt)}">` :
      '<picture><source media="(max-width: 760px)" srcset="/assets/images/planet-mobile-03.webp"><img class="backdrop" src="/assets/images/planet-03.webp" alt=""></picture>'}
      <section class="cover">${cover ? `<span class="label">커버 스토리</span><h1><a href="/posts/${encodeURIComponent(cover.slug)}/">${escapeText(cover.title)}</a></h1><p>${escapeText(cover.summary)}</p><p class="cover-description">SF는 과학과 상상력을 바탕으로 미래와 낯선 세계를 그리며, 기술의 변화와 인간의 삶에 새로운 질문을 던지는 장르입니다.</p><p class="cover-description" lang="en">Science fiction draws on science and imagination to envision the future and unfamiliar worlds, raising new questions about technological change and human life. Explore the books, writers, and ideas that take us beyond the familiar.</p>` : '<h1>SCIFI</h1>'}</section>
      ${recommendations.length ? `<section class="recommended"><h2>추천 읽을거리</h2>
        ${recommendations.map((post, i) => `<a href="/posts/${encodeURIComponent(post.slug)}/"><b>0${i + 1}</b>${escapeText(post.title)}<span aria-hidden="true">↗</span></a>`).join('')}</section>` : ''}
    </div>
    ${shelves.join('')}
    <div class="lists">${Object.keys(groups).map(key => `
      <section><h2>${labels[key]} <small>${categories[key]}</small></h2>
      <div id="list-${key}">${renderCategoryPage(key, groups[key], 1)}</div></section>`).join('')}</div>
    <div class="sr-only" role="status"></div>`;
}
