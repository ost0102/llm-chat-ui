import { createContext, useContext } from 'react'

export type Politeness = 'polite' | 'assertive'
export type Announce = (message: string, politeness?: Politeness) => void

export const AnnouncerContext = createContext<Announce | null>(null)

export function useAnnouncer(): Announce {
  const announce = useContext(AnnouncerContext)
  if (!announce) throw new Error('useAnnouncer는 LiveAnnouncerProvider 안에서만 쓸 수 있습니다.')
  return announce
}
