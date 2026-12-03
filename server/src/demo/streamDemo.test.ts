import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatStreamEvent } from '../../../shared/chat.js'
import { THINKING_INTERVAL_MS, withThinkingHeartbeat } from '../thinkingHeartbeat.js'
import { demoEvents, THINKING_DELAY_MS } from './streamDemo.js'

const TEXT = '가나다라마바사아자차카타파하'.repeat(3)

async function collect(stream: AsyncIterable<ChatStreamEvent>) {
  const out: ChatStreamEvent[] = []
  const finished = (async () => {
    for await (const event of stream) out.push(event)
  })()
  await vi.runAllTimersAsync()
  await finished
  return out
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('데모 시나리오: length', () => {
  it('응답 중간에 done(length)로 끝나고, 정상 완료(done stop)는 보내지 않는다', async () => {
    const events = await collect(demoEvents('length', new AbortController().signal, TEXT))
    const deltas = events.filter((e) => e.event === 'delta')
    const full = events.filter((e) => e.event === 'delta').length

    expect(events.at(-1)).toEqual({ event: 'done', data: { finishReason: 'length' } })
    expect(events.filter((e) => e.event === 'done')).toHaveLength(1)
    // 전체 글자를 다 보내지 않았다
    expect(deltas.map((e) => (e.event === 'delta' ? e.data.text : '')).join('').length).toBeLessThan(TEXT.length)
    expect(full).toBeGreaterThan(0)
  })
})

describe('데모 시나리오: thinking', () => {
  it(`첫 글자 전에 ${THINKING_DELAY_MS / 1000}초 동안 아무것도 보내지 않다가 정상 응답한다`, async () => {
    const stream = demoEvents('thinking', new AbortController().signal, TEXT)
    const first = stream.next()
    let settled = false
    void first.then(() => (settled = true))

    await vi.advanceTimersByTimeAsync(THINKING_DELAY_MS - 1)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(100)
    expect((await first).value).toMatchObject({ event: 'delta' })
    await stream.return(undefined)
  })

  it('생각 중 신호와 함께 쓰면 첫 글자 전까지 5초마다 thinking 이벤트가 들어간다', async () => {
    const events = await collect(withThinkingHeartbeat(demoEvents('thinking', new AbortController().signal, TEXT)))
    const firstDelta = events.findIndex((e) => e.event === 'delta')
    const before = events.slice(0, firstDelta)

    expect(before.every((e) => e.event === 'thinking')).toBe(true)
    expect(before).toHaveLength(Math.floor(THINKING_DELAY_MS / THINKING_INTERVAL_MS))
    expect(events.at(-1)).toEqual({ event: 'done', data: { finishReason: 'stop' } })
  })

  it('생각하는 동안 중단(abort)되면 곧바로 끝난다', async () => {
    const controller = new AbortController()
    const stream = demoEvents('thinking', controller.signal, TEXT)
    const first = stream.next()
    await vi.advanceTimersByTimeAsync(1_000)
    controller.abort()

    await expect(first).rejects.toThrow()
  })
})
