# SCIFI 통합 시스템 설계서

**설계 상태** Iteration 01 운영 반영  
**대상** Iteration 01 · `scifi.lalasola.com`  
**근거 문서** [요구사항 정의서](../prd/prd01.md) · [구현 계획서](../change/change01.md)

## 1. 시스템 구성

SCIFI는 GitHub의 Markdown과 이미지를 게시 원본으로 사용하는 정적 웹사이트다. ARM64 Nginx 컨테이너가 HTML·CSS·JavaScript와 공개 콘텐츠를 같은 출처에서 제공한다. OCI 호스트의 별도 작업이 콘텐츠를 검증해 공개본을 교체한다. 콘텐츠 변경은 컨테이너 이미지 배포와 독립적으로 처리한다.

```mermaid
flowchart LR
    U[방문자 브라우저] --> T[Cloudflare Tunnel]
    T -->|scifi.lalasola.com| PG[SCIFI 전용 Gateway 8081]
    T -->|apps.lalasola.com| AG[Gateway 보호 8080]
    AG --> A[기존 보호 서비스]
    PG -->|SCIFI 내부 네트워크| W[SCIFI Nginx 8080]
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
        renderMarkdown()
    }
    ContentIndex "1" *-- "0..*" Article
    ContentIndex "1" *-- "1" HomeLayout
    HomeLayout "1" *-- "0..*" Shelf
    HomeLayout --> Article : 대표 글과 추천
    Shelf --> Article : 책 배치
    ContentSync --> ContentIndex : 생성
    BrowserView --> ContentIndex : 조회
```

다이어그램은 논리적 책임과 데이터 관계를 나타낸다. Python의 `scripts/sync_content.py`가 GitHub 조회·게시 전환·상태 통지를 맡고, `scripts/content_schema.py`가 원본 검증과 목록 생성을 맡는다. 브라우저에서는 `content.js`가 콘텐츠를 읽고 `views.js`가 화면을 렌더링하며 `app.js`가 현재 페이지, 검색 입력, 표시 상태를 연결한다.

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
  - title: 밤의 도서관
    position: 1
    books:
      - foundation.md
      - neuromancer.md
      - dune.md
