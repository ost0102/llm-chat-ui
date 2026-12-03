import { useCallback, useEffect, useRef } from 'react'
import { ChatRequestError, streamChat, type StreamChatOptions } from './sse/streamChat'
import type { AbortReason, ChatClientError } from './types'

export type StreamOutcome =
  | { type: 'finished' }
  | { type: 'aborted'; reason: AbortReason }
  | { type: 'failed'; error: ChatClientError }

/**
 * 요청 하나의 수명을 관리한다. AbortController는 여기 하나뿐이고,
 * 중단·타임아웃·언마운트는 모두 abort(reason)으로 들어와 signal.reason으로 구분된다.
 */
export function useSseStream() {
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => controllerRef.current?.abort('unmount' satisfies AbortReason)
  }, [])

  const abort = useCallback((reason: AbortReason) => {
    controllerRef.current?.abort(reason)
  }, [])

  const start = useCallback(async (options: Omit<StreamChatOptions, 'signal'>): Promise<StreamOutcome> => {
    controllerRef.current?.abort('superseded' satisfies AbortReason)
    const controller = new AbortController()
    controllerRef.current = controller

    try {
      await streamChat({ ...options, signal: controller.signal })
      return { type: 'finished' }
    } catch (error) {
      // 어떤 오류로 끝났든 취소된 요청이면 취소 사유가 우선이다.
      if (controller.signal.aborted) {
        return { type: 'aborted', reason: controller.signal.reason as AbortReason }
      }
      if (error instanceof ChatRequestError) {
        return { type: 'failed', error: { code: error.code, message: error.message } }
      }
      return { type: 'failed', error: { code: 'BAD_RESPONSE', message: '응답을 처리하는 중 문제가 발생했습니다.' } }
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null
    }
  }, [])

  return { start, abort }
}
