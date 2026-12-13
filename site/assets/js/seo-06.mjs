export const DEFAULT_SITE_URL = 'https://scifi.lalasola.com';
export const SITE_NAME = 'BEYOND SciFi';
export const SITE_DESCRIPTION = 'SF 소설 리뷰, 소설가 이야기, 관심 도서와 기록을 모으는 정적 아카이브';
export const DEFAULT_IMAGE_PATH = '/assets/images/planet-03.webp';

const CATEGORY_LABELS = {
  review: '작품 리뷰',
  author: '소설가 이야기',
  wishlist: '관심 도서',
  essay: '기록과 생각',
};

function toAbsoluteUrl(origin, path) {
  if (!path) return `${origin}${DEFAULT_IMAGE_PATH}`;
  if (/^https?:\/\//i.test(path)) return path;
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Build page-specific SEO metadata, Open Graph, Twitter Card, and JSON-LD payload. */
export function buildPageMeta({ pathname = '/', search = '', data = null, post = null, siteOrigin = DEFAULT_SITE_URL } = {}) {
  const origin = String(siteOrigin || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const posts = data?.posts || [];
  const bySlug = slug => posts.find(item => item.slug === slug);

  if (pathname.startsWith('/archive/')) {
    const params = new URLSearchParams(search);
    const rawCategory = params.get('category');
    const category = rawCategory && Object.hasOwn(CATEGORY_LABELS, rawCategory) ? rawCategory : null;
    const categoryLabel = category ? CATEGORY_LABELS[category] : null;
    const title = categoryLabel ? `${categoryLabel} — ${SITE_NAME}` : `전체 목록 — ${SITE_NAME}`;
    const description = categoryLabel
      ? `BEYOND SciFi의 ${categoryLabel} 글 목록입니다.`
      : SITE_DESCRIPTION;
    const canonical = category ? `${origin}/archive/?category=${category}` : `${origin}/archive/`;
    const image = `${origin}${DEFAULT_IMAGE_PATH}`;
    return {
      title,
      description,
      canonical,
      robots: null,
      og: { type: 'website', siteName: SITE_NAME, locale: 'ko_KR', title, description, url: canonical, image },
      twitter: { card: 'summary_large_image', title, description, image },
      jsonLd: null,
    };
  }

  if (pathname.startsWith('/posts/')) {
    if (!post) {
      const title = `글을 찾을 수 없습니다 — ${SITE_NAME}`;
      const description = SITE_DESCRIPTION;
      const canonical = `${origin}${pathname}`;
      const image = `${origin}${DEFAULT_IMAGE_PATH}`;
      return {
        title,
        description,
        canonical,
        robots: 'noindex',
        og: { type: 'website', siteName: SITE_NAME, locale: 'ko_KR', title, description, url: canonical, image },
        twitter: { card: 'summary_large_image', title, description, image },
        jsonLd: null,
      };
    }

    const title = `${post.title} — ${SITE_NAME}`;
    const description = post.summary || SITE_DESCRIPTION;
    const canonical = `${origin}/posts/${encodeURIComponent(post.slug)}/`;
    const image = toAbsoluteUrl(origin, post.image || post.coverStoryImage || DEFAULT_IMAGE_PATH);
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description,
      datePublished: post.publishedAt,
      url: canonical,
      inLanguage: 'ko',
      image: [image],
      publisher: { '@type': 'Organization', name: SITE_NAME, url: `${origin}/` },
    };
    if (Array.isArray(post.tags) && post.tags.length > 0) {
      jsonLd.keywords = post.tags.join(', ');
    }
    return {
      title,
      description,
      canonical,
      robots: null,
      og: { type: 'article', siteName: SITE_NAME, locale: 'ko_KR', title, description, url: canonical, image },
      twitter: { card: 'summary_large_image', title, description, image },
      jsonLd,
    };
  }

  const cover = data?.home?.coverStory ? bySlug(data.home.coverStory) : null;
  const canonical = `${origin}/`;
  const image = toAbsoluteUrl(origin, cover?.coverStoryImage || cover?.image || DEFAULT_IMAGE_PATH);
  return {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    canonical,
    robots: null,
    og: { type: 'website', siteName: SITE_NAME, locale: 'ko_KR', title: SITE_NAME, description: SITE_DESCRIPTION, url: canonical, image },
    twitter: { card: 'summary_large_image', title: SITE_NAME, description: SITE_DESCRIPTION, image },
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: canonical,
      description: SITE_DESCRIPTION,
      inLanguage: 'ko',
    },
  };
}
