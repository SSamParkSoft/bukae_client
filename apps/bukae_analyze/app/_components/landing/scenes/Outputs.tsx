import { useLayoutEffect, useRef } from 'react';
import Image from 'next/image';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
// import { siOpenai, siGooglegemini, siClaude } from 'simple-icons';
// import { Icon } from '../components';
import './outputs.css';

gsap.registerPlugin(ScrollTrigger);
/* const aiBrands = [
  { name: 'ChatGPT', icon: siOpenai },
  { name: 'Gemini', icon: siGooglegemini },
  { name: 'Claude', icon: siClaude },
]; */

export default function Outputs() {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const scroller = root.current?.closest<HTMLElement>('[data-landing-scroll]');
    if (!scroller) return;

    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.from('.report-document', {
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
          .from('.prompt-document', { y: 12, opacity: 0, duration: .45 });
          // .from('.handoff-flow', { y: 8, opacity: 0, duration: .3 }, '-=.08')
          // .from('.ai-brand', { y: 8, opacity: 0, duration: .3, stagger: .09 }, '-=.05')
          // .from('.handoff-note', { opacity: 0, duration: .25 }, '-=.1');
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
            <Image src="/landing/report-preview.png" alt="실제 분석 리포트 예시: 프레임워크 내용, 연출 해석과 관찰 근거" width={801} height={877} sizes="(max-width: 800px) 90vw, 50vw" className="document-preview" />
          </div>
        </article>
        <article className="deliverable prompt-deliverable">
          <span className="deliverable-label">PLANNING PROMPT / 기획용 프롬프트 제공</span>
          <h4>쓰던 AI에서,<br className="desktop-break" /> 내 콘텐츠 기획을 완성하세요.</h4>
          <p className="deliverable-description">분석 내용이 담긴 프롬프트를 복사해 평소 쓰던 AI에 붙여넣으세요. AI와 대화하며 아이디어부터 영상 구성, 대본까지 구체화할 수 있습니다.</p>
          <div className="prompt-document">
            <Image src="/landing/prompt-preview.png" alt="실제 기획 프롬프트 예시: 분석 맥락이 담긴 프롬프트와 AI에 붙여넣기 안내" width={671} height={684} sizes="(max-width: 800px) 90vw, 50vw" className="document-preview" />
          </div>
          {/* <div className="ai-handoff">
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
          </div> */}
        </article>
      </div>
    </section>
  );
}
