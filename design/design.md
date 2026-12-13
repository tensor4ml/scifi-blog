# SCIFI 통합 시스템 설계서

- **설계 상태** Iteration 06 OCI 운영 배포 및 공개 검증 완료.
- **06 기준** [요구사항](../prd/prd06.md) · [구현 계획](../change/change06.md)
- **05 기준** [요구사항](../prd/prd05.md) · [구현 계획](../change/change05.md)
- **04 기준** [요구사항](../prd/prd04.md) · [구현 계획](../change/change04.md) · [헤더 시안 05](../BEYOND-SciFi-header-05.png)
- **03 기준** [요구사항](../prd/prd03.md) · [구현 계획](../change/change03.md) · [전체 시안 07](../BEYOND-SciFi-07.png)
- **운영 기준** 2026-12-12 · `scifi.lalasola.com` · [업데이트 이력](../history/update_history.md)
- **근거 문서** [Iteration 02 요구사항 정의서](../prd/prd02.md) · [Iteration 02 구현 계획서](../change/change02.md) · [초기 요구사항](../prd/prd01.md) · [초기 구현 계획](../change/change01.md)

## 1. 시스템 구성

SCIFI는 GitHub의 Markdown과 이미지를 게시 원본으로 사용하는 정적 웹사이트다. ARM64 Nginx 컨테이너가 HTML·CSS·JavaScript와 공개 콘텐츠를 같은 출처에서 제공한다. OCI 호스트의 별도 작업이 콘텐츠를 검증해 공개본을 교체한다. 콘텐츠 변경은 컨테이너 이미지 배포와 독립적으로 처리한다.

```mermaid
flowchart LR
    U[방문자 브라우저] --> T[Cloudflare Tunnel]
    T -->|scifi.lalasola.com| PG[SCIFI 전용 Gateway 8081]
    T -->|apps.lalasola.com| AG[Gateway 보호 8080]
    AG --> A[기존 보호 서비스]
    PG -->|SCIFI 내부 네트워크| W[SCIFI Nginx 8080]
    W --> V[HTML · CSS · JS · 웹폰트 · 기본 이미지]
    V --> B[브라우저 app.js]
    S -->|Nginx를 통한 인덱스 조회| B
    B --> H[home-03.mjs 분류와 페이지 계산]
    B --> SEO[seo-06.mjs 메타와 JSON-LD]
    B --> M[markdown.js 상세 본문]
    B -->|홈에서만| R[헤더 높이 측정 및 변경 감지]
    R -->|CSS 변수 갱신| C[커버 확장과 헤더 음영]
    W -->|읽기 전용| S[현재 공개 스냅샷]
    O[운영자] --> G[GitHub 게시 브랜치]
    P[OCI 콘텐츠 동기화 작업] -->|커밋 조회 및 콘텐츠 읽기| G
    P -->|게시 결과 기록| G
    P -->|검증 후 활성 버전 교체| S
```

관계형 데이터베이스와 웹 애플리케이션 서버 없이 콘텐츠 파일과 자동 생성 목록으로 공개 데이터를 관리한다. 브라우저 상태는 URL과 페이지 메모리에 두며, 게시 작업의 상태는 OCI의 운영 전용 저장소에 둔다.

## 2. 구성 요소와 데이터 관계

```mermaid
classDiagram
    class Article {
        slug
        category
        title
        publishedAt
        summary
        markdownPath
        image
        author
        readingStatus
    }
    class HomeLayout {
        coverStory
        recommendations
        shelves
    }
    class Shelf {
        title
        position
        books
    }
    class ContentIndex {
        schemaVersion
        revision
        publishedAt
        posts
        home
    }
    class ContentSync {
        checkHead()
        stage()
        validate()
        activate()
        reportStatus()
    }
    class BrowserView {
        loadIndex()
        filterPosts()
        renderHome()
        renderFooter()
        renderArchive()
        renderArticle()
        renderMarkdown()
        applyPageMeta()
    }
    class HomeLists {
        groupPosts(posts)
        pageFor(posts, page)
        formatDate(publishedAt)
    }
    class PageMeta {
        buildPageMeta(context)
    }
    class HeaderLayout {
        headerHeight
        measureHeader()
        observeResize()
    }
    BrowserView --> HeaderLayout : 홈 커버 배치
    BrowserView --> PageMeta : 메타·JSON-LD 계산
    class HomeState {
        pagesByCategory
        postsByCategory
    }
    BrowserView --> HomeLists : 계산 요청
    BrowserView *-- HomeState : 홈에서만 유지
    ContentIndex "1" *-- "0..*" Article
    ContentIndex "1" *-- "1" HomeLayout
    HomeLayout "1" *-- "0..*" Shelf
    HomeLayout --> Article : 대표 글과 추천
    Shelf --> Article : 책 배치
    ContentSync --> ContentIndex : 생성
    BrowserView --> ContentIndex : 조회
```

