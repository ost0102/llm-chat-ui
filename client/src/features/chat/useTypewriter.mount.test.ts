// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTypewriter } from './useTypewriter'

// act 안의 상태 변경은 act가 끝날 때 렌더링되므로 한 프레임씩 감싼다.
function advanceFrames(count: number) {
  for (let i = 0; i < count; i++) {
    act(() => {
      vi.advanceTimersByTime(16)
    })
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useTypewriter: 마운트 시점의 상태', () => {
  it('이미 완료된 메시지로 마운트되면 애니메이션 없이 전체를 바로 보여 준다', () => {
    const { result } = renderHook(() => useTypewriter('예전 응답 전체', { isComplete: true }))

    expect(result.current).toEqual({ text: '예전 응답 전체', isRevealing: false, isFinished: true })
    expect(vi.getTimerCount()).toBe(0) // 예약된 프레임도 없다
  })

  it('다시 마운트돼도 처음부터 다시 출력하지 않는다', () => {
    const first = renderHook(() => useTypewriter('같은 응답', { isComplete: true }))
    first.unmount()
    const second = renderHook(() => useTypewriter('같은 응답', { isComplete: true }))

    expect(second.result.current.text).toBe('같은 응답')
  })

  it('스트리밍 중에 마운트된 메시지는 처음부터 한 글자씩 출력한다', () => {
    const { result, rerender } = renderHook(
      ({ source, isComplete }) => useTypewriter(source, { isComplete }),
      { initialProps: { source: '안녕', isComplete: false } },
    )
    expect(result.current.text).toBe('')

    rerender({ source: '안녕하세요', isComplete: true })
    advanceFrames(2)
    expect(result.current.text).toBe('안녕')
    expect(result.current.isFinished).toBe(false)

    advanceFrames(10)
    expect(result.current).toEqual({ text: '안녕하세요', isRevealing: false, isFinished: true })
  })

  it('완료 상태로 마운트된 뒤 다시 생성되면(내용 교체) 새 내용은 처음부터 출력한다', () => {
    const { result, rerender } = renderHook(
      ({ source, isComplete }) => useTypewriter(source, { isComplete }),
      { initialProps: { source: '이전 응답', isComplete: true } },
    )

    rerender({ source: '새', isComplete: false })
    expect(result.current.text).toBe('')

    rerender({ source: '새 응답', isComplete: false })
    advanceFrames(1)
    expect(result.current.text).toBe('새')
  })
})
