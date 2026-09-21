import { motion, useReducedMotion } from 'framer-motion'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useId, useState } from 'react'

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
              <h3>AI 도구 활용법</h3>
              <p>토큰을 비효율적으로 사용하는 문제</p>
              <div className="extract extract-a">
                많이 물으면 더 좋다?
                <br />
                <strong>질문의 맥락부터 교정하기</strong>
              </div>
            </div>
          </article>
          <article className="source source-b">
            <VideoCard type="fitness" />
            <div>
              <span className="eyebrow">REFERENCE B</span>
              <h3>운동 자세 교정</h3>
              <p>동작의 겉모습만 따라 하는 문제</p>
              <div className="extract extract-b">
                모양만 같으면 될까?
                <br />
                <strong>움직임의 원리부터 이해하기</strong>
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
          <p>주제와 표현 방식을 서로 바꿔보고, 공통 원리는 새로운 소재와 형식으로 확장합니다.</p>
        </div>

        <div className="insight-results">
          <article className="insight-card insight-transfer">
            <div className="insight-card-preview">
              <span className="insight-number">01</span>
              <h3>주제 × 표현 방식</h3>
              <p className="insight-description">
                한 영상의 주제를 다른 영상의 설명 방식으로 풀어봅니다.
              </p>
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
                    AI 도구 활용법을 운동 자세 교정 방식으로
                  </p>
                  <h4>AI 질문, 틀린 자세와 바른 자세로 비교하기</h4>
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
                    운동 자세 교정을 AI 도구 활용법 방식으로
                  </p>
                  <h4>운동 자세, 질문에서 원인과 교정법 찾기</h4>
                </div>
              </div>

              <div className="transfer-example-variants">
                <p
                  className={`transfer-example ${!isReversed ? 'is-active' : ''}`}
                  aria-hidden={isReversed}
                >
                  막연한 질문과 맥락을 갖춘 질문을 나란히 보여주고,
                  목적·상황·조건을 질문 전 체크리스트로 제안합니다.
                </p>
                <p
                  className={`transfer-example ${isReversed ? 'is-active' : ''}`}
                  aria-hidden={!isReversed}
                >
                  “왜 같은 동작인데 자극이 다를까?”라는 질문에서 시작해
                  원인을 설명하고 세 가지 자세 체크리스트로 마무리합니다.
                </p>
              </div>
            </InsightDisclosure>
          </article>

          <article className="insight-card insight-framework">
            <div className="insight-card-preview">
              <span className="insight-number">02</span>
              <h3>공통 프레임워크 활용</h3>
              <p className="insight-description">
                두 영상이 공유하는 설득 순서를 새 주제에 적용합니다.
              </p>
              <p className="framework-flow">
                오해 <Icon /> 원인 <Icon /> 작은 교정
              </p>
            </div>
            <InsightDisclosure>
              <h4>오래 앉기보다, 제대로 기억하는 공부법</h4>
              <p>
                공부법을 주제로 “오래 앉아 있으면 잘 외운다”는 오해를 짚고,
                복습 간격이 원인임을 설명한 뒤 오늘 적용할 작은 교정을
                제안합니다.
              </p>
            </InsightDisclosure>
          </article>

          <article className="insight-card insight-format">
            <div className="insight-card-preview">
              <span className="insight-number">03</span>
              <h3>새로운 포맷 제안</h3>
              <p className="insight-description">
                두 영상의 공통 원리를 대비가 선명한 포맷으로 바꿉니다.
              </p>
              <div
                className="format-comparison"
                aria-label="따라 하기 대 이해하기"
              >
                <span>따라 하기</span>
                <small aria-hidden="true">vs</small>
                <span>이해하기</span>
              </div>
            </div>
            <InsightDisclosure>
              <h4>따라 한 사람 vs 이해한 사람</h4>
              <p>
                “따라 하기 vs 이해하기” 두 실험을 같은 조건에서 진행하고,
                결과보다 원리를 이해한 쪽이 다음 상황에 어떻게 대응하는지
                비교합니다.
              </p>
            </InsightDisclosure>
          </article>
        </div>
      </section>
    </>
  )
}
