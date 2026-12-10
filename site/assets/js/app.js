import { renderMarkdown } from './markdown.js';

const app = document.querySelector('#app');
const labels = {review:'작품 리뷰', author:'소설가 이야기', wishlist:'관심 도서', essay:'기록과 생각'};
const escapeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const card = post => `<article class="card">${post.image ? `<img src="${escapeText(post.image)}" alt="${escapeText(post.imageAlt)}">` : ''}<h3><a href="/posts/${encodeURIComponent(post.slug)}/">${escapeText(post.title)}</a></h3><p>${escapeText(post.author)}</p><p>${escapeText(post.summary)}</p><span class="status">${post.readingStatus === 'read' ? '읽음' : post.readingStatus === 'unread' ? '아직 읽지 않음' : ''}</span></article>`;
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
  } else if (location.pathname.startsWith('/posts/')) {
    const post = bySlug(location.pathname.split('/')[2]);
    if (!post) app.innerHTML = '<p>글을 찾을 수 없습니다. <a href="/archive/">전체 목록</a></p>';
    else { const body = await fetch(post.markdownPath); if (!body.ok) throw new Error('본문을 불러오지 못했습니다'); const text = await body.text(); app.innerHTML = `<article><p>${escapeText(labels[post.category])}</p><h1>${escapeText(post.title)}</h1><p>${escapeText(post.summary)}</p><div class="body">${renderMarkdown(text, data.revision)}</div><a href="/archive/">전체 목록</a></article>`; }
  } else {
    const cover = bySlug(data.home.coverStory);
    const recommendations = (data.home.recommendations || []).map(bySlug).filter(Boolean);
    app.innerHTML = `<div class="feature"><section class="cover">${cover ? `<span class="label">커버 스토리</span><h1><a href="/posts/${encodeURIComponent(cover.slug)}/">${escapeText(cover.title)}</a></h1><p>${escapeText(cover.summary)}</p>` : '<h1>SCIFI</h1>'}</section><section><h2>추천 읽을거리</h2>${recommendations.map(card).join('')}</section></div>${(data.home.shelves || []).map(shelf => `<section class="shelf"><h2 class="ribbon">${escapeText(shelf.title)}</h2><div class="grid">${shelf.books.map(bySlug).filter(Boolean).map(card).join('')}</div></section>`).join('')}<div class="bottom">${['author','essay'].map(category => `<section><h2>${labels[category]}</h2>${posts.filter(post => post.category === category).slice(0,5).map(post => `<div class="list"><a href="/posts/${encodeURIComponent(post.slug)}/">${escapeText(post.title)}</a></div>`).join('')}</section>`).join('')}<section><h2>테마 탐색</h2>${[...new Set(posts.flatMap(post => post.tags || []))].map(tag => `<a href="/archive/?tag=${encodeURIComponent(tag)}">${escapeText(tag)}</a> `).join('')}</section></div>`;
  }
} catch (error) { app.textContent = '콘텐츠를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'; console.error(error); }
