// 로그에 남기기 전에 API 키처럼 보이는 문자열을 가린다.
// OpenAI의 401 오류 메시지에는 "Incorrect API key provided: sk-ab***xyz"처럼 키 일부가 들어 있다.
const KEY_PATTERN = /\bsk-[A-Za-z0-9_\-*.]{4,}/g

export function redact(text: string, secrets: readonly string[] = []): string {
  let result = text.replace(KEY_PATTERN, 'sk-***')
  for (const secret of secrets) {
    if (secret) result = result.split(secret).join('***')
  }
  return result
}
