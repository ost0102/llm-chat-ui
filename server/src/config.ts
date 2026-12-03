import 'dotenv/config'

function toPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const config = {
  port: toPositiveInt(process.env.PORT, 8787),
  // 정확히 'false'일 때만 실제 API를 호출한다. 값이 없거나 오타가 있으면 데모 모드로 남아,
  // 설정 실수로 과금되는 일이 없게 한다.
  demoMode: process.env.DEMO_MODE !== 'false',
  openai: {
    apiKey: process.env.OPENAI_API_KEY ?? '',
    // 기본값은 OpenAI 모델 문서의 "everyday work" 권장 모델. 비용을 더 줄이려면 gpt-6-luna.
    // (https://developers.openai.com/api/docs/models, 2026-12-03 확인)
    model: process.env.OPENAI_MODEL || 'gpt-6.2-sol',
    // 추론 토큰도 이 한도에 포함된다(Responses API 문서). 너무 낮으면 답이 중간에 끊긴다.
    maxOutputTokens: toPositiveInt(process.env.OPENAI_MAX_OUTPUT_TOKENS, 2048),
    // 첫 응답까지의 최대 대기. 스트리밍이 시작된 뒤의 무응답은 클라이언트의 30초 타이머가 맡는다.
    timeoutMs: toPositiveInt(process.env.OPENAI_TIMEOUT_MS, 60_000),
  },
  // 실제 API 모드에서만 적용하는 IP당 요청 제한 (비용 보호)
  rateLimit: {
    windowMs: toPositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
    max: toPositiveInt(process.env.RATE_LIMIT_MAX, 10),
  },
  // 프록시(Render, nginx 등) 뒤에 배포할 때 true. 실제 클라이언트 IP로 요청 수를 센다.
  trustProxy: process.env.TRUST_PROXY === 'true',
} as const

// 실제 모드인데 키가 없으면 첫 요청에서야 실패하므로 시작할 때 바로 알린다. (키 값은 출력하지 않는다)
export function assertConfig(): void {
  if (!config.demoMode && !config.openai.apiKey) {
    throw new Error('DEMO_MODE=false인데 OPENAI_API_KEY가 비어 있습니다. server/.env를 확인하세요.')
  }
}
