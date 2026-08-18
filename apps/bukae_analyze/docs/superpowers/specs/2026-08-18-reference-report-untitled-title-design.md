# 레퍼런스 리포트 빈 제목 설계

## 목표

레퍼런스 원본 제목이 없더라도 PDF 생성은 허용한다. PDF 안의 제목만 `제목없음`으로 표시한다.

## 범위

- `features/referenceIntelligence/lib/referenceReport.ts`의 PDF 입력 정규화만 변경한다.
- `null`, 빈 문자열, 공백 문자열 제목은 검증 성공으로 처리하고 `ReferenceReportData.title`에 `제목없음`을 넣는다.
- 실제 제목은 기존처럼 trim 후 PDF에 넣는다.
- URL, 분석 결과, 렌더 가능한 결과 텍스트 검증은 변경하지 않는다.
- 제목 없는 레퍼런스의 웹 화면, 히스토리, API 응답, 저장 데이터는 변경하지 않는다.
- `TITLE_REQUIRED` 검증 코드와 제목 누락 오류 경로는 제거한다.

## 데이터 흐름

`ReferenceIntelligencePage`는 API에서 받은 원본 제목을 계속 `reportInput.title`로 전달한다. `validateReferenceReportInput`만 PDF용 `ReferenceReportData.title`을 정규화한다. `ReferenceReportDocument`는 정규화된 값을 그대로 렌더링한다.

## 테스트

- 빈 제목은 성공 검증 결과와 `title: '제목없음'`을 반환한다.
- PDF Blob 생성은 빈 제목에서 renderer를 호출한다.
- sidebar는 빈 제목에서 오류 패널 대신 생성·다운로드 흐름을 시작한다.
- URL·결과 누락은 기존 오류로 남는다.

## Self-review

- Placeholder scan: PASS
- Contradiction scan: PASS — PDF 전용 정규화이며 웹 제목을 바꾸지 않는다.
- Scope scan: PASS — 한 validation 계약과 직접 회귀 테스트만 변경한다.
