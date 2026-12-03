import 'dotenv/config'

function toPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const config = {
  port: toPositiveInt(process.env.PORT, 8787),
  // 'true'일 때만 데모 모드. 오타나 빈 값이면 실제 모드로 간주하고, 키 검사는 API 연결 단계에서 추가한다.
  demoMode: process.env.DEMO_MODE === 'true',
} as const
