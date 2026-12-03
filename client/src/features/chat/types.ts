import type { ChatErrorCode, ChatRole } from '@shared/chat'

// 서버가 보내는 코드 + 클라이언트에서만 생기는 오류 코드
export type ClientErrorCode =
  | ChatErrorCode
  | 'NETWORK_ERROR' // 요청 자체가 서버에 닿지 못함
  | 'HTTP_ERROR' // 형식을 알 수 없는 HTTP 오류 응답
  | 'BAD_RESPONSE' // SSE가 아니거나 이벤트 형식이 잘못됨
  | 'CONNECTION_LOST' // done/error 없이 스트림이 끊김

export interface ChatClientError {
  code: ClientErrorCode
  message: string
}

export type MessageStatus = 'streaming' | 'complete' | 'stopped' | 'error' | 'timeout'
export type Feedback = 'up' | 'down'

export interface Message {
  id: string
  role: ChatRole
  content: string
  status: MessageStatus
  /** 최대 출력 길이에 걸려 중간에 끊긴 답 (status는 complete) */
  truncated: boolean
  error: ChatClientError | null
  feedback: Feedback | null
}

export type RequestState =
  | { status: 'idle' }
  | { status: 'connecting' | 'streaming'; messageId: string }

export type RequestStatus = RequestState['status']

export interface ChatState {
  messages: Message[]
  request: RequestState
}

// AbortController.abort(reason)에 넣는 값. 같은 취소라도 사유에 따라 화면 처리가 다르다.
export type AbortReason = 'user' | 'timeout' | 'unmount' | 'superseded'
