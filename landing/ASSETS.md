# 자산 출처

## 결과물 영역의 AI 로고

- ChatGPT: `simple-icons`의 `siOpenai` Blossom 원본 path. 패키지가 명시한 공식 출처: https://openai.com/brand
- Gemini: `siGooglegemini` 원본 path. 출처: https://gemini.google.com
- Claude: `siClaude` 원본 path. 출처: https://claude.ai
- 모두 직접 그린 대체 아이콘이 아닌 패키지에 수록된 브랜드 SVG를 로컬 번들에 포함합니다. 원본 24×24 비율을 유지하며 검정 배경용 단색 흰색으로 표시합니다. 공식 웹사이트에서 직접 받은 배포 ZIP은 아닙니다.
- 로고와 이름은 비대화형 목록이며 링크·버튼·hover 효과가 없습니다. 사용자가 프롬프트를 직접 복사해 붙여넣는 흐름을 안내합니다.

- 부캐 원본 심볼: https://www.bukae.co.kr/bukae_favicon_light.svg → `public/brand.svg`. 2026-09-21 실제 사이트에서 확인한 원본 SVG를 보존했습니다.
- 부캐 워드마크: 실제 사이트의 소문자 `bukae` 텍스트·얇은 SUIT 스타일을 반영했습니다. 독립적인 로고를 임의로 만들지 않았습니다.
- 플랫폼 로고: `simple-icons`의 `siYoutube`, `siInstagram`, `siTiktok` 원본 path를 사용합니다. 빌드 시 필요한 세 로고만 번들에 포함되며 원본 24×24 비율을 유지합니다. 직접 유사하게 그린 로고가 아닙니다. 공식 배포 ZIP을 직접 확보한 것은 아니며, 브랜드 자산을 수록한 오픈소스 배포본을 사용했습니다.
- YouTube 공식 출처(아이콘 패키지 메타데이터): https://www.youtube.com/howyoutubeworks/resources/brand-resources/#logos-icons-and-colors
- Instagram 공식 출처(아이콘 패키지 메타데이터): https://about.meta.com/brand/resources/instagram
- TikTok 출처(아이콘 패키지 메타데이터): https://tiktok.com
- Simple Icons 배포·라이선스: https://github.com/simple-icons/simple-icons (아이콘은 CC0, 각 브랜드 상표권은 해당 권리자 소유).
- SUIT Variable: https://github.com/sunn-us/SUIT (SIL Open Font License). 공식 저장소의 jsDelivr CSS를 불러옵니다. https://cdn.jsdelivr.net/gh/sunn-us/SUIT@2/fonts/variable/woff2/SUIT-Variable.css
- 썸네일: 프로젝트에서 직접 구성한 타이포그래피 포스터입니다. 실제 크리에이터, 얼굴, 영상 성과, 조회수, 분석 결과를 사용하거나 만들어내지 않았습니다.
- 일반 UI 아이콘·연결선: 일관된 1.5px 선의 SVG와 GSAP 드로잉입니다.

폰트 이외에는 외부 이미지 요청이 없습니다. 네트워크가 끊기면 시스템 sans-serif로 표시됩니다. 완전한 오프라인 배포가 필요하면 SUIT 공식 WOFF2와 라이선스를 내려받아 `public/fonts/`에 넣고 CSS 경로를 바꾸세요.
