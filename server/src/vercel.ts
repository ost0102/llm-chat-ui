// Vercel 배포 진입점 (vercel.json의 server 서비스 entrypoint). 로컬 개발과 테스트는 index.ts를 쓴다.
// TypeScript 변환은 Vercel이 하고, default export한 Express 앱을 함수로 실행한다.
// 이 파일이 가져오는 ../../shared(서비스 폴더 밖)도 함께 변환·포함되어야 한다. (docs/deployment.md)
//
// 공개 데모는 항상 데모 모드다. DEMO_MODE 환경 변수를 읽지 않으므로, 값이 없거나 실수로 false로 두어도
// 실제 API를 호출하지 않는다. 확인: GET /api/health → {"status":"ok","demoMode":true}
import { createApp } from './app.js'
import type { ChatProvider } from './openai/provider.js'

// 데모 모드에서는 호출되지 않는다. 혹시 불리더라도 키 없이 실패하도록 둔다.
const noProvider: ChatProvider = async () => {
  throw new Error('공개 데모는 데모 모드로만 동작합니다.')
}

export default createApp({
  demoMode: true,
  provider: noProvider,
  // 요청 횟수 제한은 실제 API 모드에서만 쓰인다. 공개 데모의 보호는 Vercel 방화벽 규칙으로 한다(docs/deployment.md).
  rateLimit: { windowMs: 60_000, max: 10 },
})
