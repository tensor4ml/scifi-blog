# SCIFI

SF 소설을 소개하고 글을 기록하는 정적 웹사이트입니다.

## 로컬 미리보기

Python과 `uv`가 설치된 환경에서 저장소 루트에서 실행합니다.

```sh
uv sync
uv run python scripts/build_content.py content site/content local
uv run python scripts/preview.py
```

브라우저에서 `http://127.0.0.1:8000`을 엽니다. 콘텐츠를 수정한 후 두 번째 명령을 다시 실행하고 브라우저를 새로 고칩니다. 예시 글과 작가명은 화면 확인용입니다.

테스트는 `uv run python -m unittest discover -s tests`로 실행합니다.

## 콘텐츠 작성

`content/posts/`에 Markdown 파일을 추가하고 `content/home-layout.md`에서 홈의 글과 순서를 지정합니다. 필수 메타데이터와 분류별 항목은 [시스템 설계서](design/design.md)를 참고합니다. 표지 이미지는 `content/media/`에 두고 메타데이터의 `image`에 `path`와 `alt`를 지정합니다.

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
