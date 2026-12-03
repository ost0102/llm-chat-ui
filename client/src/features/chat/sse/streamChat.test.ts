import type { ChatErrorResponseBody, ChatStreamEvent } from '@shared/chat'
import { describe, expect, it, vi } from 'vitest'
import { ChatRequestError, streamChat } from './streamChat'

function jsonResponse(status: number, body: ChatErrorResponseBody) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function sseResponse(text: string) {
  return new Response(text, { status: 200, headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } })
}

async function run(response: Response) {
  vi.stubGlobal('fetch', vi.fn(async () => response))
  const events: ChatStreamEvent[] = []
  const promise = streamChat({
    body: { messages: [{ role: 'user', content: '안녕' }] },
    signal: new AbortController().signal,
    onEvent: (event) => events.push(event),
  })
  return { promise, events }
}

describe('streamChat: 스트림을 열기 전의 JSON 오류', () => {
  it('400 응답의 code와 message를 그대로 전달하고 이벤트는 보내지 않는다', async () => {
    const { promise, events } = await run(
      jsonResponse(400, { error: { code: 'INVALID_REQUEST', message: '마지막 메시지는 사용자 메시지여야 합니다.' } }),
    )

    await expect(promise).rejects.toMatchObject({
      name: 'ChatRequestError',
      code: 'INVALID_REQUEST',
      message: '마지막 메시지는 사용자 메시지여야 합니다.',
      status: 400,
    })
    expect(events).toEqual([])
  })

  it('503 응답도 같은 방식으로 처리한다', async () => {
    const { promise } = await run(
      jsonResponse(503, { error: { code: 'NOT_CONFIGURED', message: '실제 AI API는 아직 연결되지 않았습니다.' } }),
    )

    await expect(promise).rejects.toMatchObject({ code: 'NOT_CONFIGURED', status: 503 })
  })

  it('JSON이 아닌 오류 페이지는 HTTP_ERROR로 바꾼다', async () => {
    const { promise } = await run(new Response('<h1>Bad Gateway</h1>', { status: 502 }))

    await expect(promise).rejects.toBeInstanceOf(ChatRequestError)
    await expect(promise).rejects.toMatchObject({ code: 'HTTP_ERROR', status: 502 })
  })
})

describe('streamChat: 스트림', () => {
  it('done까지 이벤트를 순서대로 전달하고 정상 종료한다', async () => {
    const { promise, events } = await run(
      sseResponse('event: delta\ndata: {"text":"안녕"}\n\nevent: done\ndata: {"finishReason":"stop"}\n\n'),
    )

    await expect(promise).resolves.toBeUndefined()
    expect(events.map((e) => e.event)).toEqual(['delta', 'done'])
  })

  it('done이나 error 없이 스트림이 끝나면 CONNECTION_LOST', async () => {
    const { promise } = await run(sseResponse('event: delta\ndata: {"text":"안"}\n\n'))

    await expect(promise).rejects.toMatchObject({ code: 'CONNECTION_LOST' })
  })
})

describe('streamChat: 생각 중 이벤트', () => {
  it('thinking 뒤에도 스트림을 계속 읽는다 (마지막 이벤트는 done·error뿐)', async () => {
    const { promise, events } = await run(
      sseResponse(
        'event: thinking\ndata: {"elapsedMs":5000}\n\n' +
          'event: delta\ndata: {"text":"답"}\n\n' +
          'event: done\ndata: {"finishReason":"length"}\n\n',
      ),
    )

    await expect(promise).resolves.toBeUndefined()
    expect(events.map((e) => e.event)).toEqual(['thinking', 'delta', 'done'])
  })
})
