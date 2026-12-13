# AGENTS.md — AI 에이전트 작업 지침 및 문서 기반 개발 프로세스 (SDLC)

이 문서는 본 프로젝트에서 작업하는 모든 AI 에이전트가 반드시 준수해야 하는 **문서 주도 개발(Document-Driven Development) 워크플로우**와 **모델 운영 규칙**을 정의합니다.

에이전트는 사용자의 기능 요청이나 수정 지시를 받았을 때 **즉시 코드를 작성하거나 수정하지 않고**, 반드시 아래의 단계별 문서화 및 사용자 승인 절차를 거쳐야 합니다.

---

## 1. 담당 모델 운영 규칙 (Model Assignment)

본 프로젝트는 문서화·설계 단계와 구현·이력 기록 단계의 역할을 분리하여 **Neon**과 **Hydrogen** 모델이 협업합니다.

| 담당 모델 | 담당 단계 | 주요 책임 및 역할 |
| :---: | :---: | :--- |
| **Neon** | **Step 1 ~ Step 3**<br/>(요구사항 · 계획 · 설계) | • 전체 SDLC 초기 워크플로우 진행 관리 및 사용자 커뮤니케이션<br/>• 요구사항 정의서(`prd/prdNN.md`) 작성<br/>• 상세 구현 계획서(`change/changeNN.md`) 수립<br/>• 통합 시스템 설계서(`design/design.md`) 반영 및 최신화 |
| **Hydrogen** | **Step 4 ~ Step 5**<br/>(구현 · 검증 · 이력 기록) | • `change/changeNN.md` 및 `design/design.md` 기반 **실제 코드 구현, 단위 테스트 및 배포 수행**<br/>• 구현 완료 후 **`history/update_history.md` 작성 및 업데이트**<br/>• `AGENTS.md`의 현재 프로젝트 문서 상태 최신화 |

> **모델 전환 안내 지침**:
> - Step 3(`design/design.md` 업데이트)를 완료하면 사용자에게 **"설계서(`design/design.md`) 반영을 완료했습니다. 실제 코드 구현을 시작하기 위해 Hydrogen 모델로 전환해 주세요."**라고 안내합니다.
> - Step 5(`history/update_history.md` 갱신) 완료 후 다음 신규 기능 또는 변경 작업(Step 1)을 시작할 때는 **Neon** 모델로 전환하도록 안내합니다.

---

## 2. 프로젝트 문서 디렉토리 구조 및 명명 규칙

모든 계획, 설계, 이력 문서는 지정된 폴더에 순번(`NN`: `01`, `02`, `03`...)을 붙여 관리합니다.

```text
scifi-blog/
├── AGENTS.md                # 에이전트 필수 작업 지침 및 모델 운영 규칙 (본 문서)
├── prd/
│   └── prdNN.md             # 요구사항 정의서 (prd01.md, prd02.md, ...) [Neon 담당]
├── change/
│   └── changeNN.md          # 상세 구현 계획서 (change01.md, change02.md, ...) [Neon 담당]
├── design/
│   └── design.md            # 통합 시스템 설계서 (최신 아키텍처 및 상세 설계 유지) [Neon 담당]
└── history/
    └── update_history.md    # 구현 완료 후 기록하는 변경/업데이트 이력 문서 [Hydrogen 담당]
```

---

## 3. 표준 작업 프로세스 (5-Step Workflow)

새로운 프로젝트를 시작하거나 **추가 구현 / 기능 변경 / 버그 수정 요청**을 받았을 때, 에이전트는 반드시 아래 **Step 1 ~ Step 5** 순서로 작업을 진행하며 각 문서 단계마다 사용자의 확인(승인)을 유도해야 합니다.

