import type { ReactNode } from 'react'

interface PageTitleProps {
  title: string
  description: string
  action?: ReactNode
}

export function PageTitle({ title, description, action }: PageTitleProps) {
  return (
    <section className="relative mb-10">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className="font-fluid-28-md text-white">{title}</h1>
          <p className="font-fluid-16-rg mt-2 text-white/60">{description}</p>
        </div>
        {action ? action : null}
      </div>
    </section>
  )
}