다이어그램은 논리적 책임과 데이터 관계를 나타낸다. `scripts/sync_content.py`는 GitHub 조회·게시 전환·상태 통지를 맡는다. `scripts/build_content.py`는 `scripts/content_schema.py`로 원본을 검증해 목록(`index.json`)과 사이트맵(`sitemap.xml`)을 생성한다. `site/index.html`은 공통 헤더, 기본 SEO 메타 태그와 초기 로딩 상태를 제공한다. 브라우저의 `app.js`는 인덱스 조회, 화면 분기와 `<head>` 메타 갱신을 맡고, `markdown.js`는 상세 본문의 Markdown을 렌더링한다. 06에서는 HTML의 스타일 참조(`scifi-v1.2.2.css`)를 유지하고 스크립트 참조를 `app.js?v=seo-06`으로 갱신하며, `site/robots.txt`와 `seo-06.mjs`를 추가한다. HomeLists는 `home-03.mjs`, PageMeta는 `seo-06.mjs`의 순수 함수 모음이며 HomeState는 브라우저 메모리에만 존재한다. 스타일을 변경할 때는 배포 파일에 반영하고 새 버전 파일명과 HTML 참조를 함께 변경해 캐시 혼합을 방지한다.

### 2.1 원본 파일 구조

| 경로 | 역할 |
| --- | --- |
| `content/posts/<파일명>.md` | UTF-8 Markdown. 파일 상단은 YAML 메타데이터, 그 다음은 글 본문이다. |
| `content/media/` | 표지, 가로 대표 이미지, 본문 이미지. JPG·PNG·WebP 정적 이미지로 시작한다. |
| `content/home-layout.md` | 커버 스토리, 추천 읽을거리, 운영자 큐레이션의 파일명과 순서를 정의하는 YAML 메타데이터를 담는다. |

| 글 메타데이터 | 형식과 검증 |
| --- | --- |
| `slug` | 필수. 소문자 영문·숫자·하이픈의 고유 식별자. `/posts/<slug>/`를 구성하며 파일명과 독립적이다. 제목·표지를 변경해도 유지한다. |
| `title`, `summary` | 필수. 공백을 정리한 뒤 비어 있지 않은 일반 문자열. |
| `publishedAt` | 필수. `YYYY-MM-DD` 형식의 유효한 달력 날짜. 최신순은 날짜 내림차순, 같은 날짜는 `slug` 오름차순이다. |
| `category` | 필수. `review` 작품 리뷰, `author` 소설가 이야기, `wishlist` 관심 도서, `essay` 기록과 생각 중 하나. |
| `bookTitle`, `author` | `review`·`wishlist`에 둘 다 필수. `author` 분류는 `author` 필드가 필수. `essay`는 공통 필수 항목과 본문으로 게시할 수 있다. |
| `readingStatus` | `review`는 `read` 필수. `wishlist`는 `read` 또는 `unread` 필수. 표시값은 `읽음`, `아직 읽지 않음`이다. |
| `image`, `coverStoryImage` | 선택. `{path, alt}` 형식. `path`는 `content/` 기준 `media/` 하위 파일이며 `alt`는 비어 있지 않아야 한다. |
| `tags` | 선택. 비어 있지 않은 문자열의 배열. 공백을 정리하고 동일한 태그를 중복 표시하지 않는다. |

공개 대상 글은 비어 있지 않은 본문을 가져야 한다. 검증 시 중복 `slug`, 잘못된 필드 자료형, 이미지 누락과 허용 범위 밖 파일 참조를 찾는다. 파일명 변경은 `slug`를 유지하고 배치 파일 참조를 함께 갱신한다. 사용한 글을 삭제할 때는 배치에서 해당 참조를 같은 변경으로 제거한다.

### 2.2 홈 배치 계약

`coverStory`는 최대 한 편, `recommendations`는 최대 세 편이다. `shelves`의 각 항목은 `title`, 1 이상의 고유 정수 `position`, 파일명 배열 `books`를 갖는다. 코너는 `position` 오름차순, 카드는 배열 순서대로 표시한다. 추천과 진열 목록의 같은 배열 안에서는 한 글을 한 번만 참조한다. 서로 다른 코너에는 같은 책을 배치할 수 있다. 진열에는 `review`와 `wishlist` 글을 사용한다. 비어 있는 코너는 숨긴다.

```yaml
coverStory: android-dreams.md
recommendations:
  - foundation.md
  - neuromancer.md
  - left-hand-of-darkness.md
shelves:
  - title: SCIFI의 큐레이션
    position: 1
    books:
      - foundation.md
      - neuromancer.md
      - dune.md
```

파일로 저장할 때 예시의 YAML을 Markdown 상단의 `---` 구분자 사이에 둔다. 파일명은 `content/posts/`의 파일을 가리키며, 생성 목록에서는 이를 `slug`로 변환한다.

## 3. 공개 경로, 파일과 외부 API

06도 기존 스키마 버전 1과 GitHub API 계약을 유지한다. DB, 세션 저장소, 페이지 조회 API를 추가하지 않는다. 정적 JS 모듈(`home-03.mjs`, `seo-06.mjs`)은 로컬과 Nginx 모두에서 JavaScript MIME 형식으로 제공되어야 한다.

