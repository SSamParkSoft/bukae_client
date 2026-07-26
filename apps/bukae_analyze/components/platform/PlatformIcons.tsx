interface PlatformIconProps {
  className?: string
}

export function YouTubeShortsIcon({ className = 'size-4' }: PlatformIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="4" fill="#FF0033" />
      <path d="M10.5 9.2v5.6l4.8-2.8-4.8-2.8Z" fill="white" />
    </svg>
  )
}

export function InstagramIcon({ className = 'size-4' }: PlatformIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="instagram-gradient" x1="4" y1="20" x2="20" y2="4" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEDA75" />
          <stop offset="0.35" stopColor="#FA7E1E" />
          <stop offset="0.65" stopColor="#D62976" />
          <stop offset="1" stopColor="#4F5BD5" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="16"
        height="16"
        rx="5"
        fill="none"
        stroke="url(#instagram-gradient)"
        strokeWidth="2"
      />
      <circle
        cx="12"
        cy="12"
        r="3.4"
        fill="none"
        stroke="url(#instagram-gradient)"
        strokeWidth="2"
      />
      <circle cx="16.8" cy="7.2" r="1.2" fill="#D62976" />
    </svg>
  )
}

export function TikTokIcon({ className = 'size-4' }: PlatformIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M15 4h2.3c.4 2.3 1.8 3.8 4 4.2v2.4c-1.4-.1-2.8-.5-3.9-1.4v5.4c0 2.9-2 4.8-4.9 4.8-2.6 0-4.5-1.7-4.5-4.1 0-2.6 2-4.3 4.8-4.3.3 0 .6 0 .9.1v2.6c-.3-.1-.6-.1-.9-.1-1.2 0-2 .7-2 1.7s.7 1.6 1.8 1.6c1.2 0 2-.8 2-2.4V4h.4Z"
        fill="#25F4EE"
      />
      <path
        d="M13.4 4h2.3c.4 2.3 1.8 3.8 4 4.2v2.4c-1.4-.1-2.8-.5-3.9-1.4v5.4c0 2.9-2 4.8-4.9 4.8-2.6 0-4.5-1.7-4.5-4.1 0-2.6 2-4.3 4.8-4.3.3 0 .6 0 .9.1v2.6c-.3-.1-.6-.1-.9-.1-1.2 0-2 .7-2 1.7s.7 1.6 1.8 1.6c1.2 0 2-.8 2-2.4V4h.4Z"
        fill="#FE2C55"
      />
      <path
        d="M14.2 4h2.4c.4 2.5 1.8 4 4.1 4.5v2.5c-1.5-.1-3-.6-4.1-1.5v5.7c0 3.1-2.1 5-5.1 5-2.7 0-4.7-1.8-4.7-4.3 0-2.7 2.1-4.5 5-4.5.3 0 .6 0 .9.1v2.7c-.3-.1-.6-.1-.9-.1-1.3 0-2.2.7-2.2 1.8 0 1 .8 1.7 1.9 1.7 1.3 0 2.1-.8 2.1-2.5V4h.6Z"
        fill="white"
      />
    </svg>
  )
}
