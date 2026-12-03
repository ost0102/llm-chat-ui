import { useCallback, useEffect, useRef, useState } from 'react'
import { useAnnouncer } from '../announcer/AnnouncerContext'

export type CopyStatus = 'idle' | 'copied' | 'failed'

export const COPY_RESET_MS = 2000

/**
 * 클립보드 복사 + 결과 안내. 버튼 글자가 바뀌는 것만으로는 스크린리더가 알려 주지 않는 경우가 많아
 * 성공과 실패 모두 LiveAnnouncer로도 안내한다.
 */
export function useCopy() {
  const announce = useAnnouncer()
  const [status, setStatus] = useState<CopyStatus>('idle')
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const copy = useCallback(
    async (text: string) => {
      let copied = false
      try {
        // navigator.clipboard는 보안 컨텍스트(https, localhost)에서만 있다. 없으면 여기서 TypeError가 난다.
        await navigator.clipboard.writeText(text)
        copied = true
      } catch {
        copied = false
      }

      setStatus(copied ? 'copied' : 'failed')
      if (copied) announce('복사했습니다.')
      else announce('복사하지 못했습니다.', 'assertive')

      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setStatus('idle'), COPY_RESET_MS)
    },
    [announce],
  )

  return { status, copy }
}
