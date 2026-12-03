import type { ChatMessageInput, ChatScenario } from '@shared/chat'
import { useCallback, useEffect, useReducer, useRef } from 'react'
import { chatReducer, initialChatState, type ChatAction } from './chatReducer'
import type { AbortReason, ChatState, Feedback, Message } from './types'
import { useSseStream } from './useSseStream'

// 아무 이벤트(글자·생각 중 신호)도 없이 이 시간이 지나면 타임아웃. 서버나 네트워크가 멈춘 경우를 잡는다.
export const RESPONSE_TIMEOUT_MS = 30_000
// 생각 중 신호만 오고 실제 글자가 오지 않는 시간의 전체 상한. 추론형 모델의 긴 생각(데모 thinking 40초)은
// 기다리되, 생각 중 신호만 끝없이 이어지는 경우(제공사 쪽 멈춤 등)는 끊는다. 글자가 올 때마다 다시 잰다.
export const THINKING_LIMIT_MS = 120_000

export interface UseChatOptions {
  scenario?: ChatScenario
  timeoutMs?: number
  thinkingLimitMs?: number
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

export function useChat({
  scenario = 'normal',
  timeoutMs = RESPONSE_TIMEOUT_MS,
  thinkingLimitMs = THINKING_LIMIT_MS,
}: UseChatOptions = {}) {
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

  // idle: 무응답 타이머, thinking: 글자 없이 생각만 이어지는 시간의 전체 상한
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const thinkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearTimers = useCallback(() => {
    for (const ref of [idleTimerRef, thinkingTimerRef]) {
      if (ref.current !== null) clearTimeout(ref.current)
      ref.current = null
    }
  }, [])
  // 언마운트 시 타이머 정리. 진행 중인 요청은 useSseStream이 'unmount' 사유로 취소한다.
  useEffect(() => clearTimers, [clearTimers])

  const abortWith = useCallback(
    (reason: Extract<AbortReason, 'user' | 'timeout'>, messageId: string, timeoutKind: 'idle' | 'thinking' = 'idle') => {
      clearTimers()
      apply(
        reason === 'user'
          ? { type: 'STOP', messageId }
          : {
              type: 'TIMEOUT',
              messageId,
              reason: timeoutKind,
              seconds: Math.round((timeoutKind === 'thinking' ? thinkingLimitMs : timeoutMs) / 1000),
            },
      )
      stream.abort(reason)
    },
    [apply, clearTimers, stream, timeoutMs, thinkingLimitMs],
  )

  const run = useCallback(
    async (messageId: string, history: ChatMessageInput[]) => {
      const restartIdleTimer = () => {
        if (idleTimerRef.current !== null) clearTimeout(idleTimerRef.current)
        idleTimerRef.current = setTimeout(() => abortWith('timeout', messageId, 'idle'), timeoutMs)
      }
      const restartThinkingLimit = () => {
        if (thinkingTimerRef.current !== null) clearTimeout(thinkingTimerRef.current)
        thinkingTimerRef.current = setTimeout(() => abortWith('timeout', messageId, 'thinking'), thinkingLimitMs)
      }
      restartIdleTimer()
      restartThinkingLimit()

      const outcome = await stream.start({
        body: { messages: history },
        scenario,
        onEvent: (event) => {
          switch (event.event) {
            case 'delta':
              // 실제 글자가 왔으므로 두 타이머 모두 다시 잰다.
              restartIdleTimer()
              restartThinkingLimit()
              apply({ type: 'RECEIVE_DELTA', messageId, text: event.data.text })
              break
            case 'thinking':
              // 연결은 살아 있으므로 무응답 타이머만 다시 잰다. 화면·스크린리더에 따로 알리지 않는다.
              restartIdleTimer()
              break
            case 'done':
              apply({ type: 'COMPLETE', messageId, finishReason: event.data.finishReason })
              break
            case 'error':
              apply({ type: 'FAIL', messageId, error: event.data })
              break
          }
        },
      })

      clearTimers()
      if (outcome.type === 'failed') apply({ type: 'FAIL', messageId, error: outcome.error })
      // aborted: 중단·타임아웃은 abortWith가 이미 상태를 바꿨고, unmount는 반영할 화면이 없다.
    },
    [abortWith, apply, clearTimers, scenario, stream, timeoutMs, thinkingLimitMs],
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
