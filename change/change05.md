# 05 · 푸터 인용문 변경 구현 계획

2026-12-13 · OCI 운영 배포 및 공개 검증 완료

[요구사항 정의서](../prd/prd05.md) · [통합 시스템 설계서](../design/design.md) · [업데이트 이력](../history/update_history.md)

## 처리 흐름

홈에서 인덱스를 성공적으로 불러오면 기존 `renderHome()`이 `renderFooter()`를 호출한다. 푸터는 저작권 다음에 한글 인용문, 영문 인용문, 작가명 순으로 표시한다. 콘텐츠 데이터와 API는 변경하지 않는다.

## 파일 변경 계획

| 파일 | 변경 |
| --- | --- |
| `site/assets/js/app.js` | `renderFooter()`의 한글·영문 인용문을 요구사항의 문구로 교체한다. `cite`에서 Foundation을 제거하고 한영 작가명과 영문 `lang="en"`을 유지한다. |
| `site/index.html` | 변경된 JavaScript가 기존 캐시와 섞이지 않도록 `app.js?v=footer-05`로 참조를 변경한다. |
| `site/assets/css/scifi-v1.2.2.css` | 화면 검증에서 긴 문구의 겹침이나 넘침이 발생할 경우에만 기존 CSS를 복사해 필요한 줄바꿈 규칙을 추가하고 HTML 참조를 갱신한다. |

삭제할 파일은 없다. CSS 변경이 불필요하면 기존 `scifi-v1.2.1.css`를 유지한다. Step 3에서 통합 설계서를 갱신하고, 구현 및 검증 완료 후 Step 5에서 이력과 AGENTS.md 상태를 갱신한다.

## 검증 계획

- 로컬 콘텐츠를 빌드하고 홈 푸터의 한글·영문 문구와 작가명을 요구사항과 대조한다. 기존 작품명 Foundation이 남아 있지 않은지 확인한다.
- 1440px, 768px, 390px, 320px에서 줄바꿈과 가로 넘침, 로고와 저작권 표시를 확인한다. 한글 폰트와 영문 언어 속성도 확인한다.
- `node --test tests/home-03.test.mjs`와 `uv run python -m unittest discover -s tests`를 실행한다. 기존 홈 링크와 분류별 페이지 이동을 확인한다.
- 운영 배포 시 새 JavaScript 참조와 실제 응답을 확인하고 공개 푸터의 문구를 대조한다.
