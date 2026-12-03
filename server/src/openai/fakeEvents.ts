// 테스트 전용: OpenAI Responses API 스트림 이벤트를 흉내 낸다.
// 필요한 필드만 채우고 나머지는 타입 단언으로 넘긴다. (이벤트 이름과 필드 위치는 SDK 타입과 같다)
import type { ResponseStreamEvent } from 'openai/resources/responses/responses'

type Fake = ResponseStreamEvent

export const fake = {
  created: () => ({ type: 'response.created', sequence_number: 0, response: {} }) as unknown as Fake,
  delta: (delta: string) => ({ type: 'response.output_text.delta', delta, sequence_number: 1 }) as unknown as Fake,
  refusal: (delta: string) => ({ type: 'response.refusal.delta', delta, sequence_number: 1 }) as unknown as Fake,
  reasoning: () => ({ type: 'response.reasoning_summary_text.delta', delta: '생각 중', sequence_number: 1 }) as unknown as Fake,
  completed: () => ({ type: 'response.completed', sequence_number: 9, response: {} }) as unknown as Fake,
  incomplete: (reason: string) =>
    ({ type: 'response.incomplete', sequence_number: 9, response: { incomplete_details: { reason } } }) as unknown as Fake,
  failed: (code: string) =>
    ({ type: 'response.failed', sequence_number: 9, response: { error: { code, message: '원래 오류 내용' } } }) as unknown as Fake,
  error: (code: string | null, message = '원래 오류 내용') =>
    ({ type: 'error', code, message, param: null, sequence_number: 9 }) as unknown as Fake,
}

export async function* fakeStream(events: Fake[], onRead?: (index: number) => void): AsyncGenerator<Fake> {
  for (const [index, event] of events.entries()) {
    onRead?.(index)
    yield event
  }
}
