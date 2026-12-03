import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatStreamEvent } from '../../../shared/chat.js'
import { fake, fakeStream } from './fakeEvents.js'
import { toChatEvents } from './toChatEvents.js'

async function collect(stream: AsyncIterable<ChatStreamEvent>) {
  const out: ChatStreamEvent[] = []
  for await (const event of stream) out.push(event)
  return out
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('toChatEvents: OpenAI 스트림 → 우리 SSE 이벤트', () => {
  it('텍스트 delta는 delta로, completed는 done(stop)으로 바꾸고 나머지 이벤트는 무시한다', async () => {
    const events = await collect(
      toChatEvents(fakeStream([fake.created(), fake.reasoning(), fake.delta('안녕'), fake.delta('하세요'), fake.completed()])),
    )
    expect(events).toEqual([
      { event: 'delta', data: { text: '안녕' } },
      { event: 'delta', data: { text: '하세요' } },
      { event: 'done', data: { finishReason: 'stop' } },
    ])
  })

  it('모델의 거절 문장도 delta로 보여 준다', async () => {
    const events = await collect(toChatEvents(fakeStream([fake.refusal('도와드릴 수 없습니다.'), fake.completed()])))
    expect(events[0]).toEqual({ event: 'delta', data: { text: '도와드릴 수 없습니다.' } })
  })

  it('최대 출력 토큰에 걸려 미완료되면 done(length)', async () => {
    const events = await collect(toChatEvents(fakeStream([fake.delta('잘린'), fake.incomplete('max_output_tokens')])))
    expect(events.at(-1)).toEqual({ event: 'done', data: { finishReason: 'length' } })
  })

  it('안전 정책(content_filter)으로 미완료되면 오류로 알린다', async () => {
    const events = await collect(toChatEvents(fakeStream([fake.incomplete('content_filter')])))
    expect(events).toEqual([
      { event: 'error', data: { code: 'STREAM_FAILED', message: '안전 정책에 따라 이 요청에는 응답할 수 없습니다.' } },
    ])
  })

  it.each([
    ['response.failed (server_error)', fake.failed('server_error'), 'UPSTREAM_UNAVAILABLE'],
    ['error 이벤트 (rate_limit_exceeded)', fake.error('rate_limit_exceeded'), 'RATE_LIMITED'],
    ['error 이벤트 (알 수 없는 코드)', fake.error(null), 'STREAM_FAILED'],
  ])('%s → 한국어 안내, 원래 내용은 서버 로그에만', async (_name, upstream, code) => {
    const events = await collect(toChatEvents(fakeStream([fake.delta('일부'), upstream])))
    const last = events.at(-1)!

    expect(last.event).toBe('error')
    expect(last.data).toMatchObject({ code })
    expect(JSON.stringify(last)).not.toContain('원래 오류 내용')
    expect(String(vi.mocked(console.error).mock.calls[0]?.[0])).toContain('원래 오류 내용')
  })

  it('완료 이벤트 없이 스트림이 끝나면 오류로 마무리한다', async () => {
    const events = await collect(toChatEvents(fakeStream([fake.delta('끊김')])))
    expect(events.at(-1)).toMatchObject({ event: 'error', data: { code: 'STREAM_FAILED' } })
  })

  it('끝 이벤트(done/error) 뒤의 이벤트는 읽지 않는다', async () => {
    const read: number[] = []
    await collect(toChatEvents(fakeStream([fake.delta('a'), fake.completed(), fake.delta('뒤')], (i) => read.push(i))))
    expect(read).toEqual([0, 1])
  })
})
