import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { siOpenai, siGooglegemini, siClaude } from 'simple-icons';
import { Icon } from '../components';
import './outputs.css';

gsap.registerPlugin(ScrollTrigger);
const aiBrands = [
  { name: 'ChatGPT', icon: siOpenai },
  { name: 'Gemini', icon: siGooglegemini },
  { name: 'Claude', icon: siClaude },
];

export default function Outputs() {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const scroller = root.current?.closest<HTMLElement>('[data-landing-scroll]');
    if (!scroller) return;

    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.from('.report-entry', {
          y: 10, opacity: 0, duration: .45, stagger: .14,
          scrollTrigger: {
            trigger: '.report-document',
            scroller,
            start: 'top 88%',
            toggleActions: 'play none none reverse',
          },
        });
        gsap.timeline({
          scrollTrigger: {
            trigger: '.prompt-document',
            scroller,
            start: 'top 88%',
            toggleActions: 'play none none reverse',
          },
        })
          .from('.prompt-document', { y: 12, opacity: 0, duration: .45 })
          .from('.handoff-flow', { y: 8, opacity: 0, duration: .3 }, '-=.08')
          .from('.ai-brand', { y: 8, opacity: 0, duration: .3, stagger: .09 }, '-=.05')
          .from('.handoff-note', { opacity: 0, duration: .25 }, '-=.1');
      }, root);
      return () => ctx.revert();
    });
    return () => media.revert();
  }, []);

  return (
    <section className="deliverables" id="outputs" ref={root} aria-labelledby="outputs-title">
      <div className="deliverables-heading">
        <h3 id="outputs-title">분석 결과는 리포트로,<br />다음 기획은 쓰던 AI에서.</h3>
        <p>영상의 구조와 바이럴 포인트를 정리한 리포트와,<br />내 콘텐츠 기획에 활용할 프롬프트를 함께 제공합니다.</p>
      </div>
      <div className="deliverables-grid">
        <article className="deliverable report-deliverable">
          <span className="deliverable-label">ANALYSIS REPORT / 분석 리포트 제공</span>
          <h4>영상의 구조와 포인트를<br className="desktop-break" /> 리포트로 받아보세요.</h4>
          <p className="deliverable-description">도입부 훅부터 영상 전개, 대본, 바이럴 포인트까지.<br className="desktop-break" /> 다시 꺼내보며 참고할 수 있도록 정리해드립니다.</p>
          <div className="report-document">
            <div className="document-header"><span>리포트 예시</span><span>일부 미리보기</span></div>
            <div className="report-entry"><span className="document-field">영상 전개</span><p>질문으로 시작 → 원인 설명 → 세 가지 교정</p></div>
            <div className="report-entry"><span className="document-field">활용 포인트</span><p>오해를 먼저 짚어 공감을 만드세요.</p></div>
            <div className="document-footer"><span aria-hidden="true">···</span><span>전체 리포트 중 일부 항목입니다.</span></div>
          </div>
        </article>
        <article className="deliverable prompt-deliverable">
          <span className="deliverable-label">PLANNING PROMPT / 기획용 프롬프트 제공</span>
          <h4>쓰던 AI에서,<br className="desktop-break" /> 내 콘텐츠 기획을 완성하세요.</h4>
          <p className="deliverable-description">분석 내용이 담긴 프롬프트를 복사해 평소 쓰던 AI에 붙여넣으세요. AI와 대화하며 아이디어부터 영상 구성, 대본까지 구체화할 수 있습니다.</p>
          <div className="prompt-document">
            <div className="document-header"><span>프롬프트 일부 예시</span><span>분석 맥락 포함</span></div>
            <p>“위 영상의 분석 내용을 바탕으로 내 주제에 맞는 콘텐츠를 기획해줘. 먼저 주제와 타깃을 질문하고, 답변에 맞춰 아이디어와 도입부, 영상 전개를 함께 구체화해줘.”</p>
          </div>
          <div className="ai-handoff">
            <ol className="handoff-flow" aria-label="프롬프트 활용 순서">
              <li>프롬프트 복사</li><li aria-hidden="true"><Icon /></li>
              <li>쓰던 AI에 붙여넣기</li><li aria-hidden="true"><Icon /></li><li>기획 완성</li>
            </ol>
            <ul className="ai-brands" aria-label="평소 사용하는 AI 예시">
              {aiBrands.map(({ name, icon }) => <li className="ai-brand" key={name}>
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={icon.path} /></svg><span>{name}</span>
              </li>)}
            </ul>
            <p className="handoff-note">직접 복사해 붙여넣는 방식입니다. 자동 연동·전송되지 않습니다.</p>
          </div>
        </article>
      </div>
    </section>
  );
}
