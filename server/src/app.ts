import express from 'express'
import { rateLimit } from 'express-rate-limit'
import type { ChatErrorResponseBody } from '../../shared/chat.js'
import type { ChatProvider } from './openai/provider.js'
import { createChatRouter } from './routes/chat.js'

export interface AppOptions {
  demoMode: boolean
  provider: ChatProvider
  rateLimit: { windowMs: number; max: number }
  trustProxy?: boolean
}

/** Express 앱을 만든다. index.ts는 실제 설정으로, 테스트는 가짜 제공사로 만든다. */
export function createApp({ demoMode, provider, rateLimit: limit, trustProxy = false }: AppOptions) {
  const app = express()
  app.disable('x-powered-by')
  if (trustProxy) app.set('trust proxy', 1)
  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', demoMode })
  })

  // IP당 요청 수 제한. 실제 API 비용을 지키기 위한 것이라 데모 모드에서는 적용하지 않는다.
  const rateLimiter = rateLimit({
    windowMs: limit.windowMs,
    limit: limit.max,
    standardHeaders: 'draft-8', // RateLimit-* 표준 헤더로 남은 횟수를 알려 준다
    legacyHeaders: false,
    handler: (_req, res) => {
      const seconds = Math.ceil(limit.windowMs / 1000)
      const body: ChatErrorResponseBody = {
        error: { code: 'RATE_LIMITED', message: `요청이 너무 많습니다. ${seconds}초 뒤에 다시 시도해 주세요.` },
      }
      res.status(429).json(body)
    },
  })

  app.use('/api/chat', createChatRouter({ demoMode, provider, rateLimiter }))
  return app
}
