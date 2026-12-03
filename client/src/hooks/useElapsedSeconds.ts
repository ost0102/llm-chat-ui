import { useEffect, useState } from 'react'

/**
 * 마운트된 시점부터 지난 초를 1초마다 갱신한다. 언마운트되면 타이머를 정리한다.
 * 1씩 더하지 않고 시작 시각과의 차이로 계산해서, 백그라운드 탭에서 타이머가 늦게 돌아도 실제 시간과 맞다.
 */
export function useElapsedSeconds(): number {
  const [startedAt] = useState(() => Date.now())
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(id)
  }, [startedAt])

  return seconds
}
