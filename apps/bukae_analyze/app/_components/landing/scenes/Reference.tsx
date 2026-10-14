import Outputs from './Outputs'
import { Kicker, VideoCard, Platform, Icon } from '../components'
import { EXAMPLE_URL, analysis } from '../content'
import { AnalysisConnections } from '../AnalysisConnections'

export default function Reference() {
  return (
    <>
      <section className="reference section" id="reference">
        <div className="vertical-line" aria-hidden="true" />
        <Kicker>01 — 레퍼런스에서 시작</Kicker>
        <h2>만들고 싶은 영상,<br />링크만 넣으시면 됩니다.</h2>
        <p className="section-description">유튜브·인스타그램·틱톡의 레퍼런스 링크로 시작하세요.</p>
        <div className="input-stage">
          <VideoCard type="fitness" className="input-side input-left" />
          <div className="card-anchor input-anchor"><VideoCard className="static-card" /></div>
          <VideoCard type="design" className="input-side input-right" />
        </div>
        <div className="url-demo">
          <div className="demo-label">
            <span>영상에서 복사한 링크 하나면 충분해요</span>
            <div><Platform /><Platform name="instagram" /><Platform name="tiktok" /></div>
          </div>
          <label htmlFor="demo-url" className="sr-only">퇴근 후 10분 저녁 영상의 링크 입력 예시 (읽기 전용)</label>
          <div className="url-field">
            <span className="url-connection" aria-hidden="true" />
            <Icon kind="link" />
            <div className="url-value">
              <span className="url-placeholder" aria-hidden="true">영상 링크를 붙여넣으세요</span>
              <input id="demo-url" readOnly value={EXAMPLE_URL} tabIndex={-1} />
            </div>
            <Icon />
          </div>
          <p>이해를 돕기 위해 만든 영상과 분석 예시예요. 실제 영상은 재생되지 않아요.</p>
          <div className="url-arrival" aria-hidden="true">
            <div className="url-preview-anchor"><VideoCard className="static-card" /></div>
            <span className="url-arrival-copy"><strong>퇴근 후 10분 저녁</strong><span>링크에서 영상을 불러왔어요</span></span>
            <span className="url-check">✓</span>
          </div>
        </div>
      </section>
      <section className="analysis section" id="analysis">
        <div className="analysis-intro">
          <Kicker>02 — 하나의 영상을 깊이 읽기</Kicker>
          <h2>몇 번을 돌려봤던 영상,<br /><span className="muted">이제</span> 구조가 보입니다.</h2>
          <p className="section-description">무슨 이야기인지, 어떻게 풀어가는지, 어떤 말을 쓰는지.<br />세 가지 관점으로 살펴보고 내 영상에 활용할 부분을 찾아보세요.</p>
        </div>
        <div className="analysis-layout">
          <div className="analysis-media">
            <p className="analysis-media-label">분석할 영상 예시</p>
            <div className="card-anchor analysis-anchor"><VideoCard className="static-card" /></div>
            <nav className="analysis-index" aria-label="분석 예시 항목">
              {analysis.map((item, index) => (
                <a key={item.name} className={`segment-${index}`} href={`#detail-${index}`}>
                  <span>{String(index + 1).padStart(2, '0')}</span>{item.label}
                </a>
              ))}
            </nav>
            <p className="media-caption">하나의 영상에서, 내 기획의 실마리로.</p>
          </div>
          <div className="analysis-panel">
            <div className="panel-heading">
              <span>이 영상을 분석하면</span><span className="example-pill">분석 예시</span>
            </div>
            {analysis.map((item, index) => (
              <article id={`detail-${index}`} key={item.name} className={`analysis-row row-${index}`}>
                <div className="row-number">{String(index + 1).padStart(2, '0')}</div>
                <div>
                  <div className="row-meta"><span>{item.name}</span><span>{item.meta}</span></div>
                  <h3 className="analysis-question">{item.question}</h3>
                  <p className="analysis-purpose">{item.purpose}</p>
                  <div className="analysis-example">
                    <h4>{item.title}</h4>
                    <p>{item.body}</p>
                    {item.interpretation && (
                      <div className="analysis-interpretation">
                        <span>이 장면을 이렇게 보여주는 이유</span><p>{item.interpretation}</p>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <AnalysisConnections />
        </div>
        <Outputs />
      </section>
    </>
  )
}
