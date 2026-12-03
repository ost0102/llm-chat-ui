import clsx from 'clsx'
import type { ReactNode } from 'react'

type Tone = 'violet' | 'slate'

const toneClasses: Record<Tone, string> = {
  violet: 'bg-violet-100 text-violet-800',
  slate: 'bg-slate-100 text-slate-700',
}

export function Badge({ tone = 'violet', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold', toneClasses[tone])}>
      {children}
    </span>
  )
}