| 경로 | 제공 내용과 동작 |
| --- | --- |
| `/`, `/archive/` | 홈과 글 목록의 HTML 진입점. |
| `/posts/<slug>/` | 유효한 형식의 `slug`를 정적 상세 진입점에 연결한다. 활성 목록에 글이 없으면 브라우저가 삭제 또는 미등록 안내와 목록 링크를 표시하고 `<meta name="robots" content="noindex">`를 설정한다. 정적 상세 진입점의 응답과 화면의 글 존재 확인은 별개다. |
| `/robots.txt` | 검색 크롤러 정책(`Allow: /`, `Disallow: /healthz`)과 `Sitemap: https://scifi.lalasola.com/sitemap.xml`을 `text/plain` 및 `Cache-Control: no-cache`로 제공한다. |
| `/sitemap.xml` | 활성 스냅샷의 `sitemap.xml`을 `application/xml; charset=utf-8` 및 `Cache-Control: no-cache`로 제공한다. 홈, 전체 목록, 4개 분류 목록과 모든 공개 글 상세 URL 및 `<lastmod>`를 포함한다. |
| `/assets/fonts/`, `/assets/images/` | `site/assets/`에 포함된 폰트와 저작권·라이선스 문서, 커버·배경 이미지를 사이트와 같은 출처에서 제공한다. |
| `/content/index.json` | 활성 리비전의 콘텐츠 인덱스. 정수 `schemaVersion`은 `1`, `revision`은 공개된 커밋 SHA다. `posts` 배열에 글별 `publishedAt`, 카드와 필터에 필요한 필드 및 `markdownPath`를 넣고, `home`에 `coverStory`, `recommendations`, `shelves`의 글 식별자를 넣는다. |
| `/content/<revision>/posts/<slug>.md` | 해당 글의 공개 Markdown. 리비전이 활성본과 일치할 때만 제공한다. |
| `/content/<revision>/media/<경로>` | 같은 공개본의 이미지. 본문의 로컬 이미지 참조는 이 경로 기준으로 해석한다. |
| `/healthz` | SCIFI 정적 웹 서버 헬스 체크. 콘텐츠 정상 여부는 내부 스모크 점검에서 인덱스와 대표 파일의 응답으로 별도 확인한다. |

HTML 진입점은 `Cache-Control: no-cache`로 재검증한다. 공개 콘텐츠 인덱스와 리비전별 콘텐츠도 재검증한다. CSS는 버전이 포함된 파일명으로 제공한다. 이전 무버전 CSS가 Cloudflare에 캐시되어 새 HTML과 혼합된 사례가 있으므로 CSS 변경 시 파일명과 HTML 참조를 함께 갱신한다. JavaScript 진입점에는 버전 쿼리를 사용한다.

외부 API 호출은 OCI 게시 작업에서만 수행한다. 대상 저장소에 설치한 GitHub App에서 `Contents: read`, `Commit statuses: write`를 부여한다. 설치 토큰 발급 → 설정된 브랜치의 최신 커밋 조회 → 해당 SHA의 콘텐츠 읽기 → 같은 SHA의 `scifi/content-sync` 상태 업데이트 순서로 처리한다. 상태는 `pending`, `success`, `failure`를 사용하고, GitHub에 표시하는 오류는 짧은 요약과 가능한 경우 관련 파일명을 포함한다.

## 4. 동기화와 공개 전환

```mermaid
sequenceDiagram
    participant G as GitHub
    participant P as OCI 동기화 작업
    participant S as 스냅샷 저장소
    participant W as SCIFI Nginx
    participant B as 방문자
    P->>P: 타이머 실행 및 작업 잠금
    P->>G: 게시 브랜치 커밋 확인
    alt 이미 공개한 커밋
        P->>G: 상태 전송 대기가 있을 때만 재전송
    else 콘텐츠 변경
        P->>G: pending 상태 기록 및 커밋 콘텐츠 요청
        P->>S: 준비 디렉터리에서 검증 및 목록 생성
        alt 검증 성공
            P->>S: 동일 파일시스템에서 활성 버전 교체
            P->>W: 인덱스 및 대표 파일 스모크 점검
            alt 응답 정상
                P->>G: success 상태 기록
            else 점검 실패
                P->>S: 직전 활성 버전 복구
                P->>G: failure 상태 기록
            end
        else 검증 실패
            P->>G: failure 상태 기록
        end
    end
    B->>W: 활성 인덱스와 해당 리비전 파일 요청
```

