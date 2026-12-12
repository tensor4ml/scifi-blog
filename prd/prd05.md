# 05 · 푸터 인용문 변경 요구사항

2026-12-13 · OCI 운영 배포 및 공개 검증 완료 · [현재 설계](../design/design.md) · [업데이트 이력](../history/update_history.md)

## 배경과 목표

홈 푸터에 표시된 아이작 아시모프의 기존 인용문을 사용자가 지정한 과학과 지혜에 관한 문구로 교체한다.

## 요구사항

- 저작권 다음 줄의 한글 문구를 “지금 우리 삶의 가장 슬픈 면은 과학이 지식을 모으는 속도가 사회가 지혜를 모으는 속도보다 빠르다는 것이다.”로 교체한다.
- 그 아래 영문 문구를 “The saddest aspect of life right now is that science gathers knowledge faster than society gathers wisdom.”으로 교체한다.
- 출처 표기에서 기존 작품명 Foundation을 제거하고 아이작 아시모프의 한영 이름을 유지한다. 인용문의 출처 확인에는 [Quote Investigator](https://quoteinvestigator.com/2022/02/07/science-wisdom/)를 참고한다.
- 기존 푸터 로고와 저작권, 한글 폰트와 영문 언어 속성을 유지한다. 긴 문장은 좁은 화면에서 자연스럽게 줄바꿈한다.

## 데이터·API·화면

콘텐츠 스키마와 API 변경은 없다. 홈 푸터의 고정 문구와 출처 표기가 바뀐다.

## 검증

데스크톱과 모바일에서 한영 문구와 작가명, 줄바꿈 및 가로 넘침을 확인하고 기존 테스트를 실행한다.
