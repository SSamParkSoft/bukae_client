import Link from 'next/link'
import { siInstagram, siTiktok, siYoutube } from 'simple-icons'
import { useLandingEntry } from '@/app/_components/HomeAudience'

import { SERVICE_URL } from './content'

type IconKind = 'arrow' | 'save' | 'share' | 'link' | 'play'

export function Icon({
  kind = 'arrow',
  className = '',
}: {
  kind?: IconKind
  className?: string
}) {
  const paths: Record<IconKind, string> = {
    arrow: 'M4 12h16m-6-6 6 6-6 6',
    save: 'M6 3h12v18l-6-4-6 4V3Z',
    share: 'M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7',
    link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
    play: 'm9 5 11 7-11 7V5Z',
  }

  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[kind]} />
    </svg>
  )
}

export function Platform({
  name = 'youtube',
}: {
  name?: 'youtube' | 'instagram' | 'tiktok'
}) {
  const data = {
    youtube: siYoutube,
    instagram: siInstagram,
    tiktok: siTiktok,
  }[name]

  return (
    <svg
      role="img"
      aria-label={data.title}
      className={`platform ${name}`}
      viewBox="0 0 24 24"
    >
      <path d={data.path} />
    </svg>
  )
}

export function CTA({ small = false }: { small?: boolean }) {
  const { enter, isPending } = useLandingEntry()

  return (
    <Link
      className={`cta ${small ? 'small' : ''}`}
      href={SERVICE_URL}
      aria-disabled={isPending}
      aria-busy={isPending}
      onClick={(event) => {
        event.preventDefault()
        if (!isPending) void enter()
      }}
    >
      {small ? '시작하기' : '내 레퍼런스 분석하기'}
      <Icon />
    </Link>
  )
}

export function Brand() {
  return (
    <a className="brand" href="#top" aria-label="부캐 처음으로">
      <img src="/landing/brand.svg" alt="" />
      bukae
    </a>
  )
}

export function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="kicker">{children}</p>
}

export function VideoCard({
  type = 'ai',
  className = '',
}: {
  type?: 'ai' | 'fitness' | 'design'
  className?: string
}) {
  const video = type === 'ai'
    ? { title: '퇴근 후 10분 저녁', category: '요리 · 일상', duration: '0:38' }
    : type === 'fitness'
      ? { title: '앉아서 굳은 몸 풀기', category: '운동 · 스트레칭', duration: '0:42' }
      : { title: '작은 책상 정리하기', category: '공간 · 일상', duration: '0:31' }

  return (
    <div
      className={`video-card ${type} ${className}`}
      role="img"
      aria-label={`${video.title}, ${video.duration}, 재생되지 않는 영상 예시`}
    >
      <div className="poster-art" aria-hidden="true" />
      <div className="video-top">
        <Platform name={type === 'fitness' ? 'instagram' : type === 'design' ? 'tiktok' : 'youtube'} />
        <span>영상 예시</span>
      </div>
      <div className="video-bottom">
        <span className="video-category">{video.category}</span>
        <strong>{video.title}</strong>
        <div className="video-foot">
          <span className="video-duration"><Icon kind="play" />{video.duration}</span>
          <span>미리보기 이미지</span>
        </div>
        <div className="video-progress" aria-hidden="true"><span /></div>
      </div>
    </div>
  )
}