- 기본 확인 주기는 5분이다. 한 실행이 활성 교체까지 완료한 뒤 다른 작업이 시작되도록 잠금을 적용한다. 내려받는 동안 브랜치가 바뀌었으면 해당 파일 묶음의 공개를 건너뛰고 다음 실행에서 새 헤드를 확인한다.
- 호스트의 콘텐츠 루트는 준비 작업 공간, 커밋별 보관본, 운영 상태, 현재 버전을 가리키는 `current`로 구성한다. 한 보관본 안에는 `index.json`, `sitemap.xml`과 해당 리비전 명의 하위 콘텐츠 폴더가 있다. 같은 파일시스템에서 `current`를 원자적으로 바꾼다. Nginx는 `current` 아래 인덱스·사이트맵과 현재 리비전의 글·이미지만 제공한다. 준비 공간·이전 보관본·이력·비밀 파일은 공개 경로에 매핑하지 않는다.
- 일시적인 네트워크 오류는 다음 실행에서 재시도한다. 같은 커밋에서 확정된 검증 오류는 GitHub에 한 번 기록하고 소스가 수정된 뒤 다시 평가한다. API 상태 기록이 실패하면 로컬에 저장해 재전송하며, 아직 GitHub 커밋을 확인할 수 없는 장애는 호스트 로그에서 확인한다.
- 승인된 공개본을 수동으로 되돌릴 때는 타이머를 먼저 중지하고 직전 보관본으로 활성 위치를 교체한 뒤 내부 응답을 확인한다. 수정된 게시 커밋을 준비한 후 동기화를 재개한다.

## 5. 화면 배치와 방문자 상태

| 영역 | 데스크톱 기준 | 좁은 화면과 접근성 |
| --- | --- | --- |
| 헤더 | 큰 BEYOND와 작은 SciFi를 제호로 사용한다. SciFi는 앰버 골드이며 F는 빨간색이다. 제호와 메뉴 다섯 개를 한 줄로 배치하고 제작 표기를 푸터 저작권으로 대체한다. 흰색 한글 아래 골드 영문 라벨을 둔다. 순서는 작품 리뷰 / REVIEWS, 소설가 이야기 / AUTHORS, 관심 도서 / WISHLIST, 기록과 생각 / ESSAYS, 전체 목록 / ARCHIVE다. 헤더와 목록의 검색 UI는 제외한다. | 모바일에서는 메뉴를 3개와 2개씩 두 줄로 배열한다. 읽는 순서와 탭 순서를 맞추고, 분류 또는 전체 목록에 해당하는 메뉴에 `aria-current`를 적용한다. |
| 홈 상단 | 행성과 설원 위 왼쪽에는 커버 스토리 라벨·제목 링크·요약·기존 한영 소개 전문을, 오른쪽에는 번호와 제목 링크로 구성한 추천 목록을 둔다. | 커버 다음에 추천을 쌓는다. 좌우 음영으로 글자를 보호하며 커버 전체에 이미지 역할을 지정하지 않는다. |
| 홈 큐레이션 | 지정 순서대로 테두리 없는 카드 4개를 한 줄에 둔다. 왼쪽은 세로 이미지, 오른쪽은 제목 링크·작가·요약, 우측 하단은 읽음 또는 아직 읽지 않음이다. 현재 3건만 표시하며 시안용 작품은 추가하지 않는다. | 768px에서 2열, 390·320px에서 1열이다. 이미지가 없으면 글이 전체 폭을 쓴다. 제목 링크 한 곳만 탭으로 방문한다. |
| 분류별 목록 | 기존 하단 요약과 테마 탐색을 제거한다. 작품 리뷰·소설가 이야기·관심 도서·기록과 생각 순으로 2열 2행에 놓는다. 각 행은 왼쪽 제목 링크와 오른쪽 게시일만 표시한다. | 모바일 1열에서 같은 순서를 유지한다. 긴 제목을 줄바꿈하고 날짜와 겹치지 않게 한다. |
| 홈 푸터 | 도시 실루엣 아래 왼쪽에 책과 별 심벌과 BEYOND SciFi, 오른쪽에 저작권과 인용문을 둔다. | 모바일은 로고 다음에 문구를 쌓는다. 심벌은 빈 대체 텍스트로 중복 낭독을 피한다. |
| 전체 목록·글 상세 | 글 목록 및 분류·태그 탐색에 공통 색상과 서체를 사용한다. 상세 제목·요약·본문을 읽기 좋은 글줄 폭에 놓는다. | 글 목록은 좁은 폭에서 한 열로 표시한다. 긴 코드와 표는 해당 영역에서 스크롤한다. 링크와 메뉴의 키보드 포커스를 표시한다. |

헤더에는 04의 시안 05를 적용한다. 나머지 영역은 03의 시안 07에 맞춰 딥 네이비 배경과 앰버 강조색을 사용한다. 전체 목록과 상세에는 공통 헤더와 색상만 적용한다. 일반 텍스트 대비를 4.5:1 이상으로 유지하고 포커스와 동작 줄이기 설정을 지원한다.

푸터는 아래 순서로 줄을 나눈다. 저작권 명의는 요청한 철자를 유지하며 운영 도메인은 변경하지 않는다. 영문 인용에 `lang="en"`을 지정한다.

1. © 2026 lalalsola.com. All rights reserved.
2. “지금 우리 삶의 가장 슬픈 면은 과학이 지식을 모으는 속도가 사회가 지혜를 모으는 속도보다 빠르다는 것이다.”
3. “The saddest aspect of life right now is that science gathers knowledge faster than society gathers wisdom.”
4. 아이작 아시모프 · Isaac Asimov

