import OpenAI from 'openai'
import type { ErrorEventData } from '../../../shared/chat.js'
import { config } from '../config.js'
import { redact } from '../redact.js'

export interface UserFacingError {
  /** 스트림을 열기 전이면 이 상태 코드로 JSON 응답한다 */
  status: number
  error: ErrorEventData
}

// 사용자에게는 원인 대신 할 수 있는 행동을 알려 준다. 원래 오류는 서버 로그에만 남긴다.
const MESSAGES = {
  notConfigured: 'AI 서비스 설정에 문제가 있어 지금은 응답할 수 없습니다. 관리자에게 알려 주세요.',
  quota: 'AI 서비스 사용 한도에 도달해 지금은 응답할 수 없습니다. 관리자에게 알려 주세요.',
  rateLimited: '요청이 많아 잠시 응답할 수 없습니다. 잠시 후 다시 시도해 주세요.',
  overloaded: 'AI 서비스가 일시적으로 혼잡합니다. 잠시 후 다시 시도해 주세요.',
  timeout: 'AI 서비스의 응답이 늦어 요청을 중단했습니다. 잠시 후 다시 시도해 주세요.',
  connection: 'AI 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  badRequest: '요청을 처리할 수 없습니다. 대화를 새로 시작하거나 질문을 줄여 다시 보내 주세요.',
  failed: '응답을 생성하는 중 문제가 발생했습니다. 다시 시도해 주세요.',
  contentFilter: '안전 정책에 따라 이 요청에는 응답할 수 없습니다.',
} as const

// 429 중 "요청이 너무 빠름"이 아니라 "결제·한도 소진"인 경우. 재시도해도 풀리지 않는다.
// (https://developers.openai.com/api/docs/guides/error-codes 의 429 항목)
const QUOTA_CODES = new Set([
  'insufficient_quota',
  'credit_balance_exhausted',
  'organization_spend_limit_exceeded',
  'project_spend_limit_exceeded',
  'api_key_spend_limit_exceeded',
  'organization_usage_limit_exceeded',
])

/** SDK 예외를 사용자용 오류로 바꾼다. 사용자 중단(취소)이면 null. */
export function toUserFacingError(error: unknown): UserFacingError | null {
  // 하위 클래스를 먼저 검사한다 (APIConnectionTimeoutError ⊂ APIConnectionError ⊂ APIError).
  if (error instanceof OpenAI.APIUserAbortError) return null
  if (error instanceof OpenAI.APIConnectionTimeoutError) return upstream(504, MESSAGES.timeout)
  if (error instanceof OpenAI.APIConnectionError) return upstream(503, MESSAGES.connection)
  if (error instanceof OpenAI.RateLimitError) {
    const quota = QUOTA_CODES.has(error.code ?? '') || error.type === 'insufficient_quota'
    return quota ? upstream(503, MESSAGES.quota) : { status: 429, error: { code: 'RATE_LIMITED', message: MESSAGES.rateLimited } }
  }
  if (
    error instanceof OpenAI.AuthenticationError ||
    error instanceof OpenAI.PermissionDeniedError ||
    error instanceof OpenAI.NotFoundError
  ) {
    return { status: 503, error: { code: 'NOT_CONFIGURED', message: MESSAGES.notConfigured } }
  }
  if (error instanceof OpenAI.BadRequestError || error instanceof OpenAI.UnprocessableEntityError) {
    return { status: 400, error: { code: 'INVALID_REQUEST', message: MESSAGES.badRequest } }
  }
  if (error instanceof OpenAI.InternalServerError) return upstream(503, MESSAGES.overloaded) // 500, 503 과부하 등
  return { status: 500, error: { code: 'STREAM_FAILED', message: MESSAGES.failed } }
}

/** 스트림 도중 온 오류 이벤트(error, response.failed)의 code를 사용자용 오류로 바꾼다. */
export function streamErrorToEventData(code: string | null | undefined): ErrorEventData {
  if (code === 'rate_limit_exceeded') return { code: 'RATE_LIMITED', message: MESSAGES.rateLimited }
  if (code === 'server_error') return { code: 'UPSTREAM_UNAVAILABLE', message: MESSAGES.overloaded }
  return { code: 'STREAM_FAILED', message: MESSAGES.failed }
}

export const CONTENT_FILTER_ERROR: ErrorEventData = { code: 'STREAM_FAILED', message: MESSAGES.contentFilter }

/** 원래 오류를 서버 로그에만 남긴다. 키처럼 보이는 문자열은 가린다. */
export function logUpstreamError(context: string, error: unknown): void {
  const detail =
    error instanceof OpenAI.APIError
      ? `${error.constructor.name} status=${error.status} code=${error.code} type=${error.type} request_id=${error.requestID} ${error.message}`
      : error instanceof Error
        ? `${error.name} ${error.message}`
        : JSON.stringify(error)
  console.error(`[openai] ${context}: ${redact(detail, [config.openai.apiKey])}`)
}

function upstream(status: number, message: string): UserFacingError {
  return { status, error: { code: 'UPSTREAM_UNAVAILABLE', message } }
}
