'use client'

import { useRef } from 'react'

import { HomeFooter } from '@/app/_components/HomeFooter'
import { SeoStructuredData } from '@/app/_components/SeoStructuredData'

import { CTA, VideoCard } from './components'
import { useStoryMotion } from './motion'
import Hero from './scenes/Hero'
import Reference from './scenes/Reference'
import Synthesis from './scenes/Synthesis'
import Faq from './scenes/Faq'
import './styles.css'

export function LandingPage() {
  const root = useRef<HTMLDivElement>(null)
  useStoryMotion(root)

  return (
    <>
      <div ref={root} className="bukae-landing">
        <SeoStructuredData />
        <a href="#analysis" className="skip-link">
          분석 소개로 건너뛰기
        </a>
        <Hero />
        <div className="landing-content">
          <Reference />
          <Synthesis />
          <section className="final section">
            <img src="/landing/brand.svg" alt="" />
            <p className="kicker">YOUR NEXT CHAPTER STARTS HERE</p>
            <h2>
              저장해둔 레퍼런스,
              <br />
              이제 <span>내 콘텐츠로</span> 이어보세요.
            </h2>
            <CTA />
          </section>
          <Faq />
        </div>
        <div className="travel-card" aria-hidden="true">
          <VideoCard />
        </div>
        <div className="analysis-travel-card" aria-hidden="true">
          <VideoCard />
        </div>
      </div>
      <HomeFooter />
    </>
  )
}
