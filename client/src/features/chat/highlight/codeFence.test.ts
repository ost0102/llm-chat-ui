import { describe, expect, it } from 'vitest'
import { isFenceClosed } from './codeFence'

describe('isFenceClosed', () => {
  it('닫는 펜스까지 나왔으면 true', () => {
    expect(isFenceClosed('```ts\nconst a = 1\n```')).toBe(true)
    expect(isFenceClosed('~~~\nx\n~~~\n')).toBe(true)
    expect(isFenceClosed('````md\n```\ninside\n```\n````')).toBe(true)
  })

  it('스트리밍 중이라 아직 닫히지 않았으면 false', () => {
    expect(isFenceClosed('```ts')).toBe(false)
    expect(isFenceClosed('```ts\nconst a = 1')).toBe(false)
    expect(isFenceClosed('```ts\nconst a = 1\n``')).toBe(false) // 닫는 펜스를 치는 중
  })

  it('여는 펜스보다 짧거나 다른 문자의 펜스로는 닫히지 않는다', () => {
    expect(isFenceClosed('````\nx\n```')).toBe(false)
    expect(isFenceClosed('```\nx\n~~~')).toBe(false)
    expect(isFenceClosed('```\nx\n```js')).toBe(false)
  })

  it('목록 안처럼 들여쓴 닫는 펜스도 인식한다', () => {
    expect(isFenceClosed('```css\n   a {}\n   ```')).toBe(true)
  })

  it('펜스가 없는 코드(들여쓰기 코드 블록)는 false', () => {
    expect(isFenceClosed('    const a = 1')).toBe(false)
  })
})
