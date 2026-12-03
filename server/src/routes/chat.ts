import { Router, type Response } from 'express'
import type { ChatErrorResponseBody, ErrorEventData } from '../../../shared/chat.js'
import { config } from '../config.js'
import { streamDemoResponse } from '../demo/streamDemo.js'
import { openSseStream, sendEvent } from '../sse.js'
import { parseScenario, validateMessages } from '../validateChatRequest.js'

export const chatRouter = Router()

// 스트림을 열기 전의 거절은 일반 JSON 응답으로 보낸다. 클라이언트는 상태 코드만 보고 바로 오류로 처리할 수 있다.
function rejectWithJson(res: Response, status: number, error: ErrorEventData): void {
  const body: ChatErrorResponseBody = { error }
  res.status(status).json(body)
}

chatRouter.post('/', async (req, res) => {
  const scenario = parseScenario(req.query.scenario)
  if (!scenario.ok) return rejectWithJson(res, 400, { code: 'INVALID_REQUEST', message: scenario.message })

  const messages = validateMessages(req.body)
  if (!messages.ok) return rejectWithJson(res, 400, { code: 'INVALID_REQUEST', message: messages.message })

  if (!config.demoMode) {
    return rejectWithJson(res, 503, {
      code: 'NOT_CONFIGURED',
      message: '실제 AI API는 아직 연결되지 않았습니다. DEMO_MODE=true로 실행해 주세요.',
    })
  }

  const controller = new AbortController()
  // req가 아니라 res의 close를 쓴다. req의 close는 요청 본문을 다 읽은 시점에도 발생해서
  // 연결이 살아 있는데도 중단될 수 있다. 응답을 끝내기 전에 close가 오면 클라이언트가 끊은 것이다.
  res.on('close', () => {
    if (!res.writableFinished) controller.abort()
  })

  openSseStream(res)
  try {
    await streamDemoResponse(res, scenario.value, controller.signal)
  } catch (error) {
    console.error('[chat] 스트리밍 실패', error)
    await sendEvent(
      res,
      { event: 'error', data: { code: 'STREAM_FAILED', message: '응답을 생성하는 중 문제가 발생했습니다.' } },
      controller.signal,
    ).catch(() => {})
  } finally {
    res.end()
  }
})
