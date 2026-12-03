import type { Response } from 'express'
import { setTimeout as sleep } from 'node:timers/promises'
import type { ChatScenario } from '../../../shared/chat.js'
import { sendEvent } from '../sse.js'
import { MOCK_RESPONSES } from './mockResponses.js'

const DELAY_MS: Record<ChatScenario, number> = {
  normal: 30,
  slow: 300,
  error: 30,
  stall: 30,
}

// 클라이언트 무응답 타임아웃(30초)보다 길게 멈춰서 타임아웃 처리를 확인한다.
const STALL_MS = 35_000
const STALL_AFTER_CHUNKS = 8
const ERROR_AT_RATIO = 0.4

// 실제 LLM처럼 몇 글자씩 묶어서 보낸다. 고정 패턴이라 테스트 결과가 매번 같다.
const CHUNK_SIZES = [3, 1, 4, 2, 5]

function splitIntoChunks(text: string): string[] {
  // Array.from은 코드 포인트 단위로 나눠서 이모지 같은 서로게이트 쌍이 반으로 잘리지 않는다.
  const chars = Array.from(text)
  const chunks: string[] = []
  for (let i = 0, n = 0; i < chars.length; n++) {
    const size = CHUNK_SIZES[n % CHUNK_SIZES.length]!
    chunks.push(chars.slice(i, i + size).join(''))
    i += size
  }
  return chunks
}

// 요청마다 다음 응답을 고른다. "다시 생성"을 누르면 다른 응답이 나와서 데모에서 차이가 보인다.
let nextResponseIndex = 0
function pickMockResponse(): string {
  const response = MOCK_RESPONSES[nextResponseIndex % MOCK_RESPONSES.length]!
  nextResponseIndex++
  return response
}

export async function streamDemoResponse(
  res: Response,
  scenario: ChatScenario,
  signal: AbortSignal,
): Promise<void> {
  const chunks = splitIntoChunks(pickMockResponse())
  const errorAt = Math.floor(chunks.length * ERROR_AT_RATIO)
  let sent = 0

  try {
    for (const chunk of chunks) {
      if (scenario === 'error' && sent === errorAt) {
        await sendEvent(
          res,
          { event: 'error', data: { code: 'STREAM_FAILED', message: '응답을 생성하는 중 문제가 발생했습니다. (데모 오류)' } },
          signal,
        )
        return
      }
      if (scenario === 'stall' && sent === STALL_AFTER_CHUNKS) {
        await sleep(STALL_MS, undefined, { signal })
      }

      await sleep(DELAY_MS[scenario], undefined, { signal })
      await sendEvent(res, { event: 'delta', data: { text: chunk } }, signal)
      sent++
    }
    await sendEvent(res, { event: 'done', data: { finishReason: 'stop' } }, signal)
  } catch (error) {
    if (!signal.aborted) throw error
    console.log(`[chat] 클라이언트 연결 종료 → 전송 중단 (${sent}/${chunks.length} 청크 전송됨)`)
  }
}
