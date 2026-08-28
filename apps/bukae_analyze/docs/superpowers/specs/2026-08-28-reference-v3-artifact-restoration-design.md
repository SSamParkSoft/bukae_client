# 레퍼런스 V3 프롬프트·리포트 복구 설계

## 목적

레퍼런스 기본 분석 V3 전환으로 바뀐 분석 결과 구조는 유지하면서, 기존 `프롬프트 만들기`와 `레퍼런스 리포트 생성하기` 기능을 복구한다. V3는 기존 기능을 대체하지 않고 기존 서비스에 추가되는 분석 계약이다.

## 확정 범위

- 기존 `프롬프트 만들기` UI, 200 크레딧 unlock, 복사 및 외부 AI 서비스 연결 흐름을 유지한다.
- 기존 `레퍼런스 리포트 생성하기` UI, 100 크레딧 unlock, 브라우저 PDF 생성·미리보기·다운로드 흐름을 유지한다.
- Backend의 기존 artifact unlock API와 `promptUnlocked`/`reportUnlocked` 응답을 그대로 사용한다.
- V2의 `style`, `overallStyle`, `exportPrompt`를 V3 계약에 다시 추가하지 않는다.
- V3의 `videoSummary`, `transcriptSegments`, `scenes`, `frameworkStages[].integratedInterpretation`, `frameworkStages[].videoEvidence`를 프롬프트와 PDF의 입력으로 사용한다.
- 공통분석 V2와 프로젝트의 다른 프롬프트·리포트 기능은 변경하지 않는다.

## 프롬프트

기존 대화형 영상 기획 프롬프트의 대화 단계, 준비 체크리스트, 적용 범위·강도 선택, 사용자 결정 누적, 최종 기획 생성 규칙을 유지한다. 내부 분석 근거만 V3로 교체한다.

- 영상 내용·전개·3줄 요약을 전체 맥락으로 제공한다.
- 각 프레임워크 단계의 이름, 시간대, 역할, 내용 요약, 통합 해석을 제공한다.
- 연결된 대사, 장면, 영상 근거를 해당 단계의 근거로 제공한다.
- V2 스타일 항목이나 `exportPrompt`가 존재한다고 가정하지 않는다.

## 리포트

기존 PDF 문서 구조와 생성 동작을 유지하되 분석 본문을 V3에 맞춘다.

- 기본 정보: 제목, URL, 메모, 영상 길이
- 영상 요약: 내용, 흐름, 3줄 요약
- 대사: 전체 타임라인
- 프레임워크: 단계별 시간대, 역할, 내용 요약, 통합 해석
- 영상 근거: 단계별 관찰 내용과 시간대
- 장면 근거: 단계에 연결된 장면의 피사체, 행동, 카메라, 구도, 보이는 내용, 서사 기능

V2 전용 스타일·전체 스타일·`exportPrompt` 섹션은 만들지 않는다.

## 오류 처리

- unlock 실패 메시지와 크레딧 부족 처리는 기존 동작을 유지한다.
- 분석 결과, URL, 영상 길이, 타임스탬프가 유효하지 않으면 크레딧 차감 전에 리포트 생성을 중단한다.
- PDF 생성 실패 시 생성 중 상태를 종료하고 기존 오류 패널을 표시한다.

## 검증

- V3 프롬프트 projection과 대화형 프롬프트 회귀 테스트
- artifact unlock, 프롬프트 모달, PDF 미리보기·다운로드 UI 테스트
- V3 리포트 입력 검증과 섹션 mapping 테스트
- PDF 렌더 adapter 테스트
- Reference 페이지에서 V3 결과와 entitlement가 sidebar로 전달되는 테스트
- lint, typecheck, Vitest, Next Webpack production build

