// client와 server가 함께 쓰는 채팅 API 계약.
// 런타임 코드는 상수와 작은 순수 함수만 둔다. 타입만 가져갈 때는 `import type`을 쓴다.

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
export const CHAT_SCENARIOS = ['normal', 'slow', 'error', 'stall', 'thinking', 'length'] as const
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
  // 'length': 최대 출력 길이에 걸려 답이 중간에 끊겼다.
  finishReason: 'stop' | 'length'
}

/**
 * 생각 중 신호. 추론형 모델은 답을 쓰기 전 오래 생각하는 동안 delta를 보내지 않는다.
 * 서버는 delta 없이 일정 시간이 지나면 이 이벤트를 주기적으로 보내, 클라이언트의 무응답 타이머가
 * 정상적인 응답을 끊지 않게 한다. 화면에 보여 줄 텍스트는 없다.
 */
export interface ThinkingEventData {
  /** 마지막 delta(없으면 응답 시작) 이후 지난 시간(ms) */
  elapsedMs: number
}

export interface ErrorEventData {
  code: ChatErrorCode
  message: string
}

// event 이름으로 data 타입이 결정되는 판별 유니온.
// 클라이언트 파서에서 switch (event.event)로 좁히면 data 타입이 자동으로 맞춰진다.
export type ChatStreamEvent =
  | { event: 'delta'; data: DeltaEventData }
  | { event: 'thinking'; data: ThinkingEventData }
  | { event: 'done'; data: DoneEventData }
  | { event: 'error'; data: ErrorEventData }

export type ChatStreamEventName = ChatStreamEvent['event']

/** 스트림의 마지막 이벤트(이후로는 아무것도 오지 않는다) */
export function isTerminalEvent(event: ChatStreamEvent): boolean {
  return event.event === 'done' || event.event === 'error'
}

// 스트림을 열기 전에 거절할 때(검증 실패 등)는 SSE가 아니라 일반 JSON으로 응답한다.
export interface ChatErrorResponseBody {
  error: ErrorEventData
}
