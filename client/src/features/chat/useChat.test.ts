// @vitest-environment jsdom
import type { ChatStreamEvent } from '@shared/chat'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RESPONSE_TIMEOUT_MS, useChat } from './useChat'

/**
 * 테스트가 원하는 시점에 이벤트를 흘려보낼 수 있는 가짜 fetch.
 * 실제 fetch처럼 signal이 abort되면 본문 스트림을 abort 사유로 끝낸다.
 */
function createStreamingFetch() {
  const encoder = new TextEncoder()
  const requests: { signal: AbortSignal; body: unknown }[] = []
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null

  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const signal = init.signal!
    requests.push({ signal, body: JSON.parse(init.body as string) })
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c
      },
    })
    signal.addEventListener('abort', () => controller?.error(signal.reason))
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
  })

  return {
    fetchMock,
    requests,
    emit(event: ChatStreamEvent) {
      controller!.enqueue(encoder.encode(`event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`))
    },
  }
}

// 가짜 타이머를 진행시키면서 대기 중인 Promise(fetch, reader.read)도 함께 처리한다.
async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

const delta = (text: string): ChatStreamEvent => ({ event: 'delta', data: { text } })

let server: ReturnType<typeof createStreamingFetch>

beforeEach(() => {
  vi.useFakeTimers()
  server = createStreamingFetch()
  vi.stubGlobal('fetch', server.fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
})

async function startChat() {
  const hook = renderHook(() => useChat())
  act(() => {
    hook.result.current.send('안녕')
  })
  await advance(0) // fetch 응답까지 처리
  return hook
}

describe('useChat: 정상 흐름', () => {
  it('delta를 이어 붙이고 done에서 complete가 된다', async () => {
    const { result } = await startChat()
    expect(result.current.status).toBe('connecting')

    server.emit(delta('반가'))
    await advance(0)
    expect(result.current.status).toBe('streaming')

    server.emit(delta('워요'))
    server.emit({ event: 'done', data: { finishReason: 'stop' } })
    await advance(0)

    expect(result.current.status).toBe('idle')
    expect(result.current.messages[1]).toMatchObject({ content: '반가워요', status: 'complete' })
  })

  it('응답 중에는 send가 false를 돌려주고 요청을 보내지 않는다', async () => {
    const { result } = await startChat()

    let accepted = true
    act(() => {
      accepted = result.current.send('두 번째')
    })

    expect(accepted).toBe(false)
    expect(server.fetchMock).toHaveBeenCalledTimes(1)
  })

  it('같은 틱에 send를 두 번 호출해도 요청은 한 번만 나간다', async () => {
    const { result } = renderHook(() => useChat())
    act(() => {
      result.current.send('하나')
      result.current.send('둘')
    })
    await advance(0)

    expect(server.fetchMock).toHaveBeenCalledTimes(1)
    expect(result.current.messages.filter((m) => m.role === 'user')).toHaveLength(1)
  })
})

describe('useChat: 30초 무응답 타임아웃', () => {
  it('아무 데이터도 없이 30초가 지나면 timeout', async () => {
    const { result } = await startChat()

    await advance(RESPONSE_TIMEOUT_MS - 1)
    expect(result.current.status).toBe('connecting')

    await advance(1)
    expect(result.current.status).toBe('idle')
    expect(result.current.messages[1]?.status).toBe('timeout')
    expect(server.requests[0]?.signal.reason).toBe('timeout')
  })

  it('delta가 올 때마다 30초가 다시 시작된다', async () => {
    const { result } = await startChat()

    await advance(20_000)
    server.emit(delta('첫'))
    await advance(0)

    // 요청 시작부터는 40초가 지났지만, 마지막 delta 이후로는 20초
    await advance(20_000)
    expect(result.current.status).toBe('streaming')

    await advance(10_000)
    expect(result.current.messages[1]).toMatchObject({ status: 'timeout', content: '첫' })
  })
})

describe('useChat: 중단과 타임아웃 구분', () => {
  it('사용자 중단은 stopped, abort 사유는 user이며 이후 타이머가 timeout으로 덮어쓰지 않는다', async () => {
    const { result } = await startChat()
    server.emit(delta('일부'))
    await advance(0)

    act(() => {
      result.current.stop()
    })
    await advance(0)

    expect(result.current.messages[1]).toMatchObject({ status: 'stopped', content: '일부' })
    expect(server.requests[0]?.signal.reason).toBe('user')

    await advance(RESPONSE_TIMEOUT_MS * 2)
    expect(result.current.messages[1]?.status).toBe('stopped')
  })

  it('타임아웃은 timeout, abort 사유는 timeout', async () => {
    const { result } = await startChat()

    await advance(RESPONSE_TIMEOUT_MS)

    expect(result.current.messages[1]?.status).toBe('timeout')
    expect(server.requests[0]?.signal.reason).toBe('timeout')
  })

  it('중단된 응답의 내용은 다음 요청의 대화 기록에 포함된다', async () => {
    const { result } = await startChat()
    server.emit(delta('일부'))
    await advance(0)
    act(() => {
      result.current.stop()
    })
    await advance(0)

    act(() => {
      result.current.send('계속해 줘')
    })
    await advance(0)

    expect(server.requests[1]?.body).toEqual({
      messages: [
        { role: 'user', content: '안녕' },
        { role: 'assistant', content: '일부' },
        { role: 'user', content: '계속해 줘' },
      ],
    })
  })
})

describe('useChat: 언마운트 정리', () => {
  it('진행 중인 요청을 unmount 사유로 취소하고 타이머를 남기지 않는다', async () => {
    const { unmount } = await startChat()
    expect(vi.getTimerCount()).toBe(1)

    unmount()
    await advance(0)

    expect(server.requests[0]?.signal.aborted).toBe(true)
    expect(server.requests[0]?.signal.reason).toBe('unmount')
    expect(vi.getTimerCount()).toBe(0)
  })
})
