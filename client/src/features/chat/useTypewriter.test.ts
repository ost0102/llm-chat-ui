import { describe, expect, it } from 'vitest'
import { nextRevealLength } from './useTypewriter'

describe('nextRevealLength', () => {
  it('밀린 글자가 적으면 한 프레임에 한 글자씩', () => {
    expect(nextRevealLength('안녕하세요', 0)).toBe(1)
    expect(nextRevealLength('안녕하세요', 3)).toBe(4)
  })

  it('밀린 글자가 많으면 한 번에 여러 글자를 내서 따라잡는다', () => {
    const text = '가'.repeat(300)
    expect(nextRevealLength(text, 0)).toBe(10) // 300 / 30프레임
  })

  it('이미 다 보였으면 전체 길이', () => {
    expect(nextRevealLength('끝', 1)).toBe(1)
  })

  it('이모지(서로게이트 쌍)를 반으로 자르지 않는다', () => {
    const text = 'a😀b'
    // 'a' 다음 1글자를 내면 😀의 앞 절반에서 멈추므로 한 칸 더 간다.
    expect(nextRevealLength(text, 1)).toBe(3)
    expect(text.slice(0, 3)).toBe('a😀')
  })
})
