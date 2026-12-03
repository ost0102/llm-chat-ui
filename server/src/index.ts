import { createApp } from './app.js'
import { assertConfig, config } from './config.js'
import { createOpenAIStream } from './openai/provider.js'

assertConfig()

const app = createApp({
  demoMode: config.demoMode,
  provider: createOpenAIStream,
  rateLimit: config.rateLimit,
  trustProxy: config.trustProxy,
})

app.listen(config.port, () => {
  // 키 값은 절대 출력하지 않는다. 모드와 모델 이름만 남긴다.
  const mode = config.demoMode ? '데모 모드' : `실제 API 모드 (OpenAI ${config.openai.model})`
  console.log(`[server] http://localhost:${config.port} (${mode})`)
})
