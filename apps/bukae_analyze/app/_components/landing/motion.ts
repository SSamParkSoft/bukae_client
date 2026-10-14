import { useLayoutEffect, type RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { sampleCardJourney } from './cardJourney'

gsap.registerPlugin(ScrollTrigger)

export function useStoryMotion(root: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = root.current
    const scroller = el?.closest<HTMLElement>('[data-landing-scroll]')
    if (!el || !scroller) return

    let alive = true
    const mm = gsap.matchMedia()
    const ctx = gsap.context(() => {
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.note, .chat, .stack-back, .stack-middle, .thought', {
          y: 15,
          opacity: 0,
          duration: 0.65,
          stagger: 0.065,
          clearProps: 'opacity',
        })
        gsap.from('.save-badge', {
          y: -35,
          rotation: -12,
          duration: 1.1,
          delay: 0.5,
          ease: 'power2.out',
        })
        gsap.utils.toArray<SVGPathElement>('.draw-line').forEach((path) => {
          const length = path.getTotalLength()
          gsap.fromTo(
            path,
            { strokeDasharray: length, strokeDashoffset: length },
            {
              strokeDashoffset: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: path.closest('svg'),
                scroller,
                start: 'top 90%',
                end: 'bottom 60%',
                scrub: 0.5,
              },
            },
          )
        })
        gsap.from('.input-side', {
          x: (index) => (index === 0 ? 70 : -70),
          rotation: 0,
          scrollTrigger: {
            trigger: '.reference',
            scroller,
            start: 'top 85%',
            end: 'center center',
            scrub: 0.5,
          },
        })
        const urlField = el.querySelector<HTMLElement>('.url-field')!
        const analysisCard = el.querySelector<HTMLElement>('.analysis-travel-card')!
        const previewAnchor = el.querySelector<HTMLElement>('.url-preview-anchor')!
        const analysisAnchor = el.querySelector<HTMLElement>('.analysis-anchor')!
        const analysisIntro = el.querySelector<HTMLElement>('.analysis-intro')!
        const cardPoint = (anchor: HTMLElement) => {
          const box = el.getBoundingClientRect()
          const rect = anchor.getBoundingClientRect()
          return { x: rect.left - box.left, y: rect.top - box.top, scale: rect.width / 180 }
        }
        el.classList.add('has-analysis-travel')
        gsap.set(analysisCard, { ...cardPoint(previewAnchor), autoAlpha: 0, transformOrigin: '0 0' })
        const analysisDetails = '.analysis-panel, .analysis-media-label, .analysis-index, .analysis-media .media-caption'
        gsap.set(`.url-field input, .url-arrival, .analysis-intro, ${analysisDetails}`, { opacity: 0 })
        gsap.set('.url-placeholder', { opacity: 1 })
        gsap.timeline({
          scrollTrigger: {
            id: 'landing-url-input',
            trigger: '.input-stage',
            scroller,
            start: 'top 30%',
            endTrigger: urlField,
            end: 'center 62%',
            scrub: 0.3,
            invalidateOnRefresh: true,
          },
        })
          .fromTo('.url-connection', { scaleY: 0 }, { scaleY: 1, duration: 0.65, ease: 'none' })
          .to('.url-placeholder', { opacity: 0, duration: 0.1 })
          .to(urlField, { borderColor: '#b8faf6', backgroundColor: '#202c2b', duration: 0.2 })
          .to('.url-field input', { opacity: 1, duration: 0.2 }, '<')
          .to('.url-arrival', { opacity: 1, duration: 0.2 })
          .to(analysisCard, { autoAlpha: 1, duration: 0.2 }, '<')
        let introBottom = cardPoint(analysisIntro).y + analysisIntro.offsetHeight
        const revealIntro = () => {
          const cardY = Number(gsap.getProperty(analysisCard, 'y'))
          // Reveal the section heading only after the moving card clears its text.
          gsap.set(analysisIntro, { opacity: gsap.utils.clamp(0, 1, (cardY - introBottom) / 32) })
        }
        gsap.timeline({
          onUpdate: revealIntro,
          scrollTrigger: {
            id: 'landing-analysis-card',
            trigger: previewAnchor,
            scroller,
            start: 'top 45%',
            endTrigger: analysisAnchor,
            end: 'top 35%',
            scrub: 0.3,
            invalidateOnRefresh: true,
            onRefresh: () => {
              introBottom = cardPoint(analysisIntro).y + analysisIntro.offsetHeight
              revealIntro()
            },
          },
        })
          .to('.url-arrival-copy, .url-check', { opacity: 0, duration: 0.1, ease: 'none' }, 0)
          .fromTo(analysisCard, {
            x: () => cardPoint(previewAnchor).x,
            y: () => cardPoint(previewAnchor).y,
            scale: () => cardPoint(previewAnchor).scale,
          }, {
            x: () => cardPoint(analysisAnchor).x,
            y: () => cardPoint(analysisAnchor).y,
            scale: () => cardPoint(analysisAnchor).scale,
            duration: 1,
            ease: 'none',
          }, 0)
          .fromTo('.analysis-wire', { '--analysis-lines-progress': 0 }, {
            '--analysis-lines-progress': 1, duration: 0.3, ease: 'none',
          })
          .to(analysisDetails, { opacity: 1, duration: 0.2, ease: 'none' })
        gsap
          .timeline({
            scrollTrigger: {
              trigger: '.transition',
              scroller,
              start: 'top 80%',
              end: 'bottom 35%',
              scrub: 0.5,
            },
          })
          .from('.transition h2', { y: 45, scale: 0.96 })
          .from('.source-a', { x: -65, rotation: -5 }, 0.4)
          .from('.source-b', { x: 65, rotation: 5 }, 0.4)
        gsap
          .timeline({
            scrollTrigger: {
              trigger: '.pair',
              scroller,
              start: 'top 65%',
              end: 'bottom 20%',
              scrub: 0.5,
            },
          })
          .from('.extract-a', { x: -30, y: -15 })
          .from('.extract-b', { x: 30, y: -15 }, 0)
          .from('.common-structure', { scale: 0.94 }, 0.45)
        gsap.fromTo('.insight-results', {
          '--insight-lines-progress': 0,
        }, {
          '--insight-lines-progress': 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.insight-results',
            scroller,
            start: 'top 95%',
            end: () => window.matchMedia('(max-width: 800px)').matches ? 'bottom 75%' : 'top 72%',
            scrub: 0.4,
            invalidateOnRefresh: true,
          },
        })
        gsap.utils.toArray<HTMLElement>('.insight-card').forEach((card) => {
          gsap.from(card, {
            y: 18,
            opacity: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: card,
              scroller,
              start: 'top 88%',
              end: 'top 64%',
              scrub: 0.4,
              invalidateOnRefresh: true,
            },
          })
        })
        return () => el.classList.remove('has-analysis-travel')
      })

      mm.add(
        '(min-width: 801px) and (prefers-reduced-motion: no-preference)',
        () => {
          const synthesis = el.querySelector<HTMLElement>('.synthesis')!
          const particles = ['A', 'B'].map((name) => {
            const node = document.createElement('div')
            node.className = 'structure-particle'
            node.setAttribute('aria-hidden', 'true')
            node.textContent = `${name} / 주제 · 표현 방식 · 전개 원리`
            synthesis.append(node)
            return node
          })
          const particlePoint = (selector: string) => {
            const box = synthesis.getBoundingClientRect()
            const rect = el.querySelector(selector)!.getBoundingClientRect()
            return { x: rect.left - box.left, y: rect.top - box.top }
          }
          const extraction = gsap.timeline({
            scrollTrigger: {
              trigger: '.pair',
              scroller,
              start: 'center 65%',
              end: 'top 40%',
              endTrigger: '.common-structure',
              scrub: 0.5,
              invalidateOnRefresh: true,
            },
          })
          particles.forEach((node, index) => {
            extraction
              .fromTo(
                node,
                {
                  x: () =>
                    particlePoint(index === 0 ? '.extract-a' : '.extract-b').x,
                  y: () =>
                    particlePoint(index === 0 ? '.extract-a' : '.extract-b').y,
                  opacity: 0,
                },
                { opacity: 1, duration: 0.1 },
                0,
              )
              .to(
                node,
                {
                  x: () => (synthesis.clientWidth - node.offsetWidth) / 2,
                  y: () => particlePoint('.common-structure').y - node.offsetHeight - 8,
                  rotation: index === 0 ? 3 : -3,
                  duration: 0.65,
                  ease: 'power1.inOut',
                },
                0.1,
              )
              .to(node, { opacity: 0, duration: 0.2 }, 0.75)
          })

          const card = el.querySelector<HTMLElement>('.travel-card')!
          const anchors = ['.hero-anchor', '.input-anchor'].map(
            (selector) => el.querySelector<HTMLElement>(selector)!,
          )
          const point = (index: number) => {
            const rect = anchors[index].getBoundingClientRect()
            const box = el.getBoundingClientRect()
            return {
              x: rect.left - box.left,
              y: rect.top - box.top,
              scale: rect.width / 180,
            }
          }
          el.classList.add('has-travel')
          gsap.set(card, {
            ...point(0),
            autoAlpha: 1,
            transformOrigin: '0 0',
          })
          const journey = { progress: 0 }
          let stops = anchors.map((_, index) => point(index))
          const renderCard = () => {
            gsap.set(card, sampleCardJourney(stops, journey.progress))
          }
          gsap.timeline({
            onUpdate: renderCard,
            scrollTrigger: {
              trigger: '.hero-anchor',
              scroller,
              start: 'top 30%',
              endTrigger: '.input-anchor',
              end: 'top 50%',
              scrub: 0.35,
              invalidateOnRefresh: true,
              onRefresh: () => {
                stops = anchors.map((_, index) => point(index))
                renderCard()
              },
            },
          })
            .fromTo(journey, { progress: 0 }, { progress: 1, duration: 1, ease: 'power1.inOut' })

          return () => {
            el.classList.remove('has-travel')
            particles.forEach((node) => node.remove())
          }
        },
      )
    }, el)

    const refresh = () => {
      if (alive) ScrollTrigger.refresh()
    }
    document.fonts.ready.then(refresh)
    let width = el.clientWidth
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth
        refresh()
      }
    })
    observer.observe(el)

    return () => {
      alive = false
      observer.disconnect()
      mm.revert()
      ctx.revert()
    }
  }, [root])
}
