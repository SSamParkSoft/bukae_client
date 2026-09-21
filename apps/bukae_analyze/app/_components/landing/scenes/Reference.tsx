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
            <span>사용 예시</span>
            <div><Platform /><Platform name="instagram" /><Platform name="tiktok" /></div>
          </div>
          <label htmlFor="demo-url" className="sr-only">레퍼런스 예시 링크 (읽기 전용)</label>
          <div className="url-field">
            <Icon kind="link" />
            <input id="demo-url" readOnly value={EXAMPLE_URL} tabIndex={0} />
            <span className="url-arrival">예시 링크 선택됨</span><Icon />
          </div>
          <p>서비스 흐름을 설명하는 데모입니다. 실제 영상이나 분석 API에 연결되지 않습니다.</p>
        </div>
      </section>
      <section className="analysis section" id="analysis">
        <Kicker>02 — 하나의 영상을 깊이 읽기</Kicker>
        <h2>몇 번을 돌려봤던 영상,<br /><span className="muted">이제</span> 구조가 보입니다.</h2>
        <div className="analysis-layout">
          <div className="analysis-media">
            <div className="card-anchor analysis-anchor"><VideoCard className="static-card" /></div>
            <nav className="analysis-index" aria-label="분석 예시 항목">
              {analysis.map((item, index) => (
                <a key={item.name} className={`segment-${index}`} href={`#detail-${index}`}>
                  <span>{String(index + 1).padStart(2, '0')}</span>{item.name}
                </a>
              ))}
            </nav>
            <p className="media-caption">같은 레퍼런스, 새로운 관점.</p>
          </div>
          <div className="analysis-panel">
            <div className="panel-heading">
              <span>REFERENCE BREAKDOWN</span><span className="example-pill">분석 예시</span>
            </div>
            {analysis.map((item, index) => (
              <article id={`detail-${index}`} key={item.name} className={`analysis-row row-${index}`}>
                <div className="row-number">{String(index + 1).padStart(2, '0')}</div>
                <div>
                  <div className="row-meta"><h3>{item.name}</h3><span>{item.meta}</span></div>
                  <h4>{item.title}</h4>
                  <p>{item.body}</p>
                  {item.interpretation && (
                    <div className="analysis-interpretation">
                      <span>연출 해석</span><p>{item.interpretation}</p>
                    </div>
                  )}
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
