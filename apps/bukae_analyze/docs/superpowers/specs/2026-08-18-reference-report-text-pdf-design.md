# 레퍼런스 리포트 텍스트 PDF 설계

## 결정

`ReferenceActionSidebar`의 `aria-label="촬영가이드 생성하기"` 대상 액션만 `레퍼런스 리포트 PDF 생성하기`로 교체한다. 이미 화면에 로드된 완료 상태의 Reference 분석 결과를 브라우저에서 `@react-pdf/renderer`로 텍스트 PDF로 만들고, 새 탭 미리보기와 브라우저 다운로드를 제공한다.

이 액션은 `guide-generations` API를 호출하지 않고 `/shooting-guide` 또는 Step 4로 이동하지 않는다. 기존 촬영가이드 진입점과 관련 기능은 변경하지 않는다.

## 입력 및 필수 조건

PDF 입력은 현재 완료된 Reference 분석 응답의 다음 값이다.

대상 액션은 클릭 시 `referenceAnalysisId`로 다시 조회하지 않는다. Reference 화면이 이미 보유한 완료 응답에서 제목·URL·메모·결과를 함께 전달받아 사용하며, ID만 있거나 결과가 없는 상태는 유효한 PDF 입력이 아니다.

- `title`: 응답의 제목. trim 후 비어 있으면 누락으로 간주한다.
- `sourceUrl`: 응답의 원본 URL. 비어 있거나 URL로 해석할 수 없으면 누락으로 간주한다.
- `result`: 완료된 Reference 분석 결과 객체. 완료 상태가 아니거나 결과가 없으면 누락으로 간주한다.
- `memo`: 응답의 메모. `null`, 빈 문자열, 공백만 있는 값은 선택 입력 누락으로 간주한다.

`title`, `sourceUrl`, `result` 중 하나라도 없으면 PDF Blob, 새 탭, 다운로드를 만들지 않고 명시적인 오류를 표시한다. `result`는 분석 요약·전사·프레임워크·스타일·프롬프트 중 하나 이상 렌더링할 수 있는 텍스트를 포함해야 하며, 그렇지 않으면 빈 PDF 방지를 위해 동일하게 차단한다.

## PDF 내용 및 매핑

PDF는 텍스트만 포함한다. 이미지, 썸네일, 영상·오디오 데이터, 외부 미디어 다운로드는 포함하지 않는다.

- 제목: `title`
- 원본 URL: `sourceUrl`
- 메모: `memo`가 있을 때만 표시
- 분석 요약: `result.videoSummary.content`, `flow`, `threeLineSummary`
- 전사: `result.transcriptSegments`의 시간 정보와 `text`. 배열이 비어 있으면 섹션 전체를 숨긴다.
- 프레임워크 분석: `result.frameworkStages`의 `name`, `contentSummary` 및 각 단계에 연결된 전사 텍스트. 단계가 없으면 섹션 전체를 숨긴다.
- 스타일 분석: `result.overallStyle`의 전체 스타일 값과 프레임워크 단계의 스타일 관찰 내용. 표시할 텍스트가 없으면 섹션 전체를 숨긴다.
- 프롬프트·추천: 분석 결과의 `exportPrompt`. 값이 비어 있으면 섹션 전체를 숨긴다. 별도 추천 필드나 새 문구는 만들지 않는다.

선택 섹션은 값이 없을 때 제목, 빈 목록, `기록 없음` 같은 대체 문구를 렌더링하지 않는다. 필수 메타데이터와 하나 이상의 분석 결과 텍스트가 있는 경우에만 유효한 PDF로 취급한다.

## 한글 글꼴 및 자산 계약

`@react-pdf/renderer`의 기본 글꼴은 한글 글리프를 제공하지 않으므로 PDF는 로컬 NanumGothic 자산을 등록해 사용한다. 런타임에 외부 글꼴을 내려받지 않는다.

