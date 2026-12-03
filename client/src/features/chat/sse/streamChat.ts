import {
  isTerminalEvent,
  type ChatErrorResponseBody,
  type ChatRequestBody,
  type ChatScenario,
  type ChatStreamEvent,
} from '@shared/chat'
import type { ChatClientError, ClientErrorCode } from '../types'
import { createSseDecoder, SseProtocolError } from './parseSse'

// 생성자 매개변수 속성(constructor(readonly code))은 erasableSyntaxOnly 설정에서 금지라 필드를 따로 선언한다.
export class ChatRequestError extends Error implements ChatClientError {
  readonly code: ClientErrorCode
  readonly status: number | undefined

  constructor(code: ClientErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'ChatRequestError'
    this.code = code
    this.status = status
  }
}

export interface StreamChatOptions {
  body: ChatRequestBody
  scenario?: ChatScenario
  signal: AbortSignal
  onEvent: (event: ChatStreamEvent) => void
  endpoint?: string
}

/**
 * POST로 SSE를 받는다. EventSource는 GET만 되고 AbortController를 못 쓰므로 fetch를 쓴다.
 * done/error 이벤트를 받으면 정상 종료. 취소되면 signal.reason을 그대로 던지고,
 * 그 밖의 실패는 ChatRequestError로 바꿔 던진다.
 */
export async function streamChat({
  body,
  scenario = 'normal',
  signal,
  onEvent,
  endpoint = '/api/chat',
}: StreamChatOptions): Promise<void> {
  const url = scenario === 'normal' ? endpoint : `${endpoint}?scenario=${scenario}`

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new ChatRequestError('NETWORK_ERROR', '서버에 연결하지 못했습니다. 네트워크 상태를 확인해 주세요.')
  }

  // 스트림을 열기 전의 거절(400, 503 등)은 JSON 본문으로 온다.
  if (!response.ok) throw await toHttpError(response)

  if (!response.headers.get('Content-Type')?.includes('text/event-stream') || !response.body) {
    throw new ChatRequestError('BAD_RESPONSE', '서버 응답 형식이 올바르지 않습니다.')
  }

  const reader = response.body.getReader()
  const decoder = createSseDecoder()
  try {
    while (true) {
      let chunk: ReadableStreamReadResult<Uint8Array>
      try {
        chunk = await reader.read()
      } catch (error) {
        if (signal.aborted) throw error
        throw new ChatRequestError('CONNECTION_LOST', '응답을 받는 중 연결이 끊겼습니다.')
      }

      let events: ChatStreamEvent[]
      try {
        events = chunk.done ? decoder.end() : decoder.push(chunk.value)
      } catch (error) {
        if (error instanceof SseProtocolError) throw new ChatRequestError('BAD_RESPONSE', '서버 응답 형식이 올바르지 않습니다.')
        throw error
      }

      for (const event of events) {
        onEvent(event)
        // done, error만 마지막 이벤트다. delta·thinking 뒤에는 이벤트가 더 온다.
        if (isTerminalEvent(event)) return
      }

      if (chunk.done) {
        throw new ChatRequestError('CONNECTION_LOST', '응답이 끝나기 전에 연결이 끊겼습니다.')
      }
    }
  } finally {
    // 마지막 이벤트 뒤에 남은 연결을 닫는다. 이미 끝났거나 오류가 난 스트림이면 무시된다.
    reader.cancel().catch(() => {})
  }
}

async function toHttpError(response: Response): Promise<ChatRequestError> {
  try {
    const body = (await response.json()) as Partial<ChatErrorResponseBody>
    if (typeof body.error?.code === 'string' && typeof body.error.message === 'string') {
      return new ChatRequestError(body.error.code, body.error.message, response.status)
    }
  } catch {
    // JSON이 아닌 오류 페이지(프록시 502 등)는 아래 기본 메시지로 처리한다.
  }
  return new ChatRequestError('HTTP_ERROR', `서버 오류가 발생했습니다. (${response.status})`, response.status)
}
