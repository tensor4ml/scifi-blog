# 06 · 검색엔진 최적화(SEO) 기반 구축 구현 계획

2026-12-13 · 구현 계획 수립 완료

[요구사항 정의서](../prd/prd06.md) · [통합 시스템 설계서](../design/design.md) · [업데이트 이력](../history/update_history.md)

## 처리 흐름

1. **콘텐츠 빌드 및 사이트맵 생성 (`scripts/build_content.py`)**
   - `build(source, target, revision, site_url=None)` 실행 시 기존 `index.json` 및 리비전별 파일 생성과 함께 `target/sitemap.xml`을 생성한다.
   - `site_url`은 인자 → 환경변수 `SCIFI_SITE_URL` → 기본값 `https://scifi.lalasola.com` 순으로 결정하며 끝 슬래시(`/`)를 제거한다.
   - `xml.etree.ElementTree` 또는 XML 이스케이프 유틸리티로 Sitemaps 0.9 규격(`http://www.sitemaps.org/schemas/sitemap/0.9`)의 XML을 직렬화한다.
   - `publish_content.py`와 `sync_content.py`는 내부적으로 `build()`를 호출하므로, 콘텐츠 동기화 시 원자적 스냅샷 전환(`current`)과 함께 `/srv/scifi/current/sitemap.xml`이 자동 교체된다.
2. **정적 라우팅 (`deploy/nginx/site.conf`, `scripts/preview.py`)**
   - Nginx는 `/robots.txt`를 `site/robots.txt`에서, `/sitemap.xml`을 `/srv/scifi/current/sitemap.xml`에서 `application/xml; charset=utf-8`과 `Cache-Control: no-cache`로 제공한다.
   - 새 ES 모듈 `/assets/js/seo-06.mjs`에도 `application/javascript` MIME 형식을 명시한다.
   - 로컬 미리보기(`scripts/preview.py`)는 `/sitemap.xml` 요청을 `/content/sitemap.xml`로 연결해 운영과 동일하게 검증할 수 있게 한다.
3. **브라우저 메타 태그 및 JSON-LD 갱신 (`site/index.html`, `site/assets/js/seo-06.mjs`, `site/assets/js/app.js`)**
   - `site/index.html`에 기본 `description`, `canonical`, Open Graph, Twitter Card 태그를 정적으로 포함한다.
   - 브라우저가 `/content/index.json`을 불러온 뒤, 현재 경로(`/`, `/archive/`, `/posts/<slug>/`, 미등록 글)에 맞는 메타 객체를 순수 함수 `buildPageMeta()`(`seo-06.mjs`)로 계산한다.
   - `app.js`의 `applyPageMeta()`가 `document.title`, `meta[name="description"]`, `meta[name="robots"]`, `link[rel="canonical"]`, `meta[property^="og:"]`, `meta[name^="twitter:"]`, `script#scifi-ld-json`을 갱신(또는 불필요한 `robots` 태그 제거)한다.

## 파일 변경 계획 (File Manifest)

| 파일 | 구분 | 구체적 변경 명세 |
| --- | --- | --- |
| `site/robots.txt` | 신규 | `User-agent: *`, `Allow: /`, `Disallow: /healthz`, `Sitemap: https://scifi.lalasola.com/sitemap.xml` 작성 |
| `scripts/build_content.py` | 수정 | `build_sitemap(posts, site_url)` 함수 추가. `build(..., site_url=None)`에서 `target/sitemap.xml` 생성. CLI에 선택 옵션 `--site-url` 추가(미지정 시 `SCIFI_SITE_URL` 또는 `https://scifi.lalasola.com`). 홈(`/`)·전체 목록(`/archive/`)·4개 분류(`/archive/?category=...`)·전체 글 상세(`/posts/<slug>/`) URL 및 `<lastmod>` 생성 |
| `deploy/nginx/site.conf` | 수정 | `location = /assets/js/seo-06.mjs` (`application/javascript`), `location = /robots.txt` (`Cache-Control: no-cache`), `location = /sitemap.xml` (`alias /srv/scifi/current/sitemap.xml; default_type application/xml; charset utf-8; add_header Cache-Control "no-cache" always;`) 추가 |
| `scripts/preview.py` | 수정 | `do_GET()`에서 `/sitemap.xml` 요청을 `/content/sitemap.xml`로 매핑하고 XML `Content-Type` 응답 확인 |
| `site/assets/js/seo-06.mjs` | 신규 | DOM에 의존하지 않는 순수 함수 모듈. `DEFAULT_SITE_URL`, `SITE_NAME`, `SITE_DESCRIPTION`, `DEFAULT_IMAGE_PATH` 상수와 `buildPageMeta({ pathname, search, data, post, siteOrigin })` 구현. 홈(`WebSite` JSON-LD), 전체/분류 목록(`category`만 반영한 `canonical`), 글 상세(`Article` JSON-LD, `og:type="article"`, 절대 URL `og:image`), 미등록 글(`robots: "noindex"`) 계산 |
| `site/assets/js/app.js` | 수정 | `seo-06.mjs`에서 `buildPageMeta`를 임포트하고 `applyPageMeta(meta)` 헬퍼 추가. 홈·목록·상세·미등록 글 분기에서 각각 메타 태그와 JSON-LD 갱신 호출 |
| `site/index.html` | 수정 | `<head>`에 기본 `description`, `canonical`, `og:*`, `twitter:*` 메타 태그 추가. 스크립트 참조를 `/assets/js/app.js?v=seo-06`으로 갱신 |
| `tests/test_content.py` | 수정 | `build()` 호출 후 `sitemap.xml` 생성, XML 파싱 유효성, 필수 URL(홈·목록·분류·글 상세) 포함 여부, `<lastmod>` 계산(빈 분류 생략 포함), `SCIFI_SITE_URL` 오버라이드 검증 테스트 추가 |
| `tests/seo-06.test.mjs` | 신규 | `node --test` 기반 단위 테스트. 홈·전체 목록·분류 목록(`q`/`tag` 제외된 `canonical`)·글 상세(이미지 유무별 `og:image`, `Article` JSON-LD)·미등록 글(`noindex`) 메타 계산 검증 |
| `README.md` | 수정 | 로컬 미리보기 확인 경로(`/robots.txt`, `/sitemap.xml`) 및 테스트 명령(`tests/seo-06.test.mjs`) 반영 |

