import { useEffect, useState } from 'react'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

const MIN_CHARS_PER_FRAME = 1
// 밀린 글자가 많으면 약 이 프레임 수 안에 따라잡도록 한 번에 여러 글자를 낸다.
const CATCH_UP_FRAMES = 30

/** 다음 프레임에 보여 줄 글자 수. 순수 함수라 따로 테스트한다. */
export function nextRevealLength(text: string, current: number): number {
  const backlog = text.length - current
  if (backlog <= 0) return text.length

  let next = Math.min(text.length, current + Math.max(MIN_CHARS_PER_FRAME, Math.ceil(backlog / CATCH_UP_FRAMES)))
  // 이모지 같은 서로게이트 쌍의 앞 절반에서 멈추면 깨진 글자가 잠깐 보이므로 한 칸 더 간다.
  const code = text.charCodeAt(next - 1)
  if (code >= 0xd800 && code <= 0xdbff && next < text.length) next += 1
  return next
}

export interface TypewriterOptions {
  /** 서버 응답이 끝났는지 (메시지 status가 streaming이 아님) */
  isComplete: boolean
  /** 중단·오류처럼 남은 글자를 바로 보여 줘야 할 때 */
  skipAnimation?: boolean
}

export interface TypewriterResult {
  text: string
  /** 아직 화면에 내보낼 글자가 남아 있음 */
  isRevealing: boolean
  /**
   * 서버 응답이 끝났고 화면 출력도 모두 끝남.
   * 완료 안내(live region)와 aria-busy 해제는 서버의 done이 아니라 이 값이 true가 되는 시점에 한다.
   */
  isFinished: boolean
}

export function useTypewriter(source: string, { isComplete, skipAnimation = false }: TypewriterOptions): TypewriterResult {
  const prefersReducedMotion = usePrefersReducedMotion()
  const instant = skipAnimation || prefersReducedMotion

  const [prevSource, setPrevSource] = useState(source)
  // 이미 완료된 메시지로 마운트되면(목록 다시 그리기, 나중에 대화 복원 등) 애니메이션 없이 전체를 보여 준다.
  // 스트리밍 중에 마운트된 메시지만 처음부터 한 글자씩 출력한다.
  const [revealed, setRevealed] = useState(() => (isComplete ? source.length : 0))
  // 렌더 중 이전 값과 비교해 상태를 맞추는 React 공식 패턴(effect보다 한 번 덜 렌더링된다).
  if (source !== prevSource) {
    setPrevSource(source)
    // 앞부분이 같으면 이어서 출력하고, 내용이 바뀌었으면(다시 생성) 처음부터 출력한다.
    if (!source.startsWith(prevSource)) setRevealed(0)
  }

  const visible = instant ? source.length : Math.min(revealed, source.length)

  useEffect(() => {
    if (instant || visible >= source.length) return
    const frame = requestAnimationFrame(() => setRevealed(nextRevealLength(source, visible)))
    return () => cancelAnimationFrame(frame)
  }, [instant, source, visible])

  const caughtUp = visible >= source.length
  return {
    text: source.slice(0, visible),
    isRevealing: !caughtUp,
    isFinished: isComplete && caughtUp,
  }
}
