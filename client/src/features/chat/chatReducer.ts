import type { DoneEventData } from '@shared/chat'
import type { ChatClientError, ChatState, Feedback, Message, MessageStatus } from './types'

export type ChatAction =
  | { type: 'SUBMIT'; userMessageId: string; assistantMessageId: string; content: string }
  | { type: 'REGENERATE' }
  | { type: 'RECEIVE_DELTA'; messageId: string; text: string }
  | { type: 'COMPLETE'; messageId: string; finishReason: DoneEventData['finishReason'] }
  | { type: 'STOP'; messageId: string }
  | { type: 'FAIL'; messageId: string; error: ChatClientError }
  // idle: 아무 이벤트도 없이 seconds초 / thinking: 생각 중 신호만 오고 글자가 seconds초 동안 오지 않음(전체 상한)
  | { type: 'TIMEOUT'; messageId: string; seconds: number; reason: 'idle' | 'thinking' }
  | { type: 'SET_FEEDBACK'; messageId: string; feedback: Feedback }

export const initialChatState: ChatState = { messages: [], request: { status: 'idle' } }

/**
 * 허용되지 않는 전이는 같은 state 객체를 그대로 돌려준다(무시).
 * 그래서 늦게 도착한 이벤트(중단 직후의 delta 등)나 중복 호출이 상태를 망가뜨리지 않는다.
 */
export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'SUBMIT': {
      if (state.request.status !== 'idle' || action.content.trim() === '') return state
      return {
        messages: [
          ...state.messages,
          createMessage(action.userMessageId, 'user', action.content, 'complete'),
          createMessage(action.assistantMessageId, 'assistant', '', 'streaming'),
        ],
        request: { status: 'connecting', messageId: action.assistantMessageId },
      }
    }

    case 'REGENERATE': {
      const last = state.messages.at(-1)
      if (state.request.status !== 'idle' || !last || last.role !== 'assistant') return state
      // id를 그대로 두는 이유: React key가 바뀌지 않아야 메시지 슬롯과 "다시 생성" 버튼이
      // 다시 마운트되지 않고, 버튼에 있던 키보드 포커스도 유지된다.
      return {
        messages: [...state.messages.slice(0, -1), createMessage(last.id, 'assistant', '', 'streaming')],
        request: { status: 'connecting', messageId: last.id },
      }
    }

    case 'RECEIVE_DELTA': {
      if (!isActive(state, action.messageId)) return state
      return {
        messages: updateMessage(state.messages, action.messageId, (m) => ({ ...m, content: m.content + action.text })),
        request: { status: 'streaming', messageId: action.messageId },
      }
    }

    case 'COMPLETE':
      return finish(state, action.messageId, 'complete', null, action.finishReason === 'length')
    case 'STOP':
      return finish(state, action.messageId, 'stopped', null)
    case 'FAIL':
      return finish(state, action.messageId, 'error', action.error)
    case 'TIMEOUT':
      return finish(state, action.messageId, 'timeout', {
        code: 'STREAM_FAILED',
        message:
          action.reason === 'thinking'
            ? `AI가 ${action.seconds}초 동안 답을 쓰지 않아 중단되었습니다.`
            : `응답이 ${action.seconds}초 동안 없어 중단되었습니다.`,
      })

    case 'SET_FEEDBACK': {
      const target = state.messages.find((m) => m.id === action.messageId)
      if (!target || target.role !== 'assistant' || target.status !== 'complete') return state
      return {
        ...state,
        // 같은 버튼을 다시 누르면 선택 해제
        messages: updateMessage(state.messages, action.messageId, (m) => ({
          ...m,
          feedback: m.feedback === action.feedback ? null : action.feedback,
        })),
      }
    }
  }
}

function createMessage(id: string, role: Message['role'], content: string, status: MessageStatus): Message {
  return { id, role, content, status, error: null, feedback: null, truncated: false }
}

function isActive(state: ChatState, messageId: string): boolean {
  return state.request.status !== 'idle' && state.request.messageId === messageId
}

function finish(
  state: ChatState,
  messageId: string,
  status: MessageStatus,
  error: ChatClientError | null,
  truncated = false,
): ChatState {
  if (!isActive(state, messageId)) return state
  return {
    messages: updateMessage(state.messages, messageId, (m) => ({ ...m, status, error, truncated })),
    request: { status: 'idle' },
  }
}

function updateMessage(messages: Message[], id: string, update: (message: Message) => Message): Message[] {
  return messages.map((message) => (message.id === id ? update(message) : message))
}