```

파일로 저장할 때 예시의 YAML을 Markdown 상단의 `---` 구분자 사이에 둔다. 파일명은 `content/posts/`의 파일을 가리키며, 생성 목록에서는 이를 `slug`로 변환한다.

## 3. 공개 경로, 파일과 외부 API

| 경로 | 제공 내용과 동작 |
| --- | --- |
| `/`, `/archive/` | 홈과 글 목록의 HTML 진입점. |
| `/posts/<slug>/` | 유효한 형식의 `slug`를 정적 상세 진입점에 연결한다. 활성 목록에 글이 없으면 브라우저가 삭제 또는 미등록 안내와 목록 링크를 표시한다. 정적 상세 진입점의 응답과 화면의 글 존재 확인은 별개다. |
| `/content/index.json` | 활성 리비전의 콘텐츠 인덱스. 정수 `schemaVersion`은 `1`, `revision`은 공개된 커밋 SHA다. `publishedAt`은 해당 공개본을 적용한 시각이다. `posts` 배열에 카드와 검색에 필요한 필드 및 `markdownPath`를 넣고, `home`에 `coverStory`, `recommendations`, `shelves`의 글 식별자를 넣는다. |
| `/content/<revision>/posts/<slug>.md` | 해당 글의 공개 Markdown. 리비전이 활성본과 일치할 때만 제공한다. |
| `/content/<revision>/media/<경로>` | 같은 공개본의 이미지. 본문의 로컬 이미지 참조는 이 경로 기준으로 해석한다. |
| `/healthz` | SCIFI 정적 웹 서버 헬스 체크. 콘텐츠 정상 여부는 내부 스모크 점검에서 인덱스와 대표 파일의 응답으로 별도 확인한다. |

공개 목록과 콘텐츠는 브라우저 및 Cloudflare에서 재검증한다. 버전이 파일명에 반영된 CSS·JS는 길게 캐시할 수 있다. 앱이 인덱스를 읽은 뒤 콘텐츠 리비전이 바뀌면 최신 인덱스를 한 번 다시 읽고 현재 리비전의 파일을 요청한다. 업데이트된 목록에 글이 없다면 삭제 안내를 표시하고, 목록 또는 본문 요청이 계속 실패하면 재시도 가능한 오류 화면을 표시한다.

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
- 호스트의 콘텐츠 루트는 준비 작업 공간, 커밋별 보관본, 운영 상태, 현재 버전을 가리키는 `current`로 구성한다. 한 보관본 안에는 `index.json`과 해당 리비전 명의 하위 콘텐츠 폴더가 있다. 같은 파일시스템에서 `current`를 원자적으로 바꾼다. Nginx는 `current` 아래 인덱스와 현재 리비전의 글·이미지만 제공한다. 준비 공간·이전 보관본·이력·비밀 파일은 공개 경로에 매핑하지 않는다.
- 일시적인 네트워크 오류는 다음 실행에서 재시도한다. 같은 커밋에서 확정된 검증 오류는 GitHub에 한 번 기록하고 소스가 수정된 뒤 다시 평가한다. API 상태 기록이 실패하면 로컬에 저장해 재전송하며, 아직 GitHub 커밋을 확인할 수 없는 장애는 호스트 로그에서 확인한다.
- 승인된 공개본을 수동으로 되돌릴 때는 타이머를 먼저 중지하고 직전 보관본으로 활성 위치를 교체한 뒤 내부 응답을 확인한다. 수정된 게시 커밋을 준비한 후 동기화를 재개한다.

## 5. 화면 배치와 방문자 상태

| 영역 | 데스크톱 기준 | 좁은 화면과 접근성 |
| --- | --- | --- |
| 헤더 | 첨부 시안의 상단 안내 줄, SCIFI 제호와 제작 크레딧, 한글·영문 메뉴와 우측 검색창을 배치한다. 메뉴는 작품 리뷰, 소설가 이야기, 관심 도서, 기록과 생각, 전체 목록 순이다. | 메뉴와 검색의 시각 순서가 탭 순서와 일치한다. 너비가 부족하면 메뉴와 검색을 다음 줄로 배치한다. |
| 홈 상단 | 왼쪽 커버 스토리와 오른쪽 추천 읽을거리를 약 2:1로 배치한다. 추천 카드에는 오른쪽 표지와 읽음 상태를 함께 둔다. | 커버 스토리 다음에 추천 읽을거리를 세로로 배치한다. 가로 이미지가 없으면 텍스트 중심의 커버 스토리를 사용한다. |
| 홈 큐레이션 | 붉은 리본 제목 아래 최대 4열. 시안 대조용 여덟 권은 4열 2행으로 보인다. 카드 안에서는 표지가 왼쪽, 제목·작가·한 줄 소개·읽음 상태가 오른쪽이다. | 화면 폭에 맞춰 카드 열 수를 줄인다. 카드에 이미지가 없으면 같은 위치에 텍스트 중심의 기본 카드가 표시된다. |
| 홈 하단 | 소설가 이야기의 프로필 카드, 기록과 생각의 최신 글 텍스트 목록, 테마 태그 순으로 배치한다. | 세로 배치에서도 같은 읽기 순서를 유지한다. 빈 코너는 숨긴다. |
| 전체 목록과 상세 | 목록에서 검색, 분류, 태그를 조합할 수 있다. 상세는 글 정보와 본문에 읽기 편한 폭과 줄 간격을 적용한다. | 링크와 입력에 명확한 포커스 표시를 적용한다. 읽음 상태는 색상과 텍스트로 전달한다. |

첨부한 원본 SCIFI 시안에서 색상과 구성, 섹션 순서를 확인한다. 밝은 종이색, 검은 제목, 붉은 강조색을 사용하며 CSS는 SCIFI용으로 구현한다. 시안 대조는 동일한 화면 폭의 데스크톱 캡처로 진행한다.

검색 상태는 `/archive/?q=…&category=…&tag=…`에 저장한다. 검색은 제목·작품명·작가명의 공백을 정리하고 영문 대소문자를 구분하지 않는 부분 일치다. 분류와 태그 필터는 검색과 함께 적용한다. 필터 초기화는 `/archive/`로 돌아간다. 페이지가 콘텐츠를 읽는 동안에는 로딩, 필터 결과가 비어 있으면 초기화 안내, 콘텐츠 요청 실패 시 재시도, 삭제된 글에는 목록 이동 상태를 표시한다. 방문자 계정이나 로그인 세션을 운영하지 않는다.

## 6. 운영 경계와 로그

- **공개 경계** Cloudflare Tunnel의 SCIFI hostname은 별도 컨테이너 `scifi-public-gateway:8081`로 연결된다. 전용 Gateway는 SCIFI hostname을 받아 내부 `172.30.4.2:8080`만 대상으로 삼는다. `apps.lalasola.com`은 기존 보호 Gateway의 `8080`과 Cloudflare Access를 사용한다. SCIFI 컨테이너는 전용 내부 네트워크와 읽기 전용 콘텐츠 마운트를 사용하고 호스트 포트를 공개하지 않는다. [공개 Gateway 구성](../deploy/gateway/compose.yml)
- **게시 경계** 콘텐츠 게시 작업에는 대상 저장소용 자격 증명과 작업 디렉터리 권한만 부여한다. GitHub 원본의 콘텐츠에서 배포 스크립트를 실행하지 않는다. Markdown 원시 HTML은 비활성화하고, 메타데이터는 텍스트로 표시한다. 링크는 안전한 스킴, 이미지는 검증된 같은 출처 경로를 사용한다.
- **오류 로그** Python 런타임, GitHub API 연동, 파싱·검증·공개 전환 예외는 `logs/error.log`에 시각, 단계, 커밋, 관련 파일과 상세 Traceback을 남긴다. 인증 정보, 요청 헤더의 비밀값, 전체 응답 본문은 로그와 GitHub 상태에서 제외한다. Nginx 및 Gateway는 각 서비스의 HTTP 오류 로그를 남기며, 스모크 점검에서 발생한 서비스 연동 오류는 게시 작업 오류 로그에도 기록한다.
- **배포 순서** 현행 Gateway·네트워크·Tunnel·Access 설정을 점검하고 백업한다. 이미지 체크섬과 ARM64 동작, Nginx 설정과 헬스 체크, 내부 라우팅과 보호 서비스 회귀를 확인한다. 외부 공개 승인 후에 SCIFI의 Tunnel route와 DNS를 등록한다. 콘텐츠 문제는 직전 보관본, 화면 코드 문제는 직전 이미지, 공개 경계 문제는 SCIFI route 비활성화로 대응한다.

## 7. 인수 검증

| 범위 | 확인할 결과 |
| --- | --- |
| 콘텐츠 계약 | 네 분류를 게시한다. 작품 정보 없는 ‘기록과 생각’도 검색과 상세 표시가 된다. 읽음 상태, 빠진 이미지의 기본 카드, 잘못된 홈 참조를 확인한다. |
| 공개 전환 | 개발용 콘텐츠 추가·수정·삭제를 한 컨테이너에서 확인한다. GitHub 상태와 활성 리비전이 일치하고 실패 시 기존 공개본이 유지된다. |
| 화면 | 홈을 첨부 시안과 대조한다. 모바일·데스크톱, 키보드, 한글 검색, 분류·태그 조합, 링크 직접 열기와 삭제 안내를 확인한다. |
| 배포 | 호스트 포트 비공개, 기존 보호 서비스 및 접근 경계, SCIFI 헬스 체크와 롤백을 검증한다. 공개 승인 후 외부에서 HTTPS와 인증 정책을 확인한다. |

**배포 시 확정할 값** GitHub 게시 저장소와 브랜치, 실제 OCI 서브넷과 Gateway의 네트워크 연결, Cloudflare DNS 및 Access 적용 범위. 값은 사전 점검으로 확인하고 운영 설정에 기록한다.
