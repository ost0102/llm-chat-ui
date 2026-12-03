import { isTerminalEvent, type ChatStreamEvent } from '../../shared/chat.js'

// delta 없이 이 시간이 지나면 "생각 중" 이벤트를 보낸다. 클라이언트 무응답 타이머(30초)보다 충분히 짧게 잡는다.
export const THINKING_INTERVAL_MS = 5_000

const TICK = Symbol('tick')

/**
 * 어떤 이벤트 스트림이든(데모, OpenAI) 감싸서, 이벤트가 intervalMs 동안 오지 않으면
 * thinking 이벤트를 주기적으로 끼워 넣는다. 제공사와 상관없는 공통 로직이다.
 *
 * - 원래 이벤트는 순서와 내용을 그대로 통과시킨다.
 * - 마지막 이벤트(done/error) 뒤에는 아무것도 보내지 않는다.
 * - 원래 스트림의 오류(사용자 중단 포함)는 그대로 위로 전달한다.
 */
export async function* withThinkingHeartbeat(
  source: AsyncIterable<ChatStreamEvent>,
  intervalMs = THINKING_INTERVAL_MS,
): AsyncGenerator<ChatStreamEvent> {
  const iterator = source[Symbol.asyncIterator]()
  let lastDeltaAt = Date.now()
  let pending = iterator.next()

  try {
    while (true) {
      let timer: ReturnType<typeof setTimeout> | undefined
      const tick = new Promise<typeof TICK>((resolve) => {
        timer = setTimeout(() => resolve(TICK), intervalMs)
      })
      // 다음 이벤트와 타이머 중 먼저 오는 쪽. 타이머가 이겨도 기다리던 다음 이벤트(pending)는 그대로 유지한다.
      const result = await Promise.race([pending, tick]).finally(() => clearTimeout(timer))

      if (result === TICK) {
        yield { event: 'thinking', data: { elapsedMs: Date.now() - lastDeltaAt } }
        continue
      }
      if (result.done) return

      const event = result.value
      if (event.event === 'delta') lastDeltaAt = Date.now()
      yield event
      if (isTerminalEvent(event)) return
      pending = iterator.next()
    }
  } finally {
    // 중간에 끝났을 때 원래 스트림도 정리한다. 기다리지 않는다(원래 스트림이 긴 sleep 중일 수 있다).
    pending.catch(() => {})
    void iterator.return?.()?.catch(() => {})
  }
}
