import { Router, type RequestHandler, type Response } from 'express'
import type { ResponseStreamEvent } from 'openai/resources/responses/responses'
import type { ChatErrorResponseBody, ChatStreamEvent, ErrorEventData } from '../../../shared/chat.js'
import { selectDemoResponse } from '../demo/matchDemoQuestion.js'
import { demoEvents } from '../demo/streamDemo.js'
import { logUpstreamError, toUserFacingError } from '../openai/mapError.js'
import type { ChatProvider } from '../openai/provider.js'
import { toChatEvents } from '../openai/toChatEvents.js'
import { openSseStream, sendEvent } from '../sse.js'
import { withThinkingHeartbeat } from '../thinkingHeartbeat.js'
import { parseScenario, validateMessages } from '../validateChatRequest.js'

export interface ChatRouterOptions {
  demoMode: boolean
  /** 실제 모드에서 쓰는 AI 제공사. 테스트에서는 가짜를 넣는다. */
  provider: ChatProvider
  /** 실제 모드에서만 적용할 요청 횟수 제한 미들웨어 */
  rateLimiter?: RequestHandler
}

// 스트림을 열기 전의 거절은 일반 JSON 응답으로 보낸다. 클라이언트는 상태 코드만 보고 바로 오류로 처리할 수 있다.
function rejectWithJson(res: Response, status: number, error: ErrorEventData): void {
  const body: ChatErrorResponseBody = { error }
  res.status(status).json(body)
}

export function createChatRouter({ demoMode, provider, rateLimiter }: ChatRouterOptions): Router {
  const router = Router()
  const middlewares: RequestHandler[] = !demoMode && rateLimiter ? [rateLimiter] : []

  router.post('/', ...middlewares, async (req, res) => {
    const messages = validateMessages(req.body)
    if (!messages.ok) return rejectWithJson(res, 400, { code: 'INVALID_REQUEST', message: messages.message })

    const controller = new AbortController()
    // req가 아니라 res의 close를 쓴다. req의 close는 요청 본문을 다 읽은 시점에도 발생해서
    // 연결이 살아 있는데도 중단될 수 있다. 응답을 끝내기 전에 close가 오면 클라이언트가 끊은 것이다.
    // 실제 모드에서는 이 신호가 OpenAI 요청에도 전달되어, 사용자가 중단하면 생성(과금)도 바로 멈춘다.
    res.on('close', () => {
      if (!res.writableFinished) controller.abort()
    })

    let events: AsyncIterable<ChatStreamEvent>
    // stall 시나리오는 "서버나 네트워크 자체가 멈춘" 상황을 흉내 낸다. 그때는 생각 중 신호도 오지 않으므로 끼워 넣지 않는다.
    let heartbeat = true

    if (demoMode) {
      const scenario = parseScenario(req.query.scenario)
      if (!scenario.ok) return rejectWithJson(res, 400, { code: 'INVALID_REQUEST', message: scenario.message })
      // 무엇을 보낼지: 마지막 사용자 질문으로 고른다. 어떻게 보낼지: 시나리오가 정한다.
      const lastQuestion = messages.value.at(-1)?.content ?? ''
      events = demoEvents(scenario.value, controller.signal, selectDemoResponse(lastQuestion))
      heartbeat = scenario.value !== 'stall'
    } else {
      // ── 실제 API 모드 (데모 시나리오 쿼리는 무시한다) ──
      let upstream: AsyncIterable<ResponseStreamEvent>
      try {
        // 인증 실패·요청 한도 초과 같은 HTTP 오류는 스트림이 열리기 전에 여기서 난다 → JSON 오류 응답
        upstream = await provider(messages.value, controller.signal)
      } catch (error) {
        const mapped = toUserFacingError(error)
        if (!mapped) return // 클라이언트가 먼저 끊었다
        logUpstreamError('요청 시작 실패', error)
        return rejectWithJson(res, mapped.status, mapped.error)
      }
      events = toChatEvents(upstream)
    }

    // 데모와 실제 모드가 같은 경로로 보낸다: 이벤트 스트림 → (생각 중 신호) → SSE
    openSseStream(res)
    try {
      for await (const event of heartbeat ? withThinkingHeartbeat(events) : events) {
        await sendEvent(res, event, controller.signal)
      }
    } catch (error) {
      if (controller.signal.aborted) {
        console.log(demoMode ? '[chat] 클라이언트 연결 종료 → 전송 중단' : '[chat] 클라이언트 연결 종료 → OpenAI 요청 취소')
      } else {
        if (demoMode) console.error('[chat] 데모 스트리밍 실패', error)
        else logUpstreamError('스트리밍 중 실패', error)
        const mapped = toUserFacingError(error)
        if (mapped) await sendEvent(res, { event: 'error', data: mapped.error }, controller.signal).catch(() => {})
      }
    } finally {
      res.end()
    }
  })

  return router
}
