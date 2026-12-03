import type { ChatScenario, ChatStreamEvent } from '../../../shared/chat.js'
import { MOCK_RESPONSES } from './mockResponses.js'

/**
 * signal이 abort되면 바로 예외로 끝나는 대기. node:timers/promises의 setTimeout과 같은 동작이지만,
 * 전역 setTimeout을 써서 테스트의 가짜 타이머로 40초 같은 긴 대기도 즉시 진행할 수 있다.
 */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

const DELAY_MS: Record<ChatScenario, number> = {
  normal: 30,
  slow: 300,
  error: 30,
  stall: 30,
  thinking: 30,
  length: 30,
}

// stall: 클라이언트 무응답 타임아웃(30초)보다 길게 멈춰서 타임아웃 처리를 확인한다.
export const STALL_MS = 35_000
const STALL_AFTER_CHUNKS = 8
const ERROR_AT_RATIO = 0.4
// thinking: 추론형 모델처럼 첫 글자 전에 오래 생각한다. 30초를 넘겨도 "생각 중" 이벤트 덕분에 타임아웃되지 않아야 한다.
export const THINKING_DELAY_MS = 40_000
// length: 최대 출력 길이에 걸린 것처럼 이 지점에서 done(length)로 끝낸다.
const LENGTH_AT_RATIO = 0.6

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

/**
 * 데모 응답을 이벤트 스트림으로 만든다. 실제 API 모드의 toChatEvents와 같은 형태라
 * 전송·"생각 중" 신호·중단 처리를 라우트에서 똑같이 할 수 있다.
 * signal이 abort되면 대기 중인 sleep이 곧바로 예외를 던져 스트림이 끝난다.
 */
export async function* demoEvents(
  scenario: ChatScenario,
  signal: AbortSignal,
  text: string = pickMockResponse(),
): AsyncGenerator<ChatStreamEvent> {
  const chunks = splitIntoChunks(text)
  const errorAt = Math.floor(chunks.length * ERROR_AT_RATIO)
  const lengthAt = Math.floor(chunks.length * LENGTH_AT_RATIO)

  if (scenario === 'thinking') await sleep(THINKING_DELAY_MS, signal)

  for (const [sent, chunk] of chunks.entries()) {
    if (scenario === 'error' && sent === errorAt) {
      yield { event: 'error', data: { code: 'STREAM_FAILED', message: '응답을 생성하는 중 문제가 발생했습니다. (데모 오류)' } }
      return
    }
    if (scenario === 'length' && sent === lengthAt) {
      yield { event: 'done', data: { finishReason: 'length' } }
      return
    }
    if (scenario === 'stall' && sent === STALL_AFTER_CHUNKS) {
      await sleep(STALL_MS, signal)
    }

    await sleep(DELAY_MS[scenario], signal)
    yield { event: 'delta', data: { text: chunk } }
  }
  yield { event: 'done', data: { finishReason: 'stop' } }
}
