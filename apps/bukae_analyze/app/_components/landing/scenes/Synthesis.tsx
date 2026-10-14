import { motion, useReducedMotion } from 'framer-motion'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useId, useLayoutEffect, useRef, useState } from 'react'

import { Icon, Kicker, VideoCard } from '../components'
import './synthesis.css'

function InsightDisclosure({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const contentId = useId()
  const reduceMotion = useReducedMotion()

  return (
    <div className={`insight-field ${isOpen ? 'is-open' : ''}`}>
      <button
        type="button"
        className="insight-disclosure-toggle"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => setIsOpen((current) => !current)}
      >
        기획 예시
        <Icon />
      </button>
      <motion.div
        id={contentId}
        className="insight-disclosure-content"
        initial={false}
        animate={{ height: isOpen ? 'auto' : 0, opacity: isOpen ? 1 : 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.28, ease: 'easeOut' }}
        onAnimationComplete={() => ScrollTrigger.refresh()}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="insight-example-body">{children}</div>
      </motion.div>
    </div>
  )
}

export default function Synthesis() {
  const [isReversed, setIsReversed] = useState(false)
  const resultsRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const results = resultsRef.current
    if (!results) return
    const previews = Array.from(results.querySelectorAll<HTMLElement>('.insight-card-preview'))
    const copies = previews.map((preview) => preview.firstElementChild as HTMLElement)
    const visuals = previews.map((preview) => preview.lastElementChild as HTMLElement)
    const syncHeights = () => {
      const copyHeight = `${Math.max(...copies.map((copy) => copy.offsetHeight))}px`
      const visualHeight = `${Math.max(...visuals.map((visual) => visual.offsetHeight))}px`
      if (results.style.getPropertyValue('--insight-copy-height') === copyHeight &&
          results.style.getPropertyValue('--insight-visual-height') === visualHeight) return
      results.style.setProperty('--insight-copy-height', copyHeight)
      results.style.setProperty('--insight-visual-height', visualHeight)
      ScrollTrigger.refresh()
    }
    const observer = new ResizeObserver(syncHeights)
    copies.concat(visuals).forEach((element) => observer.observe(element))
    syncHeights()
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <section className="transition section">
        <Kicker>AND THIS IS WHERE IT GETS INTERESTING</Kicker>
        <h2>
          여기서 한 걸음 더,
          <br />
          <span>새로운 기획으로.</span>
        </h2>
        <p>
          좋은 레퍼런스는 찾았는데,
          <br />내 기획에 어떻게 활용할지 막막한가요?
        </p>
        <span className="transition-arrow" aria-hidden="true">
          ↓
        </span>
      </section>

      <section className="synthesis section" id="synthesis">
        <Kicker>03 — 다른 영상, 하나의 실마리</Kicker>
        <h2>
          연결점을 찾는 고민은 AI에게,
          <br />
          발견한 인사이트는 새로운 기획으로
        </h2>
        <span className="example-pill">기획인사이트 · 기획 예시</span>

        <div className="pair">
          <article className="source source-a">
            <VideoCard />
            <div>
              <span className="eyebrow">REFERENCE A</span>
              <h3>퇴근 후 10분 저녁</h3>
              <p>바쁜 저녁에도 간단히 만드는 한 끼</p>
              <div className="extract extract-a">
                완성 음식 먼저
                <br />
                <strong>재료와 조리 순서 → 완성 확인</strong>
              </div>
            </div>
          </article>
          <article className="source source-b">
            <VideoCard type="fitness" />
            <div>
              <span className="eyebrow">REFERENCE B</span>
              <h3>앉아서 굳은 몸 풀기</h3>
              <p>의자에서 따라 하는 가벼운 스트레칭</p>
              <div className="extract extract-b">
                편안해진 움직임 먼저
                <br />
                <strong>동작 순서 → 전후 비교</strong>
              </div>
            </div>
          </article>
        </div>

        <svg
          className="merge-lines"
          viewBox="0 0 1000 120"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            className="draw-line"
            d="M200 0 C200 85 500 25 500 115 M800 0 C800 85 500 25 500 115"
          />
        </svg>

        <div className="common-structure">
          <h3>내 콘텐츠에 맞게 고를 수 있는 기획인사이트</h3>
          <p>주제와 표현 방식을 서로 바꿔보고, 두 영상의 전개 순서를 새 소재에 활용하거나 새로운 형식으로 풀어봅니다.</p>
        </div>

        <div ref={resultsRef} className="insight-results">
          <article className="insight-card insight-transfer">
            <div className="insight-card-preview">
              <div className="insight-card-copy">
                <span className="insight-number">01</span>
                <h3>주제 × 표현 방식</h3>
                <p className="insight-description">
                  한 영상의 주제를 다른 영상의 설명 방식으로 풀어봅니다.
                </p>
              </div>
              <div className="transfer-preview" aria-label="주제와 표현 방식">
                <span>주제</span>
                <span aria-hidden="true">↔</span>
                <span>표현 방식</span>
              </div>
            </div>

            <InsightDisclosure>
              <button
                type="button"
                className="insight-switch"
                aria-label="주제와 표현 방식 바꾸기"
                aria-describedby="transfer-switch-hint"
                onClick={() => setIsReversed((current) => !current)}
              >
                <span className="insight-switch-icon" aria-hidden="true">
                  ↔
                </span>
                조합 바꿔보기
              </button>
              <p className="insight-switch-hint" id="transfer-switch-hint">
                A와 B의 주제와 표현 방식을 서로 바꿉니다.
              </p>

              <div className="transfer-variants" aria-live="polite">
                <div
                  className={`transfer-variant ${!isReversed ? 'is-active' : ''}`}
                  aria-hidden={isReversed}
                >
                  <p
                    className="transfer-combination"
                    aria-label="A 주제 × B 표현 방식"
                  >
                    <span className="source-tag" aria-hidden="true">
                      A
                    </span>{' '}
                    주제 ×{' '}
                    <span className="source-tag" aria-hidden="true">
                      B
                    </span>{' '}
                    표현 방식
                  </p>
                  <p className="transfer-subtitle">
                    10분 저녁을 스트레칭 영상의 전후 비교 방식으로
                  </p>
                  <h4>10분 저녁, 만들기 전과 후를 비교하기</h4>
                </div>

                <div
                  className={`transfer-variant ${isReversed ? 'is-active' : ''}`}
                  aria-hidden={!isReversed}
                >
                  <p
                    className="transfer-combination"
                    aria-label="B 주제 × A 표현 방식"
                  >
                    <span className="source-tag" aria-hidden="true">
                      B
                    </span>{' '}
                    주제 ×{' '}
                    <span className="source-tag" aria-hidden="true">
                      A
                    </span>{' '}
                    표현 방식
                  </p>
                  <p className="transfer-subtitle">
                    스트레칭을 요리 영상의 준비와 순서 소개 방식으로
                  </p>
                  <h4>스트레칭, 준비부터 동작 순서까지 보여주기</h4>
                </div>
              </div>

              <div className="transfer-example-variants">
                <p
                  className={`transfer-example ${!isReversed ? 'is-active' : ''}`}
                  aria-hidden={isReversed}
                >
                  완성된 달걀볶음밥을 먼저 보여주고, 냉장고 속 재료가
                  한 접시로 바뀌는 과정을 담은 뒤 조리 전후를 나란히 비교합니다.
                </p>
                <p
                  className={`transfer-example ${isReversed ? 'is-active' : ''}`}
                  aria-hidden={!isReversed}
                >
                  어깨를 편하게 돌리는 모습을 먼저 보여주고, 의자와 앉는 자세를
                  준비한 뒤 목·어깨·허리를 푸는 동작을 순서대로 보여줍니다.
                </p>
              </div>
            </InsightDisclosure>
          </article>

          <article className="insight-card insight-framework">
            <div className="insight-card-preview">
              <div className="insight-card-copy">
                <span className="insight-number">02</span>
                <h3>두 영상의 전개 순서 활용</h3>
                <p className="insight-description">
                  결과를 먼저 보여주고, 따라 할 순서를 알려준 뒤 변화를 확인합니다.
                </p>
              </div>
              <p className="framework-flow">
                결과 먼저 <Icon /> 따라 할 순서 <Icon /> 변화 확인
              </p>
            </div>
            <InsightDisclosure>
              <h4>퇴근 후 5분, 책상 정리하기</h4>
              <p>
                정돈된 책상을 먼저 보여주고, 컵 치우기·종이 분류하기·키보드 닦기를
                순서대로 담은 뒤 정리 전후의 책상을 비교합니다.
              </p>
            </InsightDisclosure>
          </article>

          <article className="insight-card insight-format">
            <div className="insight-card-preview">
              <div className="insight-card-copy">
                <span className="insight-number">03</span>
                <h3>새로운 포맷 제안</h3>
                <p className="insight-description">
                  요리와 스트레칭을 퇴근 후 일상을 담은 영상으로 엮어봅니다.
                </p>
              </div>
              <div
                className="format-comparison"
                aria-label="10분 저녁과 몸 풀기"
              >
                <span>10분 저녁</span>
                <small aria-hidden="true">+</small>
                <span>몸 풀기</span>
              </div>
            </div>
            <InsightDisclosure>
              <h4>밥 짓고 몸 풀고, 퇴근 후 나를 챙기는 시간</h4>
              <p>
                완성된 저녁과 편안하게 어깨를 돌리는 모습을 먼저 보여줍니다.
                밥을 익히는 동안 의자에서 몸을 풀고, 마지막에 한 끼와 스트레칭을
                마친 모습을 담아 퇴근 후 루틴으로 만듭니다.
              </p>
            </InsightDisclosure>
          </article>
        </div>
      </section>
    </>
  )
}
