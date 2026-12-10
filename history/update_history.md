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
