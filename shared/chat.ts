// client와 server가 함께 쓰는 채팅 API 계약.
// 런타임 코드는 상수 배열만 둔다. 타입만 가져갈 때는 `import type`을 쓴다.

export type ChatRole = 'user' | 'assistant'

export interface ChatMessageInput {
  role: ChatRole
  content: string
}

export interface ChatRequestBody {
  messages: ChatMessageInput[]
}

export const CHAT_LIMITS = {
  maxMessages: 50,
  maxContentLength: 4000,
} as const

// ── 데모 시나리오 (POST /api/chat?scenario=...) ───────────────
export const CHAT_SCENARIOS = ['normal', 'slow', 'error', 'stall'] as const
export type ChatScenario = (typeof CHAT_SCENARIOS)[number]

// ── SSE 이벤트 ───────────────────────────────────────────────
export type ChatErrorCode =
  | 'INVALID_REQUEST'
  | 'NOT_CONFIGURED' // 서버 설정 문제 (키 없음, 인증 실패, 모델 없음 등). 사용자가 해결할 수 없다
  | 'RATE_LIMITED' // 우리 서버 또는 AI 제공사의 요청 횟수 제한
  | 'UPSTREAM_UNAVAILABLE' // AI 제공사 과부하·장애·연결 실패·사용 한도 소진
  | 'STREAM_FAILED'

export interface DeltaEventData {
  text: string
}

export interface DoneEventData {
  // 실제 API를 연결하면 길이 제한으로 잘린 경우('length')를 구분한다.
  finishReason: 'stop' | 'length'
}

export interface ErrorEventData {
  code: ChatErrorCode
  message: string
}

// event 이름으로 data 타입이 결정되는 판별 유니온.
// 클라이언트 파서에서 switch (event.event)로 좁히면 data 타입이 자동으로 맞춰진다.
export type ChatStreamEvent =
  | { event: 'delta'; data: DeltaEventData }
  | { event: 'done'; data: DoneEventData }
  | { event: 'error'; data: ErrorEventData }

export type ChatStreamEventName = ChatStreamEvent['event']

// 스트림을 열기 전에 거절할 때(검증 실패 등)는 SSE가 아니라 일반 JSON으로 응답한다.
export interface ChatErrorResponseBody {
  error: ErrorEventData
}