- 글꼴: `public/fonts/NanumGothic-Regular.ttf`
- 원본: `https://raw.githubusercontent.com/google/fonts/e1118da94a8cb00cf6d06cdac9ef13eb1e5c6ab7/ofl/nanumgothic/NanumGothic-Regular.ttf`
- 글꼴 SHA-256: `76f45ef4a6bcff344c837c95a7dcc26e017e38b5846d5ae0cdcb5b86be2e2d31`
- 글꼴 크기: `2,054,744` bytes
- 라이선스: `public/fonts/NanumGothic-OFL.txt`
- 라이선스 원본: `https://raw.githubusercontent.com/google/fonts/e1118da94a8cb00cf6d06cdac9ef13eb1e5c6ab7/ofl/nanumgothic/OFL.txt`
- 라이선스 SHA-256: `eeacf16032901d0ed0456876ec77b8f0fda6b3fecec7d972f8543eb602e6c30f`

PDF 문서 모듈은 `Font.register({ family: 'NanumGothic', src: '/fonts/NanumGothic-Regular.ttf' })`를 한 번 등록하고, 문서의 모든 텍스트 스타일에 `fontFamily: 'NanumGothic'`을 적용한다. 글꼴 자산·라이선스·checksum/byte 검증 또는 글꼴 등록/렌더링이 실패하면 PDF 생성을 성공 처리하지 않고 명시적인 오류를 표시한다.

## 미리보기 및 다운로드

`@react-pdf/renderer`가 생성한 Blob을 미리보기와 다운로드에 동일하게 사용한다. 미리보기는 Blob URL을 새 탭에서 열고, 다운로드는 명시적인 브라우저 다운로드 동작으로 제공한다. 다운로드 파일명은 `reference-report.pdf`로 한다.

생성 중에는 대상 액션을 비활성화해 중복 생성을 막는다. PDF 렌더링 실패, Blob URL 생성 실패, 팝업 차단, 사용자가 미리보기 탭을 닫은 경우에는 오류 상태를 표시한다. 팝업이 차단된 뒤 비동기 완료 시 자동 다운로드를 시도하지 않고, 현재 화면에서 사용자의 두 번째 클릭으로 다운로드할 수 있는 준비 상태를 제공한다. Blob URL은 미리보기·다운로드가 끝나거나 사용자가 작업을 포기할 때 정리한다.

## 범위 경계

포함 범위는 대상 버튼의 라벨·설명·로딩·오류 상태, 완료된 분석 데이터의 필수 검증, 텍스트 PDF 렌더링, 새 탭 미리보기와 다운로드다. 이 문서는 설계만 다루며 현재 제품 코드와 구현 계획은 포함하지 않는다.

제외 범위는 Backend·AI 호출 또는 변경, 새 API와 저장소, `guide-generations` 호출, `/shooting-guide` 라우팅, 영상 다운로드, 프레임 캡처, FFmpeg, 이미지·썸네일 삽입, 새로운 분석·추천 생성이다. 대상 액션 외 기존 촬영가이드 흐름은 그대로 유지한다.

## 승인 기준

- 필수 데이터가 유효한 완료 분석이면 텍스트 PDF를 새 탭에서 미리 보고 다운로드할 수 있다.
- 제목·URL·분석 결과가 누락되면 PDF가 생성되지 않고 오류가 표시된다.
- 메모·전사·프레임워크·스타일·프롬프트 중 없는 값은 해당 섹션 전체가 숨겨진다.
- 분석 결과 텍스트 없이 빈 PDF가 생성되지 않는다.
- NanumGothic 로컬 자산과 OFL 라이선스의 pinned checksum/byte 검증이 통과하고, 모든 PDF 텍스트가 등록된 NanumGothic 글꼴로 렌더링된다.
- 대상 액션은 `guide-generations` API와 Step 4 라우트를 사용하지 않는다.
- 생성 중 중복 클릭이 차단되고, 팝업 차단·렌더링 실패가 조용히 성공 처리되지 않는다.
- 대상 액션 외 촬영가이드 진입점은 영향을 받지 않는다.

## Self-review

- Placeholder scan: PASS — 미완성 표식과 자리표시자를 남기지 않았다.
- Contradiction scan: PASS — 브라우저 텍스트 Blob PDF와 로컬 NanumGothic 글꼴만 사용하며 API, 영상, 프레임, FFmpeg 경계를 일관되게 제외했다.
- Ambiguity scan: PASS — 필수 데이터, 선택 섹션 숨김, 빈 PDF 차단, 팝업 차단 및 다운로드 동작을 정의했다.
- Scope scan: PASS — 승인된 설계 문서만 작성하며 제품 코드, 구현 계획, Backend·AI·Main 작업을 포함하지 않는다.
