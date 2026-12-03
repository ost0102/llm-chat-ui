import { describe, expect, it } from 'vitest'
import { redact } from './redact.js'

describe('redact', () => {
  it('sk-로 시작하는 키 모양 문자열(가려진 형태 포함)을 가린다', () => {
    expect(redact('key sk-proj-abc123DEF456 end')).toBe('key sk-*** end')
    expect(redact('Incorrect API key provided: sk-ab**********xyz.')).toBe('Incorrect API key provided: sk-***')
  })

  it('넘겨준 비밀 값은 형식과 상관없이 가린다', () => {
    expect(redact('token=my-secret-value', ['my-secret-value'])).toBe('token=***')
  })

  it('빈 비밀 값은 무시한다', () => {
    expect(redact('그대로', [''])).toBe('그대로')
  })
})
