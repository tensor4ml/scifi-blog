# 06 · 검색엔진 최적화(SEO) 기반 구축 요구사항

2026-12-13 · 요구사항 정의 작성 완료 · [현재 설계](../design/design.md) · [업데이트 이력](../history/update_history.md)

## 배경과 목표

`scifi.lalasola.com`이 구글 검색에 안정적으로 색인되고 검색 결과와 공유 미리보기에 정확한 제목·요약·이미지가 노출되도록 기술적 SEO 기반을 구축한다. 현재 사이트에는 `robots.txt`와 `sitemap.xml`이 없으며, `site/index.html`에 기본 `<title>` 외의 메타 설명, 정규 URL(`canonical`), Open Graph, 구조화 데이터(JSON-LD)가 빠져 있다.

이번 회차에서는 기존 정적 SPA(CSR) 구조와 콘텐츠 스키마 버전 1을 유지하면서 **크롤러 안내(`robots.txt`, 자동 생성 `sitemap.xml`)**와 **페이지별 메타 태그·Open Graph·JSON-LD**를 도입한다. 정적 HTML 프리렌더링(SSG)은 이번 범위에서 제외한다.

## 요구사항

### 1. `robots.txt` 제공
- `/robots.txt`를 정적 텍스트(`text/plain; charset=utf-8`)로 제공한다.
- 모든 검색 크롤러(`User-agent: *`)의 공개 경로 탐색을 허용(`Allow: /`)하되, 내부 헬스 체크 경로(`/healthz`)는 제외(`Disallow: /healthz`)한다.
- 사이트맵 경로 `Sitemap: https://scifi.lalasola.com/sitemap.xml`을 명시한다.

### 2. 자동 생성 `sitemap.xml` 제공
- `scripts/build_content.py`가 콘텐츠를 빌드할 때 활성 스냅샷 루트(`target/sitemap.xml`)에 Sitemaps 프로토콜 0.9 표준의 `sitemap.xml`을 자동 생성한다.
- 사이트맵에 포함하는 URL:
  - 홈: `/`
  - 전체 목록: `/archive/`
  - 4개 분류 목록: `/archive/?category=review`, `/archive/?category=author`, `/archive/?category=wishlist`, `/archive/?category=essay`
  - 모든 공개 글 상세: `/posts/<slug>/`
- `<lastmod>` 규칙:
  - 각 글 상세는 해당 글의 `publishedAt`(`YYYY-MM-DD`)을 사용한다.
  - 홈과 전체 목록은 전체 글 중 가장 최신 `publishedAt`을, 각 분류 목록은 해당 분류 글 중 가장 최신 `publishedAt`을 사용한다(글이 없는 분류는 `<lastmod>`를 생략).
- 기준 도메인(Base URL)은 기본값 `https://scifi.lalasola.com`을 사용하며, 필요 시 CLI 인자 또는 환경변수(`SCIFI_SITE_URL`)로 재정의할 수 있어야 한다.
- XML 특수문자(`&`, `<`, `>`, `"`, `'`)와 URL 경로 인코딩을 안전하게 처리한다.
- `deploy/nginx/site.conf`에서 `/sitemap.xml` 요청을 활성 스냅샷의 `/srv/scifi/current/sitemap.xml`로 매핑하고 `application/xml; charset=utf-8` 및 `Cache-Control: no-cache`로 응답한다.
- 콘텐츠 동기화(`scripts/sync_content.py`) 시 앱 이미지 재배포 없이 새 콘텐츠와 함께 `sitemap.xml`이 자동 갱신되어야 한다.
- 로컬 미리보기(`scripts/preview.py`)에서도 `/robots.txt`와 `/sitemap.xml`을 동일하게 확인할 수 있어야 한다.

