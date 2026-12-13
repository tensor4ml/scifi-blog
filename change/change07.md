# 07차 구현 계획서 — 정적 HTML 생성과 검색·공유 개선

2026-12-13 · 설계 반영 전 검토본  
근거 문서 [요구사항](../prd/prd07.md) · [현행 설계](../design/design.md) · [06차 배포 이력](../history/update_history.md)

## 1. 구현 방침

Python이 원본 검증과 게시 전환을 계속 담당한다. 빌드마다 Node.js 프로세스를 한 번 실행해 기존 Marked, SEO 계산 함수, 홈 표시 규칙을 공유한다. 브라우저와 빌드가 서로 다른 Markdown 해석기를 쓰면서 생기는 차이를 줄인다. Node.js는 로컬과 OCI 동기화 호스트의 빌드 의존성으로 추가한다. 요청 처리는 기존 Nginx가 담당한다.

## 2. 데이터 흐름과 산출물

1. sync_content.synchronize()가 확정한 SHA의 content만 입력으로 사용한다. 실행 코드와 템플릿은 호스트에 배포된 검토본을 사용한다.
2. build_content.build()는 빈 준비 디렉터리에 검증된 글과 미디어, index.json, sitemap.xml을 생성한다. 원본 스키마 v1과 기존 공개 URL을 유지한다. 현행 발행 단위는 content/posts에 포함된 유효한 글이다. 별도 비공개 필드를 도입하지 않으며 제외할 원본은 게시 입력에서 제거한다.
3. render_pages.mjs가 인덱스와 해당 리비전의 Markdown을 읽고 아래 HTML을 생성한다. 공개 기준 주소는 기존 --site-url, SCIFI_SITE_URL, 운영 기본값 순으로 한 번 결정해 사이트맵과 공유한다.
4. Python이 예상 파일 집합, 리비전, 제목·본문·대표 URL과 구조화 데이터를 검사한다. 공개 글 N개에 대해 정상 페이지 N+6개와 오류 페이지 1개가 필요하다. 검증 성공 후 생성기 버전, 기준 주소, SHA, 산출물 목록을 내부 manifest.json에 기록한다.
5. 게시 잠금 안에서 검증된 디렉터리를 보관하고 current 심볼릭 링크를 원자적으로 전환한다. HTTP 확인 실패 시 직전 링크로 복원한다. 로컬 재빌드도 새 출력으로 교체해 삭제된 글을 남기지 않는다.

| 공개 요청 | 스냅샷 내 파일 | 최초 응답 |
| --- | --- | --- |
| / 및 /index.html | html/index.html | 커버·추천·분류별 첫 10개·푸터와 WebSite |
| /archive/ | html/archive/index.html | 전체 목록 |
| /archive/?category=review 등 | html/archive/{분류}.html | 해당 분류의 목록과 제목 |
| /posts/{slug}/ | html/posts/{slug}/index.html | 분류·제목·요약·게시일·전체 본문과 Article |
| 미등록·삭제 글 | html/404.html | HTTP 404, noindex, 전체 목록 링크 |

## 3. 파일별 변경 명세

### 빌드와 렌더링

- 수정 scripts/build_content.py — build()에서 render_pages()와 validate_pages() 호출. subprocess에 인자 배열과 제한된 환경, 시간 제한을 사용한다. 동기화 인증 정보는 전달하지 않는다. 생성 실패나 검증 오류는 상위 호출로 전파한다.
- 신규 scripts/render_pages.mjs — renderDocument()가 site/index.html의 명시적 치환 위치에 head와 main을 한 번씩 삽입한다. renderHead()는 seo-06.mjs의 buildPageMeta() 결과로 title, description, canonical, OG, Twitter, robots, JSON-LD를 출력한다. 속성과 텍스트를 구분해 이스케이프하고 JSON 문자열의 꺾쇠를 유니코드 이스케이프로 처리한다. 공유 이미지와 canonical은 절대 주소를 사용한다.
- 수정 site/index.html — 공통 헤더·한글 폰트·CSS·인증 태그를 보존한다. 기존 기본 메타 묶음과 로딩 문구를 교체할 경계를 지정한다. 페이지 종류와 리비전을 표시하고 스크립트 참조를 07 버전으로 변경한다.
- 수정 site/assets/js/markdown.js — renderMarkdown()의 window 의존성을 제거하고 기준 주소와 리비전을 인자로 받는다. 로컬에서도 이미지가 열리도록 본문 미디어는 검증 후 루트 상대 경로로 출력한다. 원시 HTML 차단, 링크 프로토콜 제한과 동일 출처 리비전별 media 경계 검사를 유지한다.
- 신규 site/package.json — type을 module로 선언해 Node에서 markdown.js와 vendor/marked.esm.js를 같은 ES 모듈로 읽는다. 외부 npm 패키지는 추가하지 않는다. 운영 정적 경로에서 이 파일의 직접 제공을 차단한다.
- 신규 site/assets/js/views-07.mjs — app.js에서 카드, 목록, 홈, 분류별 행과 페이지 버튼, 푸터를 DOM 독립 함수로 분리한다. 로고 마크업은 공통 템플릿에서 전달한다. 상세는 time 요소로 게시일을 추가한다. home-03.mjs의 정렬·날짜·페이지 계산을 재사용한다.
- 수정 site/assets/js/app.js — 정적 상세와 오류 화면에서는 인덱스·Markdown 재요청과 메타 갱신을 생략한다. 홈은 기존 DOM에 페이지 이동 이벤트만 연결하고 클릭한 분류만 갱신한다. 목록은 q 또는 tag가 있을 때만 추가 필터를 적용한다. 필요한 인덱스의 리비전이 다르거나 요청이 실패하면 기존 화면을 유지하고 상태 영역에 재시도 안내를 표시한다. 포커스와 현재 메뉴 표시를 유지한다.

