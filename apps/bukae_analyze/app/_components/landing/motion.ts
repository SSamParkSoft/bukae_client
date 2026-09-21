import { useLayoutEffect, type RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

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
        gsap.from('.url-field input, .url-arrival', {
          opacity: 0,
          scrollTrigger: {
            trigger: '.input-stage',
            scroller,
            start: 'center 65%',
            end: 'bottom 65%',
            scrub: true,
          },
        })
        gsap.utils.toArray<HTMLElement>('.analysis-row').forEach((row, index) => {
          gsap
            .timeline({
              scrollTrigger: {
                trigger: row,
                scroller,
                start: 'top 78%',
                end: 'bottom 48%',
                scrub: 0.4,
              },
            })
            .fromTo(
              row,
              { borderLeftColor: '#343438', backgroundColor: '#151517' },
              { borderLeftColor: '#b8faf6', backgroundColor: '#232a2a' },
            )
            .fromTo(
              `.segment-${index}`,
              { backgroundColor: '#414145' },
              { backgroundColor: '#b8faf6' },
              0,
            )
        })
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
        gsap
          .timeline({
            scrollTrigger: {
              trigger: '.common-structure',
              scroller,
              start: 'top 65%',
              end: 'bottom 20%',
              scrub: 0.6,
            },
          })
          .from('.idea', {
            x: (index) => (1 - index) * 90,
            y: -25,
            rotation: (index) => (index - 1) * 6,
            stagger: 0.1,
          })
          .from(
            '.expanded-idea',
            { y: -20, scaleY: 0.92, transformOrigin: 'top' },
            0.7,
          )
      })

      mm.add(
        '(min-width: 801px) and (prefers-reduced-motion: no-preference)',
        () => {
          const synthesis = el.querySelector<HTMLElement>('.synthesis')!
          const particles = ['A', 'B'].map((name) => {
            const node = document.createElement('div')
            node.className = 'structure-particle'
            node.setAttribute('aria-hidden', 'true')
            node.textContent = `${name} / 오해 → 원인 → 교정`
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
                  x: () => synthesis.clientWidth / 2 - 100,
                  y: () => particlePoint('.common-structure').y + 12,
                  rotation: index === 0 ? 3 : -3,
                  duration: 0.65,
                  ease: 'power1.inOut',
                },
                0.1,
              )
              .to(node, { opacity: 0, duration: 0.2 }, 0.75)
          })

          const card = el.querySelector<HTMLElement>('.travel-card')!
          const anchors = ['.hero-anchor', '.input-anchor', '.analysis-anchor'].map(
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
          const story = gsap.timeline({
            scrollTrigger: {
              trigger: '.hero-anchor',
              scroller,
              start: 'top 30%',
              endTrigger: '.analysis',
              end: 'top 40%',
              scrub: 0.35,
              invalidateOnRefresh: true,
            },
          })
          const inputDistance = () =>
            Math.max(
              100,
              point(1).y -
                scroller.clientHeight * 0.5 -
                (point(0).y - scroller.clientHeight * 0.3),
            )
          const pauseDistance = () => scroller.clientHeight * 0.38
          const analysisDistance = () =>
            Math.max(
              100,
              el.querySelector('.analysis')!.getBoundingClientRect().top -
                el.getBoundingClientRect().top -
                scroller.clientHeight * 0.4 -
                (point(1).y - scroller.clientHeight * 0.12),
            )
          const buildJourney = () => {
            story.clear()
            const first = inputDistance()
            const second = analysisDistance()
            story
              .fromTo(
                card,
                {
                  x: () => point(0).x,
                  y: () => point(0).y,
                  scale: () => point(0).scale,
                  rotation: 5,
                },
                {
                  x: () => el.clientWidth - 220,
                  rotation: 0,
                  duration: first * 0.2,
                  ease: 'power1.inOut',
                },
              )
              .to(card, {
                y: () => point(1).y,
                scale: () => point(1).scale,
                duration: first * 0.55,
                ease: 'none',
              })
              .to(card, {
                x: () => point(1).x,
                duration: first * 0.25,
                ease: 'power1.inOut',
              })
              .to(card, { duration: pauseDistance() })
              .to(card, {
                x: () => el.clientWidth - 220,
                duration: second * 0.2,
                ease: 'power1.inOut',
              })
              .to(card, {
                y: () => point(2).y,
                duration: second * 0.5,
                ease: 'none',
              })
              .to(card, {
                x: () => point(2).x,
                scale: () => point(2).scale,
                duration: second * 0.3,
                ease: 'power1.inOut',
              })
          }
          buildJourney()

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
