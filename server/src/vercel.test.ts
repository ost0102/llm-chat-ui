import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'

// 배포 진입점은 환경 변수와 상관없이 데모 모드여야 한다.
let server: Server | null = null

afterEach(async () => {
  vi.unstubAllEnvs()
  vi.resetModules()
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()))
  server = null
})

async function startVercelEntry() {
  const { default: app } = await import('./vercel.js')
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })
  return `http://localhost:${(server.address() as AddressInfo).port}`
}

describe('Vercel 배포 진입점 (vercel.ts)', () => {
  it.each([
    ['DEMO_MODE 없음', undefined],
    ['DEMO_MODE=false', 'false'],
  ])('%s이어도 데모 모드로 동작한다', async (_label, value) => {
    vi.stubEnv('DEMO_MODE', value)
    vi.stubEnv('OPENAI_API_KEY', '')
    const base = await startVercelEntry()

    expect(await (await fetch(`${base}/api/health`)).json()).toEqual({ status: 'ok', demoMode: true })

    // 실제 API 대신 데모 응답이 스트리밍된다
    const res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: '키보드 포커스 표시는 어떻게 만들어야 하나요?' }] }),
    })
    const text = await res.text()
    expect(res.headers.get('content-type')).toContain('text/event-stream')
    expect(text).toContain('event: delta')
    expect(text).toContain('event: done\ndata: {"finishReason":"stop"}')
  })
})