```mermaid
flowchart TD
    Req["사용자 요구사항 입력<br/>(신규 기능 또는 추가/변경 요청)"] --> Step1
    
    subgraph NeonRole["Neon 담당: 요구사항 · 계획 · 설계 (Step 1 ~ Step 3)"]
        subgraph Phase1["1단계: 요구사항 정의 (PRD)"]
            Step1["기존 design/design.md 및<br/>history/update_history.md 분석"] --> CreatePRD["prd/prdNN.md 생성"]
            CreatePRD --> AskStep2["사용자에게 PRD 검토 요청 및<br/>구현 계획서(changeNN.md) 작성 여부 질문"]
        end

        AskStep2 -- "사용자 승인/요청" --> Step2

        subgraph Phase2["2단계: 구현 계획 수립 (Change Plan)"]
            Step2["prd/prdNN.md 기반으로<br/>change/changeNN.md 생성<br/>(코드 구현은 아직 시작하지 않음)"] --> AskStep3["사용자에게 구현 계획 검토 요청 및<br/>설계서(design/design.md) 반영 여부 질문"]
        end

        AskStep3 -- "사용자 승인/요청" --> Step3

        subgraph Phase3["3단계: 설계서 반영 (Design Update)"]
            Step3["prdNN.md + changeNN.md 기반으로<br/>design/design.md 생성 또는 업데이트"] --> AskStep4["사용자에게 설계서 검토 요청 및<br/>Hydrogen 모델 전환 안내"]
        end
    end

    AskStep4 -- "Hydrogen 전환 및 구현 지시" --> Step4

    subgraph HydrogenRole["Hydrogen 담당: 구현 · 검증 · 이력 기록 (Step 4 ~ Step 5)"]
        subgraph Phase4["4단계: 코드 구현 및 검증 (Implementation)"]
            Step4["changeNN.md 및 design.md에 따라<br/>실제 코드 구현 및 테스트 수행"] --> Step5
        end

        subgraph Phase5["5단계: 업데이트 이력 기록 (Update History)"]
            Step5["구현 완료 즉시<br/>history/update_history.md 생성/갱신"] --> Done["최종 결과 및 문서 링크 보고<br/>(다음 작업 시 Neon 전환 안내)"]
        end
    end
```

---

### Step 1: 요구사항 정의서 작성 (`prd/prdNN.md`) — *[Neon 담당]*
- **사전 참조**:
  - 최초 요청(`01`)인 경우: 사용자의 프롬프트와 첨부 자료를 분석합니다.
  - **추가 구현/변경 요청(`02` 이상)인 경우**: 반드시 기존 design/design.md와 history/update_history.md를 먼저 읽고 현재 구현 상태와 아키텍처를 파악한 뒤, 이를 바탕으로 신규 요구사항 문서(`prd/prd02.md`, `prd/prd03.md`...)를 작성합니다.
- **포함 내용**:
  - 변경/추가 배경 및 목표
  - 기존 기능 대비 변경점 및 신규 기능 요구사항
  - 데이터 스키마, API, UI 변경 사항
- **에이전트 행동 지침**:
  - `prd/prdNN.md` 생성 후 코드를 수정하지 않고 멈춥니다.
  - 사용자에게 **"요구사항 정의서(`prd/prdNN.md`)를 작성했습니다. 검토 후 다음 단계인 구현 계획서(`change/changeNN.md`)를 생성할까요?"**라고 안내합니다.

### Step 2: 상세 구현 계획서 작성 (`change/changeNN.md`) — *[Neon 담당]*
- **사전 참조**: 승인된 `prd/prdNN.md`, 기존 `design/design.md`, `history/update_history.md`.
- **포함 내용**:
  - 데이터 흐름 및 처리 프로세스
  - 생성·수정·삭제할 파일 목록 (File Manifest)
  - 모듈/클래스/함수별 구체적인 변경 명세
  - 단위 테스트 및 검증 계획
- **에이전트 행동 지침**:
  - **주의**: 이 단계에서도 실제 애플리케이션 코드는 작성하지 않습니다.
  - `change/changeNN.md` 생성 후 사용자에게 **"구현 계획서(`change/changeNN.md`)를 작성했습니다. 이 내용을 설계서(`design/design.md`)에 반영할까요?"**라고 안내합니다.

### Step 3: 시스템 설계서 반영 (`design/design.md`) — *[Neon 담당]*
- **사전 참조**: `prd/prdNN.md` 및 `change/changeNN.md`.
- **포함 내용**:
  - 아키텍처 다이어그램, 클래스 다이어그램, 시퀀스 다이어그램 최신화
  - DB 스키마, 외부 API 규격, UI 레이아웃 및 세션 상태(`st.session_state`), 예외 처리 및 로깅 명세 업데이트
- **에이전트 행동 지침**:
  - `design/design.md` 생성(또는 업데이트) 후 사용자에게 **"설계서(`design/design.md`) 반영을 완료했습니다. 실제 코드 구현을 시작하기 위해 Hydrogen 모델로 전환해 주세요."**라고 안내하고 승인을 기다립니다.

### Step 4: 코드 구현 및 테스트 (Implementation) — *[Hydrogen 담당]*
- 사용자가 Hydrogen 모델로 전환해 구현 시작을 지시하면 **Hydrogen**이 `change/changeNN.md`와 `design/design.md`에 정의된 명세에 따라 정확하게 코드를 작성하고 테스트를 수행합니다.
- 기술적 제약 및 규칙 준수:
  - Python 패키지 및 가상환경 관리는 `uv`를 사용합니다.
  - 모든 런타임/API/DB 연동 에러는 `logs/error.log`에 상세 Traceback과 함께 기록되어야 합니다.

