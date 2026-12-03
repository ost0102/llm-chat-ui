import type { ChatMessageInput, ChatScenario } from '@shared/chat'
import { useCallback, useEffect, useReducer, useRef } from 'react'
import { chatReducer, initialChatState, type ChatAction } from './chatReducer'
import type { AbortReason, ChatState, Feedback, Message } from './types'
import { useSseStream } from './useSseStream'

export const RESPONSE_TIMEOUT_MS = 30_000

export interface UseChatOptions {
  scenario?: ChatScenario
  timeoutMs?: number
}

let idCounter = 0
// crypto.randomUUID는 보안 컨텍스트(https, localhost)에서만 있어서, LAN IP로 열면 없다.
function createId(): string {
  idCounter += 1
  return `msg-${Date.now().toString(36)}-${idCounter.toString(36)}`
}

// 대화 기록으로 보낼 메시지. 오류·타임아웃 응답과 빈 응답은 문맥에서 뺀다.
function toHistory(messages: Message[]): ChatMessageInput[] {
  return messages
    .filter((m) => m.role === 'user' || ((m.status === 'complete' || m.status === 'stopped') && m.content !== ''))
    .map(({ role, content }) => ({ role, content }))
}

export function useChat({ scenario = 'normal', timeoutMs = RESPONSE_TIMEOUT_MS }: UseChatOptions = {}) {
  const [state, dispatch] = useReducer(chatReducer, initialChatState)
  const stream = useSseStream()

  // 렌더링용 state와 별개로 "지금 이 순간"의 상태를 들고 있는 ref.
  // dispatch 결과는 다음 렌더에야 state에 반영되므로, 같은 틱에 send가 두 번 불리면
  // state만 봐서는 둘 다 idle로 보여 요청이 두 번 나간다. 리듀서를 직접 적용해 즉시 갱신한다.
  const stateRef = useRef<ChatState>(initialChatState)
  const apply = useCallback((action: ChatAction): boolean => {
    const next = chatReducer(stateRef.current, action)
    if (next === stateRef.current) return false
    stateRef.current = next
    dispatch(action)
    return true
  }, [])

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = null
  }, [])
  // 언마운트 시 타이머 정리. 진행 중인 요청은 useSseStream이 'unmount' 사유로 취소한다.
  useEffect(() => clearTimer, [clearTimer])

  const abortWith = useCallback(
    (reason: Extract<AbortReason, 'user' | 'timeout'>, messageId: string) => {
      clearTimer()
      apply(
        reason === 'user'
          ? { type: 'STOP', messageId }
          : { type: 'TIMEOUT', messageId, seconds: Math.round(timeoutMs / 1000) },
      )
      stream.abort(reason)
    },
    [apply, clearTimer, stream, timeoutMs],
  )

  const run = useCallback(
    async (messageId: string, history: ChatMessageInput[]) => {
      // 마지막 데이터 이후 timeoutMs 동안 아무것도 오지 않으면 타임아웃. delta마다 다시 시작한다.
      const restartTimer = () => {
        clearTimer()
        timerRef.current = setTimeout(() => abortWith('timeout', messageId), timeoutMs)
      }
      restartTimer()

      const outcome = await stream.start({
        body: { messages: history },
        scenario,
        onEvent: (event) => {
          switch (event.event) {
            case 'delta':
              restartTimer()
              apply({ type: 'RECEIVE_DELTA', messageId, text: event.data.text })
              break
            case 'done':
              apply({ type: 'COMPLETE', messageId })
              break
            case 'error':
              apply({ type: 'FAIL', messageId, error: event.data })
              break
          }
        },
      })

      clearTimer()
      if (outcome.type === 'failed') apply({ type: 'FAIL', messageId, error: outcome.error })
      // aborted: 중단·타임아웃은 abortWith가 이미 상태를 바꿨고, unmount는 반영할 화면이 없다.
    },
    [abortWith, apply, clearTimer, scenario, stream, timeoutMs],
  )

  /** 전송을 시작했으면 true. 응답 중이거나 빈 입력이면 false (버튼이 aria-disabled여도 여기서 한 번 더 막힌다). */
  const send = useCallback(
    (content: string): boolean => {
      const before = stateRef.current
      const assistantMessageId = createId()
      const submitted = apply({ type: 'SUBMIT', userMessageId: createId(), assistantMessageId, content: content.trim() })
      if (!submitted) return false

      void run(assistantMessageId, [...toHistory(before.messages), { role: 'user', content: content.trim() }])
      return true
    },
    [apply, run],
  )

  const regenerate = useCallback((): boolean => {
    const before = stateRef.current
    const last = before.messages.at(-1)
    if (!last || !apply({ type: 'REGENERATE' })) return false

    // 다시 생성은 마지막 응답에만 있으므로, 그 응답을 뺀 기록을 보내면 직전 질문으로 다시 요청된다.
    void run(last.id, toHistory(before.messages.slice(0, -1)))
    return true
  }, [apply, run])

  const stop = useCallback((): boolean => {
    const { request } = stateRef.current
    if (request.status === 'idle') return false
    abortWith('user', request.messageId)
    return true
  }, [abortWith])

  const setFeedback = useCallback(
    (messageId: string, feedback: Feedback): boolean => apply({ type: 'SET_FEEDBACK', messageId, feedback }),
    [apply],
  )

  return {
    messages: state.messages,
    status: state.request.status,
    isBusy: state.request.status !== 'idle',
    send,
    stop,
    regenerate,
    setFeedback,
  }
}
