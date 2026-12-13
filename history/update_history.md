# SCIFI 업데이트 이력

## v0.1.0 · Iteration 01

**기록일** 2026-12-10 (KST)  
**상태** 첫 구현, OCI 배포, 외부 공개 완료  
**OCI 이미지** `lalasola/scifi:1.0.0` (`linux/arm64`)

### 기준 문서

- [요구사항 정의서](../prd/prd01.md)
- [구현 계획서](../change/change01.md)
- [통합 시스템 설계서](../design/design.md)

### 주요 변경 사항

- 정적 사이트에 SCIFI 홈, 전체 글 목록, 글 상세를 추가했다. 홈에는 커버 스토리, 추천 읽을거리, 운영자 큐레이션, 최신 글과 테마 탐색을 배치했다. 전체 목록에서 한글 검색과 분류·태그 필터를 사용할 수 있다.
- Markdown 메타데이터를 검증해 공개 목록을 생성하고, `home-layout.md`에서 추천과 진열 순서를 지정할 수 있게 했다. 새 콘텐츠 검증이나 응답 점검에 실패하면 직전 공개 스냅샷을 복구한다.
- 《프로젝트 헤일메리》를 관심 도서로 작성하고 추천 읽을거리와 밤의 도서관 첫 번째에 배치했다. 홈 배치가 참조하는 예시 글 세 편과 함께 GitHub 콘텐츠 브랜치 `main`에 게시했다. [콘텐츠 게시 커밋 `ff3f4a5`](https://github.com/tensor4ml/scifi-blog/commit/ff3f4a5542b27597c4a0563c2249a5f96668f76e)
- OCI에서 SCIFI를 전용 내부 네트워크와 고정 내부 주소로 실행했다. GitHub App 기반 동기화 타이머를 5분 간격으로 활성화했다.

### 생성 및 수정 파일

| 파일 | 핵심 변경 |
| --- | --- |
| `site/index.html`, `site/assets/css/scifi.css`, `site/assets/js/`, `site/assets/vendor/` | 페이지 진입점과 SCIFI 스타일, 검색·화면 구성, Markdown 렌더러와 라이선스 |
| `content/home-layout.md`, `content/posts/` | 큐레이션 구성, 도서 소개, 네 분류의 검증용 콘텐츠 |
| `scripts/content_schema.py`, `scripts/build_content.py`, `scripts/publish_content.py`, `scripts/sync_content.py`, `scripts/preview.py` | 메타데이터 검증, 목록 생성, 공개 스냅샷 전환·복구, GitHub App 동기화, 로컬 미리보기 |
| `Dockerfile`, `.dockerignore`, `deploy/compose.yml`, `deploy/nginx/site.conf`, `deploy/systemd/` | ARM64 이미지, 내부 네트워크, 읽기 전용 콘텐츠 마운트, 헬스 체크와 동기화 서비스·타이머 |
| `pyproject.toml`, `uv.lock`, `.gitignore`, `README.md`, `tests/` | 의존성, 생성물 제외, 실행 및 인증 안내, 콘텐츠와 동기화 테스트 |
| `AGENTS.md`, `history/update_history.md` | 프로젝트 문서 상태와 첫 구현 이력 |

### 검증 및 운영 상태

- Python 단위 테스트 6개가 통과했다. 유효하지 않은 콘텐츠 및 헬스 체크 실패 시 공개 스냅샷 유지·복구, GitHub 상태 재전송, 읽기 전용 인증 점검을 포함한다.
- 로컬 브라우저에서 홈, 상세 직접 접속, 한글 검색을 확인했다. 사용자 결정에 따라 로컬 화면 검수와 콘텐츠 게시 검증을 완료로 처리했다.
- 실제 GitHub App으로 게시 커밋을 로컬 테스트 환경에 동기화했다. 책 상세가 HTTP 200으로 응답했고, 홈의 두 위치와 GitHub의 `scifi/content-sync` 성공 상태를 확인했다.
- OCI에서 이미지 체크섬과 ARM64 실행을 확인했다. SCIFI 컨테이너는 `healthy`였고, 호스트에 포트를 열지 않은 상태에서 책 상세와 콘텐츠 목록이 HTTP 200으로 응답했다. 기존 Portal, FastAPI, IT-dictionary, Nginx는 `healthy`였으며, `apps.lalasola.com`은 비로그인 요청에 HTTP 302로 응답했다.
- 2026-12-10 21:55 KST 기준 OCI 동기화 타이머가 활성화됐고, 첫 실행 성공과 다음 실행 예약을 확인했다. 실제 실패 상황의 복구 동작은 로컬 테스트에서 검증했다.
- GitHub `main`에 게시한 범위는 콘텐츠 커밋이며 애플리케이션과 운영 설정의 원격 보관은 별도 작업이다.

### 외부 공개 · 2026-12-10 (KST)

- 기존 보호 Gateway는 `8080`을 사용하고 있어, SCIFI 전용 공개 Gateway를 별도 컨테이너로 배치했다. 전용 Gateway는 Tunnel 네트워크에서 `8081`로 요청을 받아 SCIFI 내부 네트워크의 `172.30.4.2:8080`으로 전달한다. 호스트 포트는 공개하지 않는다. [Gateway 구성](../deploy/gateway/compose.yml) · [정적 사이트 프록시 설정](../deploy/gateway/scifi-public.conf)
- 기존 `lalasola-oci` Tunnel에 SCIFI 전용 공개 경로와 CNAME을 추가했다. 오리진 Host 헤더에 `scifi.lalasola.com`을 지정했다.
- 외부 비로그인 HTTPS 요청에서 SCIFI 홈, 《프로젝트 헤일메리》 상세, 콘텐츠 목록이 HTTP 200으로 응답했다. 공개 주소의 `/api/`와 `/tools/it-dictionary/`는 HTTP 404, 기존 보호 주소 `apps.lalasola.com`은 HTTP 302를 반환했다.

## v0.2.0 · Iteration 02

**기록일** 2026-12-11 (KST)  
**상태** OCI 운영 배포 및 CSS 캐시 수정 완료

- [요구사항](../prd/prd02.md) · [구현 계획](../change/change02.md) · [설계](../design/design.md)
- 한영 메뉴와 어두운 반응형 스타일, 로컬 NanumSquare Neo 웹폰트와 OFL, 관측소 커버와 도시 배경, 작품 이미지 3개를 추가했다. 검색 입력은 제거하고 기존 쿼리 처리는 유지했다.
- `site/index.html`, `site/assets/css/`, `site/assets/js/`, `site/assets/fonts/`, `site/assets/images/`, `content/home-layout.md`, `content/posts/`, `content/media/`를 변경했다.
- 초기 검증에서 콘텐츠 빌드와 단위 테스트 6개가 통과했다. 이후 운영 배포 및 확인 결과는 아래에 기록한다. 전체 화면 폭·글 상세·오류 상태 등 계획의 모든 조합을 검증하지는 않았다.
- 후속 시각 조정으로 SF 도시 이미지를 헤더와 페이지 배경에 함께 적용하고, 모바일 배경 스크롤과 텍스트 대비를 조정했다. 단위 테스트 6개가 통과했고 로컬 홈을 데스크톱에서 확인했다.
- SF 도시 배경이 더 잘 보이도록 헤더와 페이지 배경의 오버레이 및 밝기를 조정하고 데스크톱 미리보기에서 확인했다.
- 도시 배경과 헤더를 블랙 브라운 톤으로 조정하고 건물 윤곽과 불빛의 밝기를 높였다. 데스크톱 미리보기에서 시각적으로 확인했다.
- 커버 이미지가 추천 읽을거리 뒤까지 이어지도록 홈 상단 배경을 통합했다. 콘텐츠에 지정된 커버 이미지도 같은 영역에 적용하며, 데스크톱과 모바일 미리보기 및 기존 테스트 6개를 확인했다.
- 헤더와 본문에서 하나의 SF 도시 배경 레이어를 공유하도록 변경했다. 데스크톱과 모바일 미리보기 및 단위 테스트 6개를 확인했다.
- 도시 배경을 따뜻한 건물 조명이 있는 새 이미지로 교체했다. WebP 55KB로 최적화하고 데스크톱·모바일 미리보기와 단위 테스트 6개를 확인했다.
- 도시 배경을 직전 버전으로 복원하고 커버 이미지만 좌우 반전했다. 데스크톱·모바일 미리보기와 단위 테스트 6개를 확인했다.
- 추천 및 작품 카드의 배경과 테두리를 블랙 브라운 톤으로 조정했다. 데스크톱 미리보기와 단위 테스트 6개를 확인했다.
- 카드 배경을 더 짙은 블랙 브라운으로 조정하고, 이미지를 카드 너비의 가로형으로 배치하며 읽음 상태를 오른쪽에 정렬했다. 데스크톱·모바일 미리보기와 단위 테스트 6개를 확인했다.
- 카드 이미지를 왼쪽 세로 영역에 맞춰 채우고 읽음 상태를 오른쪽에 유지했다. 큐레이션 제목을 ‘SCIFI의 서재’로 변경했으며 데스크톱·모바일 화면과 단위 테스트 6개를 확인했다.
- 큐레이션 섹션 제목을 ‘SCIFI의 큐레이션’으로 변경했다. 콘텐츠 빌드와 단위 테스트 6개가 통과했다.
- 카드 이미지가 상하와 왼쪽 테두리에 맞닿도록 안쪽 여백을 조정했다. 데스크톱 미리보기와 단위 테스트 6개를 확인했다.
- 헤더 제호를 ‘BEYOND’로 변경하고 Baskerville 계열 세리프 서체를 적용했다. 데스크톱·모바일 미리보기와 단위 테스트 6개를 확인했다.
- 헤더 로고에 큰 ‘BEYOND’와 작은 ‘SciFi’를 병기하고 320px 모바일과 데스크톱에서 배치를 확인했다. 단위 테스트 6개가 통과했다.
- 로고의 SciFi 글자를 키우고 좁은 모바일 화면에서 제작 표기가 줄바꿈되지 않도록 조정했다.
- 헤더 로고의 SciFi 색상을 앰버 골드(#D9A66F)로 변경했다.
- 헤더 로고의 SciFi에서 F를 빨간색으로 표시했다.
- 커버 스토리에 SF 책과 작가, 아이디어를 소개하는 영어 설명을 추가했다. 데스크톱·모바일 미리보기와 단위 테스트 6개를 확인했다.
- 커버 스토리의 영문 소개에 SF가 미래와 다른 세계를 통해 인간의 의미를 탐색한다는 설명을 추가했다. 모바일 미리보기와 단위 테스트 6개를 확인했다.
- 커버 스토리에 SF 장르에 관한 한글 설명을 추가했다. 모바일 미리보기와 단위 테스트 6개를 확인했다.
- SF 장르의 한글 설명에 대응하도록 커버 스토리의 영문 설명을 수정했다. 단위 테스트 6개가 통과했다.
- **운영 배포 · 2026-12-11 (KST)** 콘텐츠 커밋 `da7c5935978d0c724e18aeb76849adce7b6d2aae`를 GitHub `main`에 게시하고 OCI 동기화 성공과 활성 리비전, 새 큐레이션 제목 및 작품 이미지 3개를 확인했다. ARM64 이미지 `lalasola/scifi:1.1.0-20261211`을 배포했으며 이미지 전송 SHA256은 `c4a1dd6f6877cad1da431647bbe890ea7cf64f2f433bbd1b0e30ef064b1cec20`이다. SCIFI는 healthy, 기존 서비스는 정상 실행, 동기화 타이머는 active였다. 공개 홈과 인덱스는 HTTP 200, 보호 사이트는 비인증 HTTP 302, 공개 사이트의 `/api/`는 HTTP 404였다. 이전 이미지와 Compose 설정 백업 `/tmp/scifi-compose-before-20261211.yml`을 보존했다.
- **캐시 수정 배포 · 2026-12-11 (KST)** Cloudflare의 기존 CSS 캐시로 새 HTML에 이전 디자인이 섞여 표시되는 문제를 확인했다. CSS 파일명을 `scifi-v1.1.1.css`로 버전 지정하고 HTML에 `Cache-Control: no-cache`를 설정한 ARM64 이미지 `lalasola/scifi:1.1.2-20261211`을 배포했다. 공개 HTML과 목록의 캐시 헤더, 새 CSS의 SHA256 일치, 브라우저에서의 실제 화면, SCIFI healthy 및 보호 사이트 HTTP 302를 확인했다. 단위 테스트 6개 통과.
- **문서 동기화 · 2026-12-11 (KST)** 요구사항과 구현 계획의 단계 상태, 통합 설계의 실제 로고·카드·콘텐츠 제목·폰트·캐시 정책, README의 버전 CSS 운영 방법, 프로젝트 문서 표를 최신화했다. 실제 운영 앱 이미지와 로컬 Compose 태그의 차이 및 검증이 남은 항목을 명시했다. 두 Notion 운영 문서에도 Iteration 02 배포와 캐시 수정 결과를 반영했다. 사용자에게 운영 화면 정상 표시를 확인받았다.

## v0.3.0 · Iteration 03

**상태** [OCI 운영 배포 및 공개 검증 완료](https://scifi.lalasola.com/)

### 로컬 구현 및 검증 · 2026-12-12 21:38 KST

[요구사항](../prd/prd03.md) · [계획](../change/change03.md) · [설계](../design/design.md) · [데스크톱](../BEYOND-SciFi-local.png) · [모바일](../BEYOND-SciFi-mobile.png)

- site/index.html, site/assets/js/app.js를 수정하고 home-03.mjs와 site/assets/css/scifi-v1.2.0.css를 추가했다. 한글 폰트와 커버 문구를 유지하고 영문 로고, 추천, 4열 큐레이션, 분류별 날짜와 10건 단위 탐색, 저작권과 한영 인용을 적용했다. 실제 큐레이션은 3건이다.
- site/assets/images 아래 planet-03.webp, planet-mobile-03.webp, skyline-03.webp, book-star-03.webp를 추가했다. 각각 약 183·118·22·21KB다. deploy/nginx/site.conf에 모듈 MIME 기본값을 지정했다. README.md와 AGENTS.md 및 03 문서 상태를 갱신했다.
- tests/home-03.test.mjs 7건과 기존 Python 6건 통과. 별도 로컬 빌드와 미리보기 인덱스가 일치했다. Chrome 1440·768·390·320px에서 홈·목록·상세 가로 넘침이 없고 제목의 실제 나눔스퀘어 네오 ExtraBold와 400·700·800 로드를 확인했다.
- 브라우저 테스트 데이터에서 카드 4건, 분류별 2·3쪽 동시 유지, 키보드 포커스와 단일 인덱스 요청을 확인했다. 빈 분류, 검색과 분류 조합, 미등록 글, 모의 503 안내도 확인했다.

### OCI 운영 배포 · 2026-12-12 21:44 KST

- ARM64 이미지 `lalasola/scifi:1.2.0-20261212`의 nginx -t 통과 후 OCI의 deploy 프로젝트에서 scifi만 교체했다. 이전 버전은 `1.1.2-20261211`, 서버 Compose 백업은 `/tmp/scifi-compose-before-03.Hq4Eq7`이다.
- 컨테이너 healthy 및 내부 인덱스 조회 성공. 공개 Chrome에서 HTML과 새 JS·CSS·이미지 7개가 로컬 파일과 일치했다. 나눔스퀘어 네오 3종, 콘텐츠, 모바일 커버 HTTP 200, 푸터와 390px 화면 폭을 확인했다. 콘텐츠 리비전은 da7c5935978d0c724e18aeb76849adce7b6d2aae로 유지했다.

### 문서 동기화 · 2026-12-12

README, 03 요구사항·구현 계획, 통합 설계와 이력에 운영 버전 및 검증 범위를 반영했다. [SCIFI 배포 문서](https://app.notion.com/p/4316215c402181109d7efcf0ce40e68d)와 [플랫폼 설계서](https://app.notion.com/p/42e6215c402181198793ffbe5fabc3ed)의 현재 앱 버전과 03 배포 기록을 갱신했다.

### 콘텐츠 게시 · 2026-12-12 22:07 KST

[레이 브래드버리, 화성에 고향을 지은 사람](https://scifi.lalasola.com/posts/ray-bradbury/)과 두 미국 초판 표지를 [커밋 1ba4e42](https://github.com/tensor4ml/scifi-blog/commit/1ba4e4273ac1b11f4bc4d00855e4ab915721c198)으로 게시했다. OCI 콘텐츠 동기화 성공 및 타이머 활성 상태를 확인했다. 공개 홈의 작가 목록과 상세 화면, 표지 두 장의 렌더링을 확인했고 본문과 두 이미지 모두 HTTP 200으로 게시용 빌드와 일치했다.

### 콘텐츠 후속 게시 · 2026-12-12

- [280a832](https://github.com/tensor4ml/scifi-blog/commit/280a832)에서 두 번째 추천을 레이 브래드버리 글로 교체했다. 큐레이션 순서는 유지했다.
- [fece679](https://github.com/tensor4ml/scifi-blog/commit/fece679)에서 『프로젝트 헤일메리』 해설과 토론 질문, 첫 교신 삽화와 작가 사진을 게시하고 공개 화면에서 확인했다.

## v0.4.0 · Iteration 04

2026-12-12 23:00 KST · 로컬 구현 및 검증 완료

[요구사항](../prd/prd04.md) · [계획](../change/change04.md) · [설계](../design/design.md) · [데스크톱](../BEYOND-header-desktop.png) · [모바일](../BEYOND-header-mobile.png)

- site/assets/js/app.js에서 홈 헤더 높이를 측정하고 변경을 관찰한다. site/assets/css/scifi-v1.2.1.css를 추가해 커버를 상단까지 확장하고 세로 검정 음영과 골드 영문 메뉴를 적용했다. 추천 번호가 두 줄로 갈라지지 않게 했다. site/index.html과 README.md의 자산 참조 및 문서 상태를 갱신했다.
- Python 6건, JavaScript 7건 통과. Chrome 320·390·759·760·761·768·1099·1100·1101·1440px에서 커버 시작점과 본문 간격, 가로 넘침, 추천 번호를 확인했다. 나눔스퀘어 네오 3종, 키보드 포커스, 목록·상세 단색 헤더, 분류별 페이지 이동, 모의 이미지·인덱스 실패와 관찰 기능 미지원 상태를 확인했다.
- 모바일은 Chrome의 화면 폭을 조정해 검증했다.

### OCI 운영 배포 · 2026-12-12 23:04 KST

- Nginx 설정 검증 후 ARM64 이미지 `lalasola/scifi:1.2.1-20261212`로 SCIFI만 교체했다. 컨테이너 healthy 및 내부 인덱스 조회 성공. 이전 태그는 `1.2.0-20261212`, 서버의 임시 Compose 백업은 `/tmp/scifi-compose-before-04.53qsNZ`이다.
- 공개 Chrome 1440px·390px에서 HTML, CSS, JS가 로컬 원본과 일치했다. 커버 상단 0px, 그라데이션과 본문 간격, 가로 넘침 없음, 헤일메리 링크와 상세 단색 헤더를 확인했다. 콘텐츠는 `fece679`로 유지했다.

### 문서 동기화 · 2026-12-12

[SCIFI 배포 문서](https://app.notion.com/p/4316215c402181109d7efcf0ce40e68d)와 [플랫폼 설계서](https://app.notion.com/p/42e6215c402181198793ffbe5fabc3ed)의 앱 버전과 검증 이력을 갱신했다. README와 04 요구사항·계획·통합 설계에 헤더 동작 및 검증 범위를 반영했다.


## v0.5.0 · Iteration 05

2026-12-13 · 로컬 구현 및 검증 완료

[요구사항](../prd/prd05.md) · [구현 계획](../change/change05.md) · [통합 설계](../design/design.md)

- `site/assets/js/app.js`의 푸터 한영 인용문을 교체하고 이전 작품명을 제거했다. `site/index.html`의 JavaScript 참조를 갱신했다.
- 320px 화면에서 기존 날짜와 추천 화살표의 축소로 인한 가로 넘침을 발견해 `site/assets/css/scifi-v1.2.2.css`에서 보정했다.
- Python 테스트 6건, JavaScript 테스트 7건 통과. Chrome의 1440·768·390·320px 화면에서 인용문, 영문 언어 속성, 폰트 스택 및 가로 넘침을 확인했다.


### OCI 운영 배포 · 2026-12-13

- 앱 이미지 `lalasola/scifi:1.2.2-20261213`을 배포하고 Nginx 설정, 컨테이너 healthy 및 내부 콘텐츠 조회를 확인했다. 이전 이미지는 `1.2.1-20261212`, 서버 설정 백업은 `/tmp/scifi-compose-before-05.a7x6tR`이다.
- 공개 Chrome 1440·768·390·320px에서 한영 인용문과 언어 속성, 한글 폰트 스택과 가로 넘침을 확인했다.

## v0.6.0 · Iteration 06

2026-12-13 · OCI 운영 배포 및 공개 검증 완료

[요구사항](../prd/prd06.md) · [구현 계획](../change/change06.md) · [통합 설계](../design/design.md)

- `site/robots.txt`를 추가해 공개 경로 수집을 허용하고 `/healthz`를 제외하며 `https://scifi.lalasola.com/sitemap.xml`을 안내했다.
- `scripts/build_content.py`에 `build_sitemap()`을 추가해 빌드 시 홈·전체 목록·4개 분류·모든 공개 글 상세 URL과 `<lastmod>`를 포함한 `sitemap.xml`을 자동 생성하도록 했다. `SCIFI_SITE_URL` 환경변수 및 `--site-url` 옵션을 지원한다.
- `deploy/nginx/site.conf`와 `scripts/preview.py`에 `/robots.txt`, `/sitemap.xml`(`application/xml; charset=utf-8`, `Cache-Control: no-cache`), `/assets/js/seo-06.mjs`(`application/javascript`) 라우팅을 추가했다.
- `site/index.html`에 기본 `description`, `canonical`, Open Graph, Twitter Card 태그를 추가하고 `app.js?v=seo-06`으로 참조를 갱신했다.
- `site/assets/js/seo-06.mjs`와 `site/assets/js/app.js`에서 홈(`WebSite` JSON-LD), 전체/분류 목록(`category`만 유지한 `canonical`), 글 상세(`Article` JSON-LD, `og:type="article"`, 절대 URL `og:image`), 미등록 글(`robots="noindex"`) 메타 정보를 동적으로 갱신하도록 구현했다.
- `tests/test_content.py`에 `sitemap.xml` 검증 2건을 추가해 Python 8건 통과, `tests/seo-06.test.mjs`에 메타 계산 4건을 추가해 JavaScript 11건(`home-03.test.mjs` 7건 + `seo-06.test.mjs` 4건)을 통과했다.
- 로컬 미리보기(`http://127.0.0.1:8000`)에서 `/robots.txt`, `/sitemap.xml`, `/assets/js/seo-06.mjs`의 HTTP 200 및 MIME 형식을 확인했다.

### OCI 운영 배포 · 2026-12-13

- ARM64 이미지 `lalasola/scifi:1.2.3-20261213`을 빌드(`nginx -t` 통과)해 OCI에 배포했다. 이전 이미지는 `1.2.2-20261213`, 서버 설정 백업은 `/tmp/scifi-compose-before-06.onbig5`이다.
- OCI 호스트의 `/opt/lalasola/applications/scifi/scripts/build_content.py`를 갱신하고 `scifi-content-sync.service`를 실행해 커밋 `f517b4b` 기준 `/srv/scifi/current/sitemap.xml`을 생성했다.
- 공개 HTTPS(`https://scifi.lalasola.com`)에서 `/robots.txt` (`200`, `text/plain`), `/sitemap.xml` (`200`, `text/xml; charset=utf-8`, `Cache-Control: no-cache`), `/assets/js/seo-06.mjs` (`200`, `application/javascript`), HTML의 `app.js?v=seo-06` 참조를 확인했다.
- Google Search Console HTML 태그 소유권 인증(`google-site-verification`)을 `site/index.html`에 반영해 이미지 `lalasola/scifi:1.2.4-20261213`으로 재배포했다.

## v0.7.0 · Iteration 07

2026-12-13 · OCI 운영 배포 및 공개 검증 완료

[요구사항](../prd/prd07.md) · [구현 계획](../change/change07.md) · [통합 설계](../design/design.md)

- `site/package.json`을 추가하고 `site/assets/js/markdown.js`의 `window` 의존성을 제거했으며, `site/assets/js/views-07.mjs`로 홈·목록·상세·푸터 렌더링 함수를 분리했다.
- `scripts/render_pages.mjs`(생성기 버전 `07.1`)를 추가하고 `scripts/build_content.py`에서 빌드당 1회 Node.js를 실행해 홈(`html/index.html`), 전체/4개 분류 목록(`html/archive/*.html`), 공개 글 상세(`html/posts/{slug}/index.html`), 오류 페이지(`html/404.html`)와 `manifest.json`을 생성·검증하도록 구현했다.
- `site/index.html`에 `SCIFI:HEAD_*`, `SCIFI:MAIN_*` 치환 경계와 `app.js?v=seo-07` 참조를 반영했고, `site/assets/js/app.js`는 정적 상세/404에서 재요청을 생략하고 홈 페이지네이션·목록 `q`/`tag` 필터만 처리하도록 개편했다.
- `deploy/nginx/site.conf`에 `http` 문맥 `map` 기반 분류 분기, 끝 슬래시 301 정규화, 미등록 글 HTTP 404 + `noindex` 응답, 내부 `html/`·`manifest.json`·`package.json` 직접 접근 차단을 적용했다. `scripts/preview.py`도 `GET`·`HEAD`에 동일한 라우팅·차단 규칙을 적용했다.
- `scripts/publish_content.py`와 `scripts/sync_content.py`의 보관 경로를 `snapshots/{생성기 버전-도메인 해시}/{SHA}`로 분리하고 `manifest.json` 기반 재사용·검증 및 `verify_publication()`의 정적 HTML·404 스모크 점검을 추가했다.
- 단위 테스트: `uv run python -m unittest discover -s tests` **11건 통과**, `node --test tests/*.test.mjs` **14건 통과**.
- 로컬 Nginx 컨테이너(`lalasola/scifi:1.3.0-20261213`) 검증에서 `/`, `/archive/`, `/archive/?category=review`, `/posts/the-paper-menagerie/`, `/assets/js/views-07.mjs` HTTP 200과 `/posts/missing/`, `/content/html/index.html`, `/content/manifest.json`, `/package.json` HTTP 404를 확인했다.

### OCI 운영 배포 · 2026-12-13

- OCI 호스트(`Ubuntu 24.04.4 LTS aarch64`)에 `nodejs` 18.19.1을 설치하고 `scifi-sync` 계정의 `render_pages.mjs` 모듈 로딩(`generatorVersion=07.1`)을 확인했다. 백업 위치는 `/tmp/scifi-backup-07.X56Beo`이다.
- 호스트 `/opt/lalasola/applications/scifi/`에 최신 `scripts/`와 `site/` 템플릿·JS·vendor 모듈을 반영한 뒤 ARM64 이미지 `lalasola/scifi:1.3.0-20261213`을 배포했다(이전 이미지 `1.2.4-20261213`).
- `scifi-content-sync.service` 실행으로 커밋 `1ad9468` 기준 정적 HTML 스냅샷(`/srv/scifi/current/html/`, `manifest.json`, `index.json`, `sitemap.xml`) 생성 및 `verify_publication()` 통과를 확인한 뒤 `scifi-content-sync.timer`를 재개했다.
- 공개 HTTPS(`https://scifi.lalasola.com`)에서 `/`, `/archive/`, `/archive/?category=review`, `/posts/the-paper-menagerie/`(`data-scifi-page="article"`, `Article` JSON-LD), `/robots.txt`, `/sitemap.xml` HTTP 200과 `/posts/non-existent-slug/`(`noindex`), `/content/html/index.html`, `/content/manifest.json`, `/package.json` HTTP 404 및 `google-site-verification` 메타 태그를 확인했다.