### Step 5: 업데이트 이력 문서 생성 및 갱신 (`history/update_history.md`) — *[Hydrogen 담당]*
- **트리거**: Step 4(코드 구현 및 검증)가 완료되면 **Hydrogen**이 **자동으로 즉시** `history/update_history.md`를 생성(이미 존재하면 신규 버전 섹션 추가)하고 `AGENTS.md`의 프로젝트 문서 상태를 최신화합니다.
- **포함 내용**:
  - 버전/회차 번호 (예: `v0.1.0 (Iteration 01)`, `v0.2.0 (Iteration 02)`) 및 작업 일시
  - 참조한 문서 링크 (`prd/prdNN.md`, `change/changeNN.md`, `design/design.md`)
  - 주요 구현 및 변경 내역 요약
  - 생성 및 수정된 파일 목록과 핵심 변경 내용
  - 테스트 결과 및 향후 참고 사항 (다음 추가 구현 시 컨텍스트로 활용)

---

## 4. 추가 구현 요청 시 필수 체크리스트 (Iterative Development Rule)

사용자가 추후 새로운 기능이나 수정을 요청하면 다음 순서를 엄격히 따릅니다:

1. **현황 파악 (Neon)**: `history/update_history.md`와 `design/design.md`를 먼저 읽고 현재 버전 번호($N$)와 시스템 상태를 확인합니다.
2. **요구사항 도출 ($N+1$, Neon)**: 파악한 현황을 바탕으로 `prd/prd{N+1}.md`를 작성합니다.
3. **구현 계획 수립 ($N+1$, Neon)**: 사용자 확인 후 `change/change{N+1}.md`를 작성합니다 (구현 전 대기).
4. **설계서 동기화 (Neon)**: 사용자 확인 후 `design/design.md`에 변경 설계를 반영합니다.
5. **구현 및 이력 기록 (Hydrogen)**: 사용자 승인 및 Hydrogen 전환 후 코드를 구현하고, 완료 즉시 `history/update_history.md`에 `{N+1}`차 업데이트 내역을 기록합니다.

---

## 5. 현재 프로젝트 문서 상태 (Current Status)

| 회차 | 문서 | 상태 |
| --- | --- | --- |
| 01 | [요구사항 정의서](prd/prd01.md) · [구현 계획서](change/change01.md) · [통합 시스템 설계서](design/design.md) | 구현 기준 문서 작성 및 검토 완료 |
| 01 | [업데이트 이력](history/update_history.md) | 2026-12-10 기준 첫 구현, OCI 배포 및 외부 공개 완료 |
| 02 | [요구사항 정의서](prd/prd02.md) · [구현 계획서](change/change02.md) · [통합 시스템 설계서](design/design.md) · [업데이트 이력](history/update_history.md) | 2026-12-11 OCI 운영 배포 및 공개 응답 확인 |
| 03 | [요구사항 정의서](prd/prd03.md) · [구현 계획서](change/change03.md) · [통합 시스템 설계서](design/design.md) · [업데이트 이력](history/update_history.md) | 2026-12-12 홈 개편 OCI 운영 배포 및 공개 검증 완료 |
| 04 | [요구사항 정의서](prd/prd04.md) · [구현 계획서](change/change04.md) · [통합 시스템 설계서](design/design.md) · [업데이트 이력](history/update_history.md) | 2026-12-12 헤더 OCI 운영 배포 및 공개 검증 완료 |
| 05 | [요구사항 정의서](prd/prd05.md) · [구현 계획서](change/change05.md) · [통합 시스템 설계서](design/design.md) · [업데이트 이력](history/update_history.md) | 2026-12-13 푸터 변경 OCI 운영 배포 및 공개 검증 완료 |
| 06 | [요구사항 정의서](prd/prd06.md) · [구현 계획서](change/change06.md) · [통합 시스템 설계서](design/design.md) · [업데이트 이력](history/update_history.md) | 2026-12-13 SEO 기반 구축 OCI 운영 배포 및 공개 검증 완료 |
| 07 | [요구사항 정의서](prd/prd07.md) · [구현 계획서](change/change07.md) · [통합 시스템 설계서](design/design.md) · [업데이트 이력](history/update_history.md) | 2026-12-13 정적 HTML 생성(SSG) 로컬 구현 및 컨테이너 검증 완료 (OCI 배포 대기) |
