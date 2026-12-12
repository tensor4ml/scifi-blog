# BEYOND SciFi

SF 소설을 소개하고 글을 기록하는 정적 웹사이트입니다.

## 운영 현황

2026-12-12에 [공개 사이트](https://scifi.lalasola.com/)에 Iteration 03을 배포했습니다. OCI 앱 이미지는 `lalasola/scifi:1.2.0-20261212`입니다. 저장소의 `deploy/compose.yml`은 이전 태그를 참조하므로 운영 변경 전 [설계서의 운영 정보](design/design.md#6-운영-경계와-로그)를 확인하세요.

[요구사항](prd/prd03.md) · [구현 계획](change/change03.md) · [배포 이력](history/update_history.md) · [데스크톱 화면](BEYOND-SciFi-local.png) · [모바일 화면](BEYOND-SciFi-mobile.png)

## 로컬 미리보기

Python과 `uv`가 설치된 환경에서 저장소 루트에서 실행합니다.

```sh
uv sync
uv run python scripts/build_content.py content site/content local
uv run python scripts/preview.py
```

브라우저에서 `http://127.0.0.1:8000`을 엽니다. 콘텐츠를 수정한 후 두 번째 명령을 다시 실행하고 브라우저를 새로 고칩니다. 예시 글과 작가명은 화면 확인용입니다.

현재 HTML은 `site/assets/css/scifi-v1.2.0.css`를 사용합니다. 스타일을 변경할 때 배포할 CSS를 새 버전 파일명으로 저장하고 `site/index.html`의 참조를 함께 변경합니다. HTML은 운영 Nginx에서 `Cache-Control: no-cache`로 재검증합니다.

JavaScript 테스트에는 Node.js가 필요합니다. 테스트는 `uv run python -m unittest discover -s tests`와 `node --test tests/home-03.test.mjs`로 실행합니다. 홈에서 분류별 11건 이상이면 페이지 이동이 표시됩니다.

## 콘텐츠 작성

`content/posts/`에 Markdown 파일을 추가하고 `content/home-layout.md`에서 홈의 글과 순서를 지정합니다. 필수 메타데이터와 분류별 항목은 [시스템 설계서](design/design.md)를 참고합니다. 표지 이미지는 `content/media/`에 두고 메타데이터의 `image`에 `path`와 `alt`를 지정합니다.

홈 큐레이션은 지정한 순서대로 데스크톱 한 줄에 최대 4개를 표시합니다. 배포 당시 등록된 3개만 표시되는 것이 정상입니다. 아래 네 목록은 전체 게시글을 분류별로 나누고 게시일이 최신인 글부터 보여 줍니다. 페이지 이동은 각 목록에 독립적으로 적용되며 새로고침하면 첫 페이지로 돌아갑니다.

## GitHub App 인증 확인

`tensor4ml` 계정에서 비공개 GitHub App을 등록합니다. Webhook의 `Active`를 해제하고 저장소 권한에서 `Contents`는 `Read-only`, `Commit statuses`는 `Read and write`로 지정합니다. 설치할 때 `Only select repositories`로 `scifi-blog`를 선택합니다.

앱 설정의 `App ID`와 설치 관리 페이지 주소 끝의 숫자인 설치 ID를 기록합니다. 앱의 `Credentials → Key pairs`에서 PEM 키를 발급하고 저장소 밖의 경로에 보관합니다. 아래 명령의 숫자와 PEM 경로를 실제 값으로 바꿉니다.

```sh
export SCIFI_GITHUB_OWNER=tensor4ml
export SCIFI_GITHUB_REPO=scifi-blog
export SCIFI_GITHUB_BRANCH=main
export SCIFI_GITHUB_APP_ID=123456
export SCIFI_GITHUB_INSTALLATION_ID=12345678
export SCIFI_GITHUB_PRIVATE_KEY_FILE=/absolute/path/to/scifi-app.pem
uv run python scripts/sync_content.py --check-auth
```

인증 점검은 설치 토큰의 권한과 `main` 브랜치 조회를 확인하고 커밋 SHA 앞부분을 출력합니다. 오류 상세는 `logs/error.log`에서 확인할 수 있습니다. [GitHub App 등록](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app) · [GitHub App 개인 키 관리](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps)
