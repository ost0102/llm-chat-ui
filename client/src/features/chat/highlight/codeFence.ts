const OPENING_FENCE = /^ *(`{3,}|~{3,})/

/**
 * 마크다운 코드 블록 원문이 닫는 펜스(``` 또는 ~~~)로 끝났는지 본다.
 * 스트리밍 중 아직 닫히지 않은 코드 블록은 문서 끝까지 이어지므로, 마지막 줄이 닫는 펜스가 아니다.
 * 들여쓰기 코드 블록처럼 펜스가 없으면 false (출력이 끝난 뒤에 강조한다).
 */
export function isFenceClosed(source: string): boolean {
  const lines = source.replace(/\n+$/, '').split('\n')
  const opening = OPENING_FENCE.exec(lines[0] ?? '')?.[1]
  if (!opening || lines.length < 2) return false
  const last = (lines.at(-1) ?? '').trim()
  // 닫는 펜스는 여는 펜스와 같은 문자이고 길이가 같거나 길며, 그 문자만 있어야 한다. (CommonMark)
  return last.length >= opening.length && [...last].every((char) => char === opening[0])
}
