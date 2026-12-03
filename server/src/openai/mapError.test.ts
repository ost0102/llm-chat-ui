import OpenAI from 'openai'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { logUpstreamError, toUserFacingError } from './mapError.js'

const FAKE_KEY_FRAGMENT = 'sk-proj-ABCD****************************WXYZ'
// SDK가 HTTP 오류 응답을 받았을 때와 똑같이 만든다: APIError.generate(상태, 응답 본문, ...)는
// 상태 코드에 맞는 하위 클래스(AuthenticationError 등)를 고르고, 메시지·code·type을 본문의 error에서 가져온다.
const apiError = (status: number, error: { message: string; code?: string; type?: string }) =>
  OpenAI.APIError.generate(status, { error }, undefined, new Headers())

afterEach(() => {
  vi.restoreAllMocks()
})

describe('toUserFacingError: 제공사 오류 → 사용자용 한국어 안내', () => {
  it.each([
    ['인증 실패 401', apiError(401, { message: `Incorrect API key provided: ${FAKE_KEY_FRAGMENT}`, code: 'invalid_api_key' }), 503, 'NOT_CONFIGURED', '설정'],
    ['권한 없음 403', apiError(403, { message: 'Country, region, or territory not supported' }), 503, 'NOT_CONFIGURED', '설정'],
    ['모델 없음 404', apiError(404, { message: 'The model does not exist' }), 503, 'NOT_CONFIGURED', '설정'],
    ['요청 한도 429', apiError(429, { message: 'Rate limit reached for requests', code: 'rate_limit_exceeded' }), 429, 'RATE_LIMITED', '잠시 후'],
    ['사용 한도 소진 429', apiError(429, { message: 'no prepaid credits remaining', code: 'credit_balance_exhausted', type: 'insufficient_quota' }), 503, 'UPSTREAM_UNAVAILABLE', '사용 한도'],
    ['잘못된 요청 400', apiError(400, { message: 'input too long' }), 400, 'INVALID_REQUEST', '질문을 줄여'],
    ['서버 오류 500', apiError(500, { message: 'The server had an error' }), 503, 'UPSTREAM_UNAVAILABLE', '혼잡'],
    ['과부하 503', apiError(503, { message: 'Model temporarily overloaded', code: 'server_is_overloaded' }), 503, 'UPSTREAM_UNAVAILABLE', '혼잡'],
    ['연결 실패', new OpenAI.APIConnectionError({ message: 'ECONNRESET' }), 503, 'UPSTREAM_UNAVAILABLE', '연결하지 못했'],
    ['연결 시간 초과', new OpenAI.APIConnectionTimeoutError(), 504, 'UPSTREAM_UNAVAILABLE', '응답이 늦어'],
  ] as const)('%s', (_name, error, status, code, phrase) => {
    const mapped = toUserFacingError(error)!

    expect(mapped.status).toBe(status)
    expect(mapped.error.code).toBe(code)
    expect(mapped.error.message).toContain(phrase)
    // 원래 오류 내용(키 일부 포함)은 사용자 응답에 들어가지 않는다
    expect(mapped.error.message).not.toContain(error.message)
    expect(mapped.error.message).not.toMatch(/sk-/)
  })

  it('사용자 중단(APIUserAbortError)은 오류로 보여 주지 않는다', () => {
    expect(toUserFacingError(new OpenAI.APIUserAbortError())).toBeNull()
  })

  it('알 수 없는 오류는 일반 안내', () => {
    expect(toUserFacingError(new Error('???'))).toEqual({
      status: 500,
      error: { code: 'STREAM_FAILED', message: '응답을 생성하는 중 문제가 발생했습니다. 다시 시도해 주세요.' },
    })
  })
})

describe('logUpstreamError: 원래 오류는 로그에만, 키는 가려서', () => {
  it('상태 코드와 원래 메시지는 남기고 키처럼 보이는 문자열은 가린다', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    logUpstreamError('요청 시작 실패', apiError(401, { message: `Incorrect API key provided: ${FAKE_KEY_FRAGMENT}`, code: 'invalid_api_key' }))

    const line = String(log.mock.calls[0]?.[0])
    expect(line).toContain('status=401')
    expect(line).toContain('Incorrect API key provided: sk-***')
    expect(line).not.toContain('ABCD')
    expect(line).not.toContain('WXYZ')
  })
})