인용문은 [출처 기록](https://quoteinvestigator.com/2022/02/07/science-wisdom/)을 참고한다. 문구가 길어지므로 좁은 화면에서도 글자가 자연스럽게 줄바꿈하고 가로로 넘치지 않아야 한다.

### 5.1 브라우저 조회 및 표시

```mermaid
sequenceDiagram
    participant B as 브라우저
    participant W as SCIFI 웹 서버
    B->>W: 홈·목록·글 상세 요청
    W-->>B: HTML과 로컬 정적 자산
    B->>W: GET /content/index.json
    W-->>B: 기존 콘텐츠 인덱스
    alt 홈
        B->>W: 지정된 커버 이미지 또는 화면 폭에 맞는 기본 커버 요청
        opt ResizeObserver 지원 및 최초 측정 성공
            B->>B: 헤더 높이를 홈에 전달하고 그라데이션 활성화
            loop 헤더 높이가 바뀔 때
                B->>B: 커버 배치 변수만 갱신
            end
        end
        B->>W: 큐레이션 이미지와 도시 배경 및 심벌 요청
        B->>B: 인덱스를 네 분류로 나누고 각각 첫 페이지 표시
        loop 분류별 페이지 이동
            B->>B: 선택한 분류만 페이지 계산 후 목록과 버튼 갱신
            B->>B: 현재 번호에 포커스 복원 및 변경 안내
        end
    else 전체 목록
        B->>B: URL의 q·category·tag로 기존 필터 적용
    else 등록된 글 상세
        B->>W: markdownPath의 본문 요청
        W-->>B: Markdown 본문
        B->>B: 기존 Markdown 렌더러로 표시
    end
```

`/archive/?q=…&category=…&tag=…`의 기존 주소 계약을 유지한다. `q`는 제목·작품명·작가명의 대소문자를 구분하지 않는 부분 일치에 사용하며 `category`·`tag`와 함께 적용한다. 초기화 링크는 `/archive/`로 이동한다. 로딩은 초기 안내, 빈 목록은 초기화 링크, 미등록 글은 전체 목록 링크로 표시하며 콘텐츠 요청 오류에는 오류 안내를 표시한다. 방문자 상태는 URL과 페이지 메모리를 사용한다.

홈의 `renderHome`은 기존 인덱스에서 커버·추천·큐레이션 참조를 찾고 분류 목록과 `renderFooter`를 이어서 표시한다. 제목과 요약은 이스케이프하고 링크의 slug는 URL 인코딩한다.

- `groupPosts`는 review, author, wishlist, essay 배열에 한 번씩 분배한다. 빌드 시 정해진 게시일 내림차순과 같은 날짜의 slug 오름차순을 보존한다. `formatDate`는 시간대 변환 없이 YYYY.MM.DD로 표시하고 time의 datetime 속성은 publishedAt 원문을 쓴다.
- 홈 진입과 새로고침 시 각 분류는 1쪽에서 시작한다. `pageFor`는 빈 배열이면 안내만 반환하고 나머지는 전체 건수를 10으로 나눠 올림한 마지막 쪽과 1 사이로 요청값을 제한한다. 시작 인덱스는 (현재 쪽 − 1) × 10이며 최대 10건을 표시한다.
- 11건부터 분류 이름이 붙은 이전·번호·다음 탐색을 제공한다. 양 끝의 불가능한 이동은 비활성화하고 현재 번호에 `aria-current="page"`를 둔다. 선택한 목록만 다시 그린 뒤 스크롤을 유지하고 현재 번호에 포커스를 복원한다. 분류와 쪽 번호 변경을 보조 기술에 알린다. 다른 분류의 상태와 URL은 그대로 두며 네트워크 요청을 추가하지 않는다.

### 5.2 웹폰트와 이미지

- **웹폰트** `site/assets/fonts/`에 네이버 공식 나눔스퀘어 네오 정적 WOFF2 400·700·800과 저작권 고지, SIL OFL 1.1 전문을 둔다. 같은 출처에서 로드하고 `font-display: swap`을 지정한다. 홈·목록·상세 모두 기존 `NanumSquareNeo, 'Apple SD Gothic Neo', sans-serif`와 본문 400·메뉴 700·제목 800을 유지한다. 버튼과 한글 인용에도 적용한다. 시안과 줄바꿈이 다르면 글 영역과 여백을 조정한다. 자간이 넓은 기하학적 산세리프는 헤더와 푸터의 영문 워드마크에만 적용한다.
- **커버** 콘텐츠의 `coverStoryImage`와 대체 텍스트를 우선 사용한다. 지정값이 없으면 `site/assets/images/`에 둔 `planet-03.webp`와 `planet-mobile-03.webp` 중 뷰포트에 맞춰 한 버전만 우선 로드한다. 기본 커버와 미래 도시 배경은 장식 이미지로 처리한다.
- **작품 이미지** 큐레이션의 세 작품 일러스트는 `content/media/`에 두고 기존 `image.path`와 `image.alt`를 사용한다. 추천은 텍스트 링크로 제공한다. 카드 이미지의 비율을 CSS로 확보하고 화면 아래의 카드와 Markdown 이미지는 지연 로드한다. 본문 이미지는 기존 리비전·경로 검증을 통과한 경우에만 표시한다.
- **하단 자산** 글자가 없는 `skyline-03.webp`와 [투명 심벌 원본](../BEYOND-SciFi-logo.png)에서 만든 `book-star-03.webp`를 사용한다.
- **전송 크기** 새 시각 자산은 WebP 또는 AVIF를 우선 적용한다. 초기 목표는 데스크톱 기본 커버 250 KB, 모바일 기본 커버 150 KB, 도시 배경 60 KB, 카드 썸네일 장당 80 KB 이하다. 목표를 초과한 경우 실제 전송 크기와 사유를 검증 결과에 기록한다.

### 5.3 Iteration 04 · 헤더와 커버

**화면 상태** — 공통 헤더는 기본적으로 어두운 단색이다. 목록·상세·로딩·인덱스 오류 화면은 이 상태를 유지한다. 홈에서는 `renderHome`이 커버를 만든 뒤 헤더의 패딩과 테두리를 포함한 실제 높이 H를 측정한다. `ResizeObserver`를 사용할 수 있고 H가 양수일 때만 홈 루트에 `--header-height`를 설정하고 헤더의 단색 배경을 그라데이션으로 전환한다. 이 값은 현재 문서에만 유지한다.

**공간 배치** — 헤더를 문서 흐름에 두고 커버보다 앞에 그린다. 홈의 `.feature` 상단 바깥 여백은 −H, 상단 안쪽 여백과 최소 높이는 각각 기존 값에 H를 더한다. 그러면 배경 상단은 페이지 맨 위에 닿고 본문과 큐레이션의 위치는 유지된다. 폰트 로드나 화면 회전으로 높이가 바뀌면 홈의 변수만 갱신한다. 측정 대상 헤더 자체의 높이는 이 변수에 의존하지 않는다.

**음영과 접근성** — 헤더의 장식용 가상 요소는 메뉴 아래 여백까지 이어진다. 검정 불투명도는 상단 약 92%, 한글 메뉴 뒤 75%, 영문 뒤 60%, 커버 라벨 직전 0%를 기준으로 한다. 경계선을 두지 않는다. 기존 본문 음영과 연결하고 밝은 커버에서 대비가 부족하면 메뉴 뒤 음영을 강화한다. 가상 요소는 포인터 입력을 받지 않으며 제호와 메뉴 글자는 완전히 불투명하다. 현재 메뉴에는 밑줄을, 키보드 포커스에는 외곽선을 표시한다.

**반응형과 자산** — 1100px 초과는 제호와 메뉴 한 줄, 761~1100px은 제호 아래 메뉴 한 줄, 760px 이하는 제호 아래 메뉴 3개와 2개로 배치한다. 모바일에서는 마지막 메뉴 행까지 음영을 유지한다. 기존 커버 한 장을 사용하고 필요하면 초점만 조정한다. 헤더는 글자 로고만 사용하며 푸터 심벌과 파비콘은 유지한다.

### 5.4 Iteration 06 · 검색엔진 최적화(SEO) 메타와 크롤러 안내

- **크롤러 정책과 사이트맵** — `site/robots.txt`는 공개 경로 수집을 허용하고 `/healthz`를 제외하며 `https://scifi.lalasola.com/sitemap.xml`을 안내한다. `scripts/build_content.py`는 빌드 시 Sitemaps 0.9 규격의 `sitemap.xml`을 스냅샷 루트에 생성한다. 기준 도메인은 `--site-url` 인자, 환경변수 `SCIFI_SITE_URL`, 기본값 `https://scifi.lalasola.com` 순으로 결정한다. `<lastmod>`는 글 상세에 `publishedAt`, 홈·전체 목록·분류 목록에 해당 범위의 최신 `publishedAt`을 기록한다(글이 없는 분류는 생략).
- **기본 메타와 동적 갱신** — `site/index.html`에 Google Search Console 소유권 인증용 `google-site-verification` 메타 태그와 기본 `description`, `canonical`, Open Graph(`og:*`), Twitter Card(`twitter:*`)를 둔다. 브라우저의 `seo-06.mjs`(`buildPageMeta`)는 경로와 인덱스를 바탕으로 페이지별 메타를 계산하고 `app.js`(`applyPageMeta`)가 `<head>`에 반영한다.
  - 홈(`/`): `BEYOND SciFi`, 사이트 소개, `og:type="website"`, `coverStoryImage` 또는 `/assets/images/planet-03.webp` 절대 URL, `WebSite` JSON-LD.
  - 목록(`/archive/`): 분류 지정 시 `<분류명> — BEYOND SciFi`, 미지정 시 `전체 목록 — BEYOND SciFi`. `canonical`은 `category`만 유지하고 `q`·`tag` 파라미터는 제외한다.
  - 글 상세(`/posts/<slug>/`): `<글 제목> — BEYOND SciFi`, `summary`, `og:type="article"`, 글의 `image` 또는 기본 이미지 절대 URL, `Article` JSON-LD(`headline`, `description`, `datePublished`, `url`, `inLanguage`, `image`, `keywords`, `publisher`).
  - 미등록 글: `글을 찾을 수 없습니다 — BEYOND SciFi`와 `<meta name="robots" content="noindex">`를 적용해 Soft 404 색인을 방지한다.
- **운영 동기화 경계** — 앱 이미지에 `site/robots.txt`, `seo-06.mjs`, 갱신된 `index.html`·`app.js`·`deploy/nginx/site.conf`를 포함하고, OCI 호스트의 콘텐츠 동기화 스크립트(`scripts/build_content.py`)도 함께 갱신해 이후 콘텐츠 변경 시 앱 재배포 없이 `sitemap.xml`이 자동 갱신되도록 한다.

## 6. 운영 경계와 로그

헤더 측정 실패 시 기본 단색 배경과 기존 커버 배치를 유지한다. 커버 이미지 로드 실패 시 어두운 바탕에서 메뉴와 본문을 읽을 수 있어야 한다. 인덱스 요청 실패는 기존 오류 안내로 처리한다. 빈 분류는 정상 상태로 처리한다. 브라우저 로그 수집 API를 추가하지 않으며 기존 서버 로그 경계를 유지한다.

- **운영 이미지** 2026-12-13 배포된 SCIFI 앱은 `lalasola/scifi:1.2.4-20261213`이다. 공개 Gateway는 `lalasola/scifi:1.0.0`을 유지한다. 저장소의 `deploy/compose.yml`에는 앱 태그 `lalasola/scifi:1.0.0`이 남아 있으므로 현재 운영 구성은 OCI의 `/opt/lalasola/applications/scifi/deploy/compose.yml`과 배포 이력을 확인한다.
- **공개 경계** Cloudflare Tunnel의 SCIFI hostname은 별도 컨테이너 `scifi-public-gateway:8081`로 연결된다. 전용 Gateway는 SCIFI hostname을 받아 내부 `172.30.4.2:8080`만 대상으로 삼는다. `apps.lalasola.com`은 기존 보호 Gateway의 `8080`과 Cloudflare Access를 사용한다. SCIFI 컨테이너는 전용 내부 네트워크와 읽기 전용 콘텐츠 마운트를 사용하고 호스트 포트를 공개하지 않는다. [공개 Gateway 구성](../deploy/gateway/compose.yml)
- **게시 경계** 콘텐츠 게시 작업에는 대상 저장소용 자격 증명과 작업 디렉터리 권한만 부여한다. GitHub 원본의 콘텐츠에서 배포 스크립트를 실행하지 않는다. Markdown 원시 HTML은 비활성화하고, 메타데이터는 텍스트로 표시한다. 링크는 안전한 스킴, 이미지는 검증된 같은 출처 경로를 사용한다.
- **오류 로그** Python 런타임, GitHub API 연동, 파싱·검증·공개 전환 예외는 `logs/error.log`에 시각, 단계, 커밋, 관련 파일과 상세 Traceback을 남긴다. 인증 정보, 요청 헤더의 비밀값, 전체 응답 본문은 로그와 GitHub 상태에서 제외한다. Nginx 및 Gateway는 각 서비스의 HTTP 오류 로그를 남기며, 스모크 점검에서 발생한 서비스 연동 오류는 게시 작업 오류 로그에도 기록한다.
- **배포 순서** 현행 Gateway·네트워크·Tunnel·Access 설정을 점검하고 백업한다. 이미지 체크섬과 ARM64 동작, Nginx 설정과 헬스 체크, 내부 라우팅과 보호 서비스 회귀를 확인한다. 외부 공개 승인 후에 SCIFI의 Tunnel route와 DNS를 등록한다. 콘텐츠 문제는 직전 보관본, 화면 코드 문제는 직전 이미지, 공개 경계 문제는 SCIFI route 비활성화로 대응한다.

## 7. 인수 검증

| 범위 | 확인할 결과 |
| --- | --- |
| 홈 단위 테스트 | `node --test tests/home-03.test.mjs`로 0건 안내, 10건 탐색 숨김, 11·20·21건의 마지막 쪽 1·10·1건, 범위 보정, 같은 날짜 순서와 독립 이동을 검증한다. `uv run python -m unittest discover -s tests`로 기존 회귀 테스트를 수행한다. |
| 홈 통합 검증 | 실제 3건과 별도 4건 테스트 자료로 배치를 비교한다. 두 분류를 각각 이동해 다른 목록과 포커스, 추가 요청 여부를 확인한다. 커버 한영 원문, 긴 제목과 날짜, 저작권 철자, 인용문, 모듈 응답 형식을 확인한다. |
| 콘텐츠 계약 | 네 분류의 콘텐츠를 빌드하고 기존 커버·추천·큐레이션 순서, 새 제목, 이미지 URL과 대체 텍스트를 확인한다. 작품 정보나 이미지가 없는 기존 글의 표시, 읽음 상태와 잘못된 홈 참조를 확인한다. |
| 공개 전환 | 개발용 콘텐츠 추가·수정·삭제를 한 컨테이너에서 확인한다. GitHub 상태와 활성 리비전이 일치하고 실패 시 기존 공개본이 유지된다. |
| 화면 | 1440px, 768px, 390px, 320px에서 홈·목록·상세를 확인한다. 한영 라벨, 검색 UI 제외, 이미지를 포함한 대비와 가로 넘침, 키보드 포커스, 동작 줄이기, 기존 `q` URL, 분류·태그 조합과 오류 안내를 검증한다. |
| 폰트·이미지 | 캐시를 끈 데스크톱·모바일 브라우저에서 같은 출처의 폰트, 실제 렌더링 서체·굵기, 폰트 응답이 지연될 때 대체 서체 전환을 확인한다. 화면 폭에 따른 단일 커버 요청, 초기 전송량, 파일별 목표 크기와 지연 로딩을 확인한다. |
| 배포 | 호스트 포트 비공개, 기존 보호 서비스 및 접근 경계, SCIFI 헬스 체크와 롤백을 검증한다. 공개 승인 후 외부에서 HTTPS와 인증 정책을 확인한다. |

### 7.1 Iteration 03 검증 범위

- 로컬에서 Python 6건과 JavaScript 7건을 통과했다. 1440·768·390·320px에서 홈·목록·상세를 확인했다. 4번째 카드와 분류별 복수 페이지는 테스트 데이터로 확인했다.
- OCI에서 SCIFI 컨테이너의 상태와 내부 인덱스 조회를 확인했다. 공개 브라우저에서 HTML과 정적 파일 7개를 대조하고 폰트 3종, 모바일 커버, 푸터를 확인했다. [배포 이력](../history/update_history.md)에 이전 이미지와 백업 위치가 있다.
- 콘텐츠 원본은 `tensor4ml/scifi-blog`의 `main`이다. 03 배포에서는 기존 콘텐츠 리비전을 유지했다. 네트워크와 Cloudflare 접근 정책은 이번 변경 범위에서 제외했다.

### 7.2 Iteration 04 인수 기준과 검증 범위

[배포 기록](../history/update_history.md)에 로컬 테스트와 공개 검증 결과를 구분해 기록했다. 실제 구현에서는 `extendHomeCover()`가 헤더의 border box를 관찰하며 내부 함수 `measureHeader()`가 높이와 `over-cover` 상태를 갱신한다. 아래 항목 중 모든 배경의 대비 수치와 실물 모바일 기기 검증은 별도 기록이 없다.

- 1440·768·390·320px 및 1100px와 760px 경계 양쪽에서 웹폰트 로드 전후와 화면 크기 변경 후의 헤더 높이, 커버 상단 좌표, 본문 겹침과 가로 넘침을 확인한다.
- 시안 05와 비교해 행성·탐사자 위치와 음영의 연속성을 확인한다. 기본 커버, 밝은 사용자 지정 커버, 이미지 실패 상태에서 일반 글자 대비가 4.5:1 이상인지 확인한다.
- 홈·목록·상세와 오류 상태에서 홈 링크, 한영 메뉴, 현재 메뉴, 키보드 포커스와 추천 링크를 점검한다. 실제 나눔스퀘어 네오 굵기와 푸터 심벌도 확인한다.
- 새 CSS와 JS 응답 및 최초 커버 한 장 요청을 확인한다. 7절의 Python·JavaScript 회귀 테스트와 분류별 독립 페이지 이동 검증을 수행한다.

### 7.3 Iteration 05 인수 기준

- 홈 푸터의 한글·영문 문구와 작가명을 요구사항과 대조하고 기존 작품명 표시가 제거됐는지 확인한다.
- 1440·768·390·320px에서 줄바꿈, 가로 넘침, 저작권, 로고, 기존 한글 폰트와 영문 언어 속성을 확인한다.
- HTML의 JavaScript 버전 참조와 실제 응답을 확인하고 기존 Python 및 JavaScript 회귀 테스트를 실행한다.

### 7.4 Iteration 06 인수 기준

- `uv run python -m unittest discover -s tests`로 기존 회귀 6건과 `sitemap.xml` 생성·XML 파싱 유효성·필수 URL·`<lastmod>`·`SCIFI_SITE_URL` 오버라이드 테스트를 통과한다.
- `node --test tests/home-03.test.mjs tests/seo-06.test.mjs`로 기존 홈 7건과 홈·목록·분류·상세·미등록 글의 메타 및 JSON-LD 계산 테스트를 통과한다.
- 로컬 미리보기와 운영 배포 후 `/robots.txt`와 `/sitemap.xml`의 HTTP 200, MIME 형식(`text/plain`, `application/xml`), `Cache-Control: no-cache`, 실제 URL 목록을 확인한다.
- 홈, `/archive/`, `/archive/?category=review&q=test`, 글 상세, 미등록 글에서 `<title>`, `description`, `canonical`, `og:*`, `twitter:*`, `robots`, JSON-LD가 명세대로 갱신되고 기존 화면 회귀가 없는지 확인한다.
