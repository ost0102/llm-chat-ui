import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnnouncerContext, type Announce, type Politeness } from './AnnouncerContext'

// 비운 뒤 다시 채우기까지의 간격. 같은 렌더에서 바로 바꾸면 DOM 변화가 없어 같은 문장이 다시 읽히지 않는다.
const REFILL_DELAY_MS = 100

/**
 * 스크린리더 안내 전용 live region. 메시지 목록 자체는 live region이 아니고, 필요한 시점에만 여기에 문장을 넣는다.
 * 두 영역 모두 첫 렌더부터 DOM에 있어야 한다. 나중에 추가된 live region은 첫 변화가 안내되지 않는 경우가 많다.
 */
export function LiveAnnouncerProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Record<Politeness, string>>({ polite: '', assertive: '' })
  const timersRef = useRef<Partial<Record<Politeness, ReturnType<typeof setTimeout>>>>({})

  const announce = useCallback<Announce>((message, politeness = 'polite') => {
    clearTimeout(timersRef.current[politeness])
    setMessages((prev) => ({ ...prev, [politeness]: '' }))
    timersRef.current[politeness] = setTimeout(() => {
      setMessages((prev) => ({ ...prev, [politeness]: message }))
    }, REFILL_DELAY_MS)
  }, [])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      clearTimeout(timers.polite)
      clearTimeout(timers.assertive)
    }
  }, [])

  return (
    <AnnouncerContext value={announce}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {messages.polite}
      </div>
      {/* role="alert"는 일부 스크린리더에서 두 번 읽혀서 aria-live만 쓴다. */}
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {messages.assertive}
      </div>
    </AnnouncerContext>
  )
}