### 3. 기본 메타 태그 및 페이지별 동적 메타 태그 · Open Graph · JSON-LD
- `site/index.html`의 `<head>`에 사이트 기본 메타 태그를 추가한다:
  - `<meta name="description">`, `<link rel="canonical">`
  - Open Graph: `og:type`, `og:site_name`, `og:locale` (`ko_KR`), `og:title`, `og:description`, `og:url`, `og:image`
  - Twitter Card: `twitter:card` (`summary_large_image`), `twitter:title`, `twitter:description`, `twitter:image`
- `site/assets/js/app.js`에서 현재 경로와 로드된 콘텐츠에 따라 `<head>` 메타 정보와 JSON-LD를 동적으로 갱신한다:
  - **홈 (`/`)**:
    - 제목: `BEYOND SciFi`
    - 설명: 사이트 소개 문구
    - `canonical`: `https://scifi.lalasola.com/`
    - `og:type`: `website`, `og:image`: `coverStoryImage` 또는 기본 커버(`/assets/images/planet-03.webp`)의 절대 URL
    - JSON-LD: `WebSite` 스키마 (`name`, `url`, `description`, `inLanguage: "ko"`)
  - **전체 목록 및 분류 (`/archive/`)**:
    - 분류 지정 시 `<분류명> — BEYOND SciFi`, 미지정 시 `전체 목록 — BEYOND SciFi`
    - `canonical`: `category`만 반영한 정규 주소(`/archive/` 또는 `/archive/?category=<category>`), 검색어 `q`나 `tag` 파라미터는 정규 URL에서 제외
    - `og:type`: `website`
  - **글 상세 (`/posts/<slug>/`)**:
    - 제목: `<글 제목> — BEYOND SciFi`
    - 설명: 글의 `summary`
    - `canonical`: `https://scifi.lalasola.com/posts/<slug>/`
    - `og:type`: `article`, `og:image`: 글의 `image`(없으면 기본 커버 이미지)의 절대 URL
    - JSON-LD: `Article` 스키마 (`headline`, `description`, `datePublished`, `url`, `inLanguage: "ko"`, `image`, `keywords`, `publisher`)
  - **미등록 글 (`/posts/<존재하지-않는-slug>/`)**:
    - 제목: `글을 찾을 수 없습니다 — BEYOND SciFi`
    - `<meta name="robots" content="noindex">`를 추가해 Soft 404 색인을 방지한다.
- JavaScript 캐시 혼합을 방지하기 위해 `site/index.html`의 `app.js` 버전 쿼리를 갱신한다.

## 제외 범위

- 정적 HTML 프리렌더링(SSG) 도입
- Google Search Console 속성 등록, Cloudflare DNS TXT 인증, 사이트맵 수동 제출(운영자 직접 수행)
- 기존 시각 디자인(CSS) 및 화면 레이아웃 변경

## 데이터·API·화면

- `content/index.json`의 스키마 버전(`1`)과 기존 필드 계약, 외부 GitHub API 계약은 변경하지 않는다.
- 콘텐츠 빌드 산출물(`target/`)에 `sitemap.xml` 파일이 추가된다.
- 화면에 보이는 UI 요소는 변경하지 않으며, 문서 `<head>`의 메타 태그와 JSON-LD 스크립트만 추가·갱신한다.

## 검증

- Python 단위 테스트로 `sitemap.xml`의 XML 파싱 유효성, 포함 URL 목록, `<lastmod>` 계산, 특수문자 이스케이프, `SCIFI_SITE_URL` 적용을 검증한다.
- JavaScript 단위 테스트로 홈·전체 목록·분류 목록·글 상세·미등록 글 각각의 메타 정보 및 JSON-LD 생성 결과를 검증한다.
- 로컬 미리보기에서 `/robots.txt`, `/sitemap.xml` 응답 헤더·본문과 각 페이지의 `<head>` 메타 태그·JSON-LD를 확인한다.
- 기존 Python 단위 테스트 6건과 JavaScript 단위 테스트 7건의 회귀 통과를 확인한다.
