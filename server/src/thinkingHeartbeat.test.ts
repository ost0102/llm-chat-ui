import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatStreamEvent } from '../../shared/chat.js'
import { THINKING_INTERVAL_MS, withThinkingHeartbeat } from './thinkingHeartbeat.js'

/** 테스트가 원하는 시점에 이벤트를 넣을 수 있는 원본 스트림 */
function controlledSource() {
  const queue: ChatStreamEvent[] = []
  let wake: (() => void) | null = null
  let failure: Error | null = null
  let reads = 0
  async function* source(): AsyncGenerator<ChatStreamEvent> {
    while (true) {
      while (queue.length === 0) {
        if (failure) throw failure
        await new Promise<void>((resolve) => (wake = resolve))
      }
      reads++
      yield queue.shift()!
    }
  }
  return {
    source: source(),
    push(event: ChatStreamEvent) {
      queue.push(event)
      wake?.()
    },
    fail(error: Error) {
      failure = error
      wake?.()
    },
    reads: () => reads,
  }
}

const delta = (text: string): ChatStreamEvent => ({ event: 'delta', data: { text } })
const done: ChatStreamEvent = { event: 'done', data: { finishReason: 'stop' } }

/** 감싼 스트림을 백그라운드에서 읽어 받은 이벤트를 모은다 */
function consume(stream: AsyncIterable<ChatStreamEvent>) {
  const received: ChatStreamEvent[] = []
  const finished = (async () => {
    for await (const event of stream) received.push(event)
  })()
  return { received, finished }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('withThinkingHeartbeat', () => {
  it(`이벤트가 ${THINKING_INTERVAL_MS}ms 안에 계속 오면 생각 중 이벤트를 넣지 않고 그대로 통과시킨다`, async () => {
    const src = controlledSource()
    const { received, finished } = consume(withThinkingHeartbeat(src.source))

    src.push(delta('가'))
    await vi.advanceTimersByTimeAsync(THINKING_INTERVAL_MS - 1)
    src.push(delta('나'))
    await vi.advanceTimersByTimeAsync(THINKING_INTERVAL_MS - 1)
    src.push(done)
    await finished

    expect(received).toEqual([delta('가'), delta('나'), done])
  })

  it('delta 없이 시간이 지나면 주기적으로 생각 중 이벤트를 보내고, 경과 시간은 마지막 delta부터 잰다', async () => {
    const src = controlledSource()
    const { received, finished } = consume(withThinkingHeartbeat(src.source))

    // 첫 글자 전 생각 중 (응답 시작부터)
    await vi.advanceTimersByTimeAsync(THINKING_INTERVAL_MS * 2)
    expect(received).toEqual([
      { event: 'thinking', data: { elapsedMs: 5_000 } },
      { event: 'thinking', data: { elapsedMs: 10_000 } },
    ])

    // delta가 오면 경과 시간이 다시 0부터
    src.push(delta('답'))
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(THINKING_INTERVAL_MS)
    expect(received.at(-1)).toEqual({ event: 'thinking', data: { elapsedMs: 5_000 } })

    src.push(done)
    await finished
  })

  it('마지막 이벤트(done) 뒤에는 생각 중 이벤트도, 원본의 다음 이벤트도 보내지 않고 타이머를 남기지 않는다', async () => {
    const src = controlledSource()
    const { received, finished } = consume(withThinkingHeartbeat(src.source))

    src.push(delta('끝'))
    src.push(done)
    src.push(delta('뒤'))
    await finished
    await vi.advanceTimersByTimeAsync(THINKING_INTERVAL_MS * 3)

    expect(received).toEqual([delta('끝'), done])
    expect(src.reads()).toBe(2)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('원본 스트림의 오류(사용자 중단 포함)는 그대로 전달한다', async () => {
    const src = controlledSource()
    const { received, finished } = consume(withThinkingHeartbeat(src.source))

    await vi.advanceTimersByTimeAsync(THINKING_INTERVAL_MS)
    src.fail(new Error('aborted'))

    await expect(finished).rejects.toThrow('aborted')
    expect(received).toEqual([{ event: 'thinking', data: { elapsedMs: 5_000 } }])
    expect(vi.getTimerCount()).toBe(0)
  })
})
