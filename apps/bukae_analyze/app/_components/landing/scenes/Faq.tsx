import { motion, useReducedMotion } from 'framer-motion'
import { useId, useState } from 'react'

import './faq.css'

const questions = [
  {
    question: 'Bukae(부캐)는 어떤 서비스인가요?',
    answer: 'Bukae(부캐)는 저장해둔 레퍼런스를 내 콘텐츠 기획으로 연결해주는 AI 숏폼 레퍼런스 분석 서비스예요. 영상 링크를 넣으면 구조와 표현 방식을 분석하고, 모아둔 레퍼런스에서 새로운 기획인사이트를 찾아줘요. 다음 소재가 막힌 크리에이터도, 첫 영상을 준비하는 사람도 레퍼런스 하나부터 시작할 수 있어요.',
  },
  {
    question: '어떤 영상 링크를 넣을 수 있나요?',
    answer: '유튜브, 인스타그램, 틱톡 세 플랫폼의 3분 이내의 쇼츠 영상을 지원해요. 참고하고 싶은 영상의 공유 링크를 복사해 레퍼런스에 추가해주세요.',
  },
  {
    question: '레퍼런스를 분석하면 무엇을 볼 수 있나요?',
    answer: '영상의 내용, 전개 순서, 실제로 한 말을 확인할 수 있어요. 핵심 요약으로 무슨 내용인지 빠르게 파악하고, 영상 프레임워크로 무엇을 먼저 보여주고 어떻게 마무리하는지 살펴보며 내 영상의 순서를 잡을 수 있어요. 전체 스크립트로 실제로 한 말을 읽으며 내 대본에 참고할 표현을 찾을 수 있어요. 분석 결과는 리포트로도 받아볼 수 있어요.',
  },
  {
    question: '저장한 레퍼런스를 새 기획으로 어떻게 연결하나요?',
    answer: '분석한 레퍼런스 두 개를 선택하면 AI가 함께 살펴보고 기획인사이트를 제안해요. 한 영상의 주제에 다른 영상의 표현 방식을 적용하거나, 두 영상의 전개 순서를 새 소재에 활용하거나, 새로운 형식으로 바꾸는 방향을 찾을 수 있어요.',
  },
  {
    question: '분석 결과를 ChatGPT 같은 AI에서 활용할 수 있나요?',
    answer: '네. 부캐에서 기획용 프롬프트를 복사해 평소 사용하는 AI에 붙여넣으면 돼요. 레퍼런스의 분석 맥락을 바탕으로 대화하며 내 주제에 맞는 아이디어, 영상 구성, 대본을 구체화할 수 있어요.',
  },
]

export default function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const id = useId()
  const reduceMotion = useReducedMotion()

  return (
    <section className="landing-faq section" id="faq" aria-labelledby="faq-title">
      <p className="kicker">FAQ</p>
      <h2 id="faq-title">자주 묻는 질문</h2>
      <div className="faq-list">
        {questions.map(({ question, answer }, index) => (
          <div className="faq-item" key={question}>
            <h3>
              <button
                className="faq-toggle"
                type="button"
                aria-expanded={openIndex === index}
                aria-controls={`${id}-answer-${index}`}
                onClick={() => setOpenIndex((current) => current === index ? null : index)}
              >
                <span>{question}</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </h3>
            <motion.div
              id={`${id}-answer-${index}`}
              className="faq-answer"
              initial={false}
              animate={{ height: openIndex === index ? 'auto' : 0, opacity: openIndex === index ? 1 : 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.28, ease: 'easeOut' }}
              aria-hidden={openIndex !== index}
              inert={openIndex !== index}
            >
              <p>{answer}</p>
            </motion.div>
          </div>
        ))}
      </div>
    </section>
  )
}