### 라우팅과 게시

- 수정 deploy/nginx/site.conf — server 앞 http 문맥의 map으로 category를 review, author, wishlist, essay의 고정 파일명에만 대응시킨다. 누락·미지원 값은 전체 목록으로 처리한다. q와 tag는 경로 선택에서 제외한다. slug는 기존 소문자·숫자·하이픈 규칙으로 제한한다. 끝 슬래시 없는 정상 경로는 표준 주소로 유도한다. 공통 index.html 폴백을 제거하고 누락 글에 내부 오류 문서를 404로 제공한다. HTML은 no-cache, 새 mjs는 JavaScript MIME으로 제공한다. 기존 /content/ 허용 범위를 확장하지 않는다.
- 수정 scripts/preview.py — PreviewHandler의 GET과 HEAD에 동일한 경로 선택 함수를 적용한다. site/content 내부 HTML, manifest, 디렉터리 목록과 준비 파일의 직접 접근을 차단한다. URL 경로 정규화 후 허용된 파일만 제공한다.
- 수정 scripts/publish_content.py — publish()가 기존 snapshots/{SHA}만으로 재사용을 판단하는 로직을 바꾼다. 새 보관 경로는 snapshots/{생성기 버전과 기준 주소의 식별값}/{SHA}로 분리한다. 내부 manifest와 필수 파일이 일치할 때만 재사용한다. 불완전한 보관본은 별도 새 경로에서 재생성하고 활성본을 덮어쓰지 않는다.
- 수정 scripts/sync_content.py — synchronize()의 동일 SHA 조기 종료에도 같은 검사를 적용한다. verify_publication()은 기존 JSON·Markdown 검사에 홈, 분류, 대표 글 HTML의 리비전·제목 및 없는 글의 404를 추가한다. 빈 목록에서는 대표 글만 생략한다. 오류는 logs/error.log에 traceback을 남기고 기존 GitHub 상태 통지를 유지한다.
- 수정 README.md — uv 기반 빌드, Node.js 사전 점검, 호스트에 배포할 템플릿·모듈·vendor 파일, 생성기 버전 변경 기준, 검증과 복구 절차를 기록한다. 기존 Dockerfile의 site/content 제외 정책은 유지한다.
- 삭제 예정 파일 없음. 구현 완료 시 history/update_history.md와 AGENTS.md에 결과를 기록한다. 기존 content/home-layout.md 작업 내용과 글 원본은 변경하지 않는다.

## 4. 테스트와 인수 기준

| 파일 또는 환경 | 검증 항목 |
| --- | --- |
| 신규 tests/render-07.test.mjs | 한글·따옴표·태그 종료 문자열, 잘못된 링크·미디어, 이미지 대체값, 날짜, JSON-LD 파싱, 메타 중복, 0·10·11개 글 |
| 수정 tests/test_content.py | 사이트맵 URL 전수와 생성 HTML 대조, 기준 주소 재정의, 빈 분류, 본문·이미지·글 삭제, 생성기 실패 |
| 수정 tests/test_sync.py | 같은 SHA의 06→07 전환, 정상본 재사용, 누락 파일 재생성, 빌드 실패와 전환 후 검증 실패 시 복구 |
| 신규 tests/test_preview.py | GET·HEAD, 네 분류와 쿼리 순서, 잘못된 분류, 404 상태·noindex, 비공개 경로 차단 |
| 로컬 및 Nginx 컨테이너 | nginx -t, 사이트맵 전체 URL의 JS 없는 응답과 대표 이미지 200, MIME·캐시, Google 인증 태그, robots.txt 확인 |
| 브라우저 | 모바일·데스크톱에서 JS 켜짐/꺼짐 비교, 본문 중복·깜빡임, 페이지 이동·포커스, 검색·태그, 네트워크 실패 시 기존 화면 보존 |

자동 테스트는 `uv run python -m unittest discover -s tests`와 `node --test tests/*.test.mjs`로 기존 회귀 항목까지 실행한다.

## 5. 운영 전환과 복구 계획

1. 배포 시 동기화 타이머를 잠시 중지하고 진행 중인 작업 종료를 확인한다. 기존 이미지, 호스트 스크립트, 서비스 설정과 current 대상을 기록한다. scifi-sync 계정에서 Node 실행과 모듈 로딩을 확인한다.
2. 동일 SHA로 새 스냅샷을 미리 생성한다. 별도 테스트 컨테이너에서 새 이미지와 준비본을 조합해 라우팅을 검증한다. 기존 Nginx도 읽을 수 있는 JSON·Markdown 경로를 유지한다.
3. 준비본으로 current를 전환한 뒤 새 이미지로 교체한다. 공개 HTTPS 검증과 동기화 서비스 수동 실행이 성공하면 타이머를 재개한다. 실패 시 이전 이미지, 링크, 호스트 파일을 복구하고 공개 응답을 확인한 뒤 타이머를 재개한다.
4. Google Search Console, 네이버 및 SNS별 실제 확인 결과는 접근 가능한 범위에서 별도 기록한다. HTML 검증 결과와 외부 색인·미리보기 확인 여부를 구분한다.
