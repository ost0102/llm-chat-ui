import clsx from 'clsx'
import type { ReactNode } from 'react'

type Tone = 'accent' | 'neutral'

const toneClasses: Record<Tone, string> = {
  accent: 'bg-accent-soft text-on-accent-soft',
  neutral: 'bg-surface-muted text-fg-muted',
}

export function Badge({ tone = 'accent', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold', toneClasses[tone])}>
      {children}
    </span>
  )
}
