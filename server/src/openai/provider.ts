import OpenAI from 'openai'
import type { ResponseStreamEvent } from 'openai/resources/responses/responses'
import type { ChatMessageInput } from '../../../shared/chat.js'
import { config } from '../config.js'
import { SYSTEM_PROMPT } from './systemPrompt.js'

/** 제공사 스트림을 여는 함수. 라우트는 이 형태만 알고, 테스트에서는 가짜로 바꿔 끼운다. */
export type ChatProvider = (messages: ChatMessageInput[], signal: AbortSignal) => Promise<AsyncIterable<ResponseStreamEvent>>

/** 테스트에서 가짜를 넣을 수 있도록 SDK 클라이언트 중 쓰는 부분만 정의한다. */
export interface ResponsesClient {
  responses: Pick<OpenAI['responses'], 'create'>
}

let client: OpenAI | null = null
// 데모 모드나 테스트에서는 만들지 않도록, 실제로 처음 호출될 때 만든다.
function getClient(): OpenAI {
  client ??= new OpenAI({
    apiKey: config.openai.apiKey,
    timeout: config.openai.timeoutMs,
    // 429·5xx·연결 오류 자동 재시도(SDK 기본 2회)를 1회로 줄여, 사용자가 너무 오래 기다리지 않게 한다.
    maxRetries: 1,
  })
  return client
}

/**
 * OpenAI Responses API 스트리밍 요청을 연다. (SDK README "Streaming responses", "Request cancellation" 기준)
 * - signal: 사용자가 중단하거나 연결이 끊기면 SDK가 HTTP 요청을 끊어 생성(과금)이 멈춘다.
 * - 인증 실패·요청 한도 같은 HTTP 오류는 스트림이 열리기 전에 여기서 예외로 나온다.
 */
export function createOpenAIStream(
  messages: ChatMessageInput[],
  signal: AbortSignal,
  sdk: ResponsesClient = getClient(),
): Promise<AsyncIterable<ResponseStreamEvent>> {
  return sdk.responses.create(
    {
      model: config.openai.model,
      instructions: SYSTEM_PROMPT,
      // 대화 기록은 EasyInputMessage({ role, content }) 배열로 보낸다.
      input: messages.map(({ role, content }) => ({ role, content })),
      max_output_tokens: config.openai.maxOutputTokens,
      stream: true,
      // 대화 내용을 OpenAI 쪽에 저장하지 않는다. (이 앱은 이전 응답 id로 이어 붙이지 않고 매번 기록 전체를 보낸다)
      store: false,
    },
    { signal },
  )
}
