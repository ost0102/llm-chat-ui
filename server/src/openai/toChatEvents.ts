import type { ResponseStreamEvent } from 'openai/resources/responses/responses'
import type { ChatStreamEvent } from '../../../shared/chat.js'
import { CONTENT_FILTER_ERROR, logUpstreamError, streamErrorToEventData } from './mapError.js'

/**
 * OpenAI Responses API 스트림 이벤트를 우리 SSE 이벤트(delta / done / error)로 바꾼다.
 * 이벤트 이름은 SDK 타입 정의(ResponseStreamEvent)와 스트리밍 가이드 기준.
 * 클라이언트는 이 세 가지만 알면 되므로 제공사를 바꿔도 클라이언트 코드는 그대로다.
 *
 * done 또는 error 중 하나를 반드시 마지막에 한 번 보낸다. 그 뒤의 이벤트는 읽지 않는다.
 */
export async function* toChatEvents(events: AsyncIterable<ResponseStreamEvent>): AsyncGenerator<ChatStreamEvent> {
  for await (const event of events) {
    switch (event.type) {
      case 'response.output_text.delta':
      // 모델이 답을 거절할 때는 거절 문장이 refusal로 온다. 사용자에게는 일반 텍스트처럼 보여 준다.
      case 'response.refusal.delta':
        if (event.delta) yield { event: 'delta', data: { text: event.delta } }
        break

      case 'response.completed':
        yield { event: 'done', data: { finishReason: 'stop' } }
        return

      case 'response.incomplete': {
        const reason = event.response.incomplete_details?.reason
        if (reason === 'content_filter') {
          yield { event: 'error', data: CONTENT_FILTER_ERROR }
        } else {
          // max_output_tokens: 최대 출력 토큰에 도달해 잘렸다.
          yield { event: 'done', data: { finishReason: reason === 'max_output_tokens' ? 'length' : 'stop' } }
        }
        return
      }

      case 'response.failed':
        logUpstreamError('response.failed', event.response.error)
        yield { event: 'error', data: streamErrorToEventData(event.response.error?.code) }
        return

      case 'error':
        logUpstreamError('stream error event', { code: event.code, message: event.message })
        yield { event: 'error', data: streamErrorToEventData(event.code) }
        return

      default:
        // response.created, 추론 요약 등 화면에 보여 줄 필요가 없는 이벤트
        break
    }
  }
  // 완료 이벤트 없이 스트림이 끝났다 (제공사 쪽 연결 끊김 등)
  logUpstreamError('stream ended without completion', 'no terminal event')
  yield { event: 'error', data: streamErrorToEventData(null) }
}
