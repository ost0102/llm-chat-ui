import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import OpenAI from 'openai'
import type { ResponseStreamEvent } from 'openai/resources/responses/responses'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, type AppOptions } from './app.js'
import { fake, fakeStream } from './openai/fakeEvents.js'
import type { ChatProvider } from './openai/provider.js'

// 실제 HTTP 서버를 임시 포트로 띄우고, 제공사만 가짜로 바꿔 끼운다. 실제 OpenAI는 호출하지 않는다.
let server: Server | null = null

async function start(options: Partial<AppOptions> & { provider: ChatProvider }) {
  const app = createApp({ demoMode: false, rateLimit: { windowMs: 60_000, max: 100 }, ...options })
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })
  return `http://localhost:${(server.address() as AddressInfo).port}`
}

const body = JSON.stringify({ messages: [{ role: 'user', content: '안녕' }] })
const post = (base: string, init: RequestInit = {}) =>
  fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, ...init })

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(async () => {
  vi.restoreAllMocks()
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()))
  server = null
})

describe('POST /api/chat (실제 API 모드, 가짜 제공사)', () => {
  it('제공사 스트림을 delta / done SSE로 바꿔 보낸다', async () => {
    const base = await start({ provider: async () => fakeStream([fake.delta('안녕'), fake.delta('하세요'), fake.completed()]) })
    const res = await post(base)

    expect(res.headers.get('content-type')).toContain('text/event-stream')
    expect(await res.text()).toBe(
      'event: delta\ndata: {"text":"안녕"}\n\n' +
        'event: delta\ndata: {"text":"하세요"}\n\n' +
        'event: done\ndata: {"finishReason":"stop"}\n\n',
    )
  })

  it('클라이언트가 연결을 끊으면 제공사 요청의 signal도 즉시 abort된다', async () => {
    let providerSignal: AbortSignal | null = null
    // 첫 delta를 보낸 뒤, 실제 SDK처럼 signal이 abort될 때까지 기다리는 스트림
    const provider: ChatProvider = async (_messages, signal) => {
      providerSignal = signal
      return (async function* () {
        yield fake.delta('첫 글자')
        await new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new OpenAI.APIUserAbortError())))
      })() as AsyncIterable<ResponseStreamEvent>
    }
    const base = await start({ provider })
    const client = new AbortController()
    const res = await post(base, { signal: client.signal })
    const reader = res.body!.getReader()
    await reader.read() // 첫 delta 수신
    expect(providerSignal!.aborted).toBe(false)

    client.abort()
    await vi.waitFor(() => expect(providerSignal!.aborted).toBe(true), { timeout: 1000 })
    await vi.waitFor(() => expect(console.log).toHaveBeenCalledWith('[chat] 클라이언트 연결 종료 → OpenAI 요청 취소'))
  })

  it('스트림 시작 전 제공사 오류는 한국어 JSON 오류로, 원래 내용과 키는 응답에 없다', async () => {
    const base = await start({
      provider: async () => {
        // SDK가 401 응답을 받았을 때 만드는 것과 같은 오류
        throw OpenAI.APIError.generate(
          401,
          { error: { message: 'Incorrect API key provided: sk-proj-AB**********YZ', code: 'invalid_api_key' } },
          undefined,
          new Headers(),
        )
      },
    })
    const res = await post(base)
    const text = await res.text()

    expect(res.status).toBe(503)
    expect(JSON.parse(text)).toEqual({
      error: { code: 'NOT_CONFIGURED', message: 'AI 서비스 설정에 문제가 있어 지금은 응답할 수 없습니다. 관리자에게 알려 주세요.' },
    })
    expect(text).not.toMatch(/sk-|Incorrect API key/)
    const logged = vi.mocked(console.error).mock.calls.map((c) => String(c[0])).join('\n')
    expect(logged).toContain('Incorrect API key provided: sk-***')
    expect(logged).not.toContain('AB**')
  })

  it('스트림 도중 오류 이벤트는 SSE error 이벤트로 보낸다', async () => {
    const base = await start({ provider: async () => fakeStream([fake.delta('일부'), fake.failed('server_error')]) })
    const text = await (await post(base)).text()

    expect(text).toContain('event: error\ndata: {"code":"UPSTREAM_UNAVAILABLE"')
    expect(text).not.toContain('원래 오류 내용')
  })
})

describe('요청 횟수 제한', () => {
  it('실제 API 모드에서는 한도를 넘으면 429 RATE_LIMITED', async () => {
    const base = await start({ provider: async () => fakeStream([fake.completed()]), rateLimit: { windowMs: 60_000, max: 2 } })
    await (await post(base)).text()
    await (await post(base)).text()
    const third = await post(base)

    expect(third.status).toBe(429)
    expect(await third.json()).toEqual({
      error: { code: 'RATE_LIMITED', message: '요청이 너무 많습니다. 60초 뒤에 다시 시도해 주세요.' },
    })
    expect(third.headers.get('ratelimit-policy')).toBeTruthy()
  })

  it('데모 모드에서는 적용하지 않는다 (E2E가 많은 요청을 보내도 막히지 않게)', async () => {
    const provider = vi.fn<ChatProvider>()
    const base = await start({ demoMode: true, provider, rateLimit: { windowMs: 60_000, max: 1 } })
    // 검증 오류로 빨리 끝나는 요청을 여러 번 보낸다. 제한이 있으면 두 번째부터 429가 된다.
    const statuses = []
    for (let i = 0; i < 3; i++) {
      const res = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      statuses.push(res.status)
    }
    expect(statuses).toEqual([400, 400, 400])
    expect(provider).not.toHaveBeenCalled() // 데모 모드는 제공사를 호출하지 않는다
  })
})

describe('POST /api/chat (데모 모드): 질문에 맞는 답 고르기', () => {
  // 데모 스트림은 실제 시간으로 흘러가므로 앞부분만 읽고 끊는다.
  async function firstText(base: string, question: string, scenario = 'normal') {
    const client = new AbortController()
    const res = await fetch(`${base}/api/chat?scenario=${scenario}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: question }] }),
      signal: client.signal,
    })
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
    let raw = ''
    while ((raw.match(/event: delta/g) ?? []).length < 6) raw += (await reader.read()).value ?? ''
    client.abort()
    return [...raw.matchAll(/data: \{"text":"([^"]*)"\}/g)].map((m) => m[1]).join('')
  }

  it('예시 질문에는 연결된 답을, 관련 없는 질문에는 안내 답변을 보낸다', async () => {
    const base = await start({ demoMode: true, provider: vi.fn<ChatProvider>() })

    expect(await firstText(base, '키보드 포커스 표시는 어떻게 만들어야 하나요?')).toMatch(/^웹 접근성에서/)
    expect(await firstText(base, 'aria-live의 polite와 assertive는 어떻게 다른가요?')).toMatch(/^`aria-live`의/)
    expect(await firstText(base, '안녕')).toMatch(/^데모 모드에서는/)
  })

  it('시나리오(어떻게 보낼지)와 상관없이 같은 질문에는 같은 답(무엇을 보낼지)을 고른다', async () => {
    const base = await start({ demoMode: true, provider: vi.fn<ChatProvider>() })

    expect(await firstText(base, '키보드 포커스 표시는 어떻게 만들어야 하나요?', 'slow')).toMatch(/^웹 접근성에서/)
    expect(await firstText(base, '키보드 포커스 표시는 어떻게 만들어야 하나요?', 'length')).toMatch(/^웹 접근성에서/)
  })
})