삭제할 파일은 없다. CSS 파일(`scifi-v1.2.2.css`)은 시각 변경이 없으므로 수정하지 않는다.

## 모듈별 상세 명세

### 1. `scripts/build_content.py` — `build_sitemap(posts, site_url)`
- **입력**: `publishedAt` 내림차순 정렬된 `posts` 리스트, `site_url` 문자열(예: `https://scifi.lalasola.com`)
- **포함 엔트리 순서**:
  1. `{site_url}/` — `lastmod`: 전체 `posts` 중 최신 `publishedAt` (글이 없으면 생략)
  2. `{site_url}/archive/` — `lastmod`: 전체 `posts` 중 최신 `publishedAt`
  3. `{site_url}/archive/?category={cat}` (`cat` ∈ `review`, `author`, `wishlist`, `essay`) — `lastmod`: 해당 분류 최신 `publishedAt` (해당 분류 글이 없으면 생략)
  4. `{site_url}/posts/{quote(post['slug'], safe='')}/` — `lastmod`: `post['publishedAt']`
- **XML 형식**: UTF-8 선언(`<?xml version="1.0" encoding="UTF-8"?>`), `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`, 각 `<url>` 아래 `<loc>` 및 선택적 `<lastmod>`.

### 2. `site/assets/js/seo-06.mjs` — `buildPageMeta(...)`
- **반환 객체 구조**:
  ```js
  {
    title: string,
    description: string,
    canonical: string,
    robots: string | null,       // 미등록 글일 때 'noindex', 그 외 null
    og: { type, siteName, locale, title, description, url, image },
    twitter: { card, title, description, image },
    jsonLd: object | null        // 홈은 WebSite, 글 상세는 Article, 목록/미등록은 null
  }
  ```
- **절대 이미지 URL 계산**: `post.image` 또는 `cover.coverStoryImage`가 `/content/...` 형태이면 `${origin}${path}`로 조합하고, 없으면 `${origin}/assets/images/planet-03.webp`를 사용한다.
- **정규 URL(`canonical`) 규칙**:
  - 홈: `${origin}/`
  - 목록: 유효한 `category`가 있으면 `${origin}/archive/?category=${category}`, 없으면 `${origin}/archive/` (`q`, `tag`는 제외)
  - 글 상세: `${origin}/posts/${encodeURIComponent(post.slug)}/`

### 3. `site/assets/js/app.js` — `applyPageMeta(meta)`
- `document.title = meta.title`
- `<link rel="canonical">` 갱신(없으면 `<head>`에 생성)
- `<meta name="...">` 및 `<meta property="...">` 업서트(upsert) 헬퍼 사용
- `meta.robots`가 `null`이면 기존 `<meta name="robots">` 제거, 값이 있으면 설정
- `meta.jsonLd`가 있으면 `<script id="scifi-ld-json" type="application/ld+json">`에 `JSON.stringify(meta.jsonLd)` 기록, 없으면 제거

## 운영 배포 시 주의 사항 (Hydrogen 참고)

- 앱 컨테이너 이미지에 `site/robots.txt`, `site/index.html`, `site/assets/js/app.js`, `site/assets/js/seo-06.mjs`, `deploy/nginx/site.conf`가 포함되므로 새 ARM64 이미지(예: `lalasola/scifi:1.2.3-20261213`)를 빌드·배포해야 한다.
- OCI 호스트의 콘텐츠 동기화 작업(`scifi-content-sync`)이 사용하는 `scripts/build_content.py`도 함께 업데이트하고 동기화(또는 스냅샷 재빌드)를 1회 실행해 `/srv/scifi/current/sitemap.xml`이 생성되도록 해야 한다.

## 검증 계획

1. **Python 단위 테스트**: `uv run python -m unittest discover -s tests`로 기존 6건 + 신규 `sitemap.xml` 생성·파싱·`<lastmod>`·`SCIFI_SITE_URL` 테스트 통과 확인
2. **JavaScript 단위 테스트**: `node --test tests/home-03.test.mjs tests/seo-06.test.mjs` 통과 확인
3. **로컬 미리보기 통합 검증**:
   - `uv run python scripts/build_content.py content site/content local` 실행
   - `http://127.0.0.1:8000/robots.txt` 및 `http://127.0.0.1:8000/sitemap.xml`의 HTTP 200, Content-Type, 본문 확인
   - 브라우저(또는 헤드리스 검증)에서 `/`, `/archive/`, `/archive/?category=review&q=test`, `/posts/the-paper-menagerie/`, `/posts/non-existent/` 접속 시 `<title>`, `description`, `canonical`, `og:*`, `twitter:*`, `robots`, JSON-LD 확인
4. **운영 배포 후 공개 검증**:
   - `https://scifi.lalasola.com/robots.txt` 및 `https://scifi.lalasola.com/sitemap.xml` HTTP 200 및 `Cache-Control: no-cache` 확인
   - `app.js?v=seo-06` 및 `seo-06.mjs` 응답(JavaScript MIME) 확인
   - 기존 홈·목록·상세 화면 회귀 없음 확인
