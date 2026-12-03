// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STICK_THRESHOLD_PX, useStickToBottom } from './useStickToBottom'

// jsdom에는 레이아웃과 ResizeObserver가 없어서, 크기와 관찰 콜백을 직접 흉내 낸다.
let resizeCallbacks: (() => void)[] = []
class FakeResizeObserver {
  constructor(callback: () => void) {
    resizeCallbacks.push(callback)
  }
  observe() {}
  disconnect() {}
}
const contentGrew = () => act(() => resizeCallbacks.forEach((callback) => callback()))

function mockMatchMedia(reduced: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduced && query.includes('reduce'),
    addEventListener() {},
    removeEventListener() {},
  }))
}

const SCROLL_HEIGHT = 2000
const CLIENT_HEIGHT = 500
const BOTTOM = SCROLL_HEIGHT - CLIENT_HEIGHT

function setup() {
  const { result } = renderHook(() => useStickToBottom<HTMLDivElement>())

  const el = document.createElement('div')
  el.appendChild(document.createElement('ol'))
  document.body.appendChild(el)
  const scrollTo = vi.fn()
  el.scrollTo = scrollTo as unknown as typeof el.scrollTo
  let scrollTop = 0
  Object.defineProperties(el, {
    scrollHeight: { value: SCROLL_HEIGHT, configurable: true },
    clientHeight: { value: CLIENT_HEIGHT, configurable: true },
    scrollTop: { get: () => scrollTop, set: (v: number) => (scrollTop = v), configurable: true },
  })
  act(() => result.current.ref(el))

  // 사용자가 스크롤한 것처럼 위치를 바꾸고 scroll 이벤트를 보낸다.
  const userScrollTo = (top: number) =>
    act(() => {
      scrollTop = top
      el.dispatchEvent(new Event('scroll'))
    })
  return { result, scrollTo, userScrollTo }
}

beforeEach(() => {
  resizeCallbacks = []
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  mockMatchMedia(false)
})

afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})

describe('useStickToBottom', () => {
  it('처음에는 고정 상태이고, 내용이 커지면 맨 아래로 부드럽게 스크롤한다', () => {
    const { result, scrollTo } = setup()
    expect(result.current.isPinned).toBe(true)

    contentGrew()
    expect(scrollTo).toHaveBeenLastCalledWith({ top: SCROLL_HEIGHT, behavior: 'smooth' })
  })

  it('위로 올려서 읽는 중이면 고정이 풀리고 따라가지 않는다', () => {
    const { result, scrollTo, userScrollTo } = setup()
    userScrollTo(BOTTOM)
    userScrollTo(BOTTOM - 300)

    expect(result.current.isPinned).toBe(false)
    scrollTo.mockClear()
    contentGrew()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it(`맨 아래에서 ${STICK_THRESHOLD_PX}px 안으로 돌아오면 다시 고정된다`, () => {
    const { result, scrollTo, userScrollTo } = setup()
    userScrollTo(BOTTOM)
    userScrollTo(BOTTOM - 300)
    userScrollTo(BOTTOM - STICK_THRESHOLD_PX)

    expect(result.current.isPinned).toBe(true)
    contentGrew()
    expect(scrollTo).toHaveBeenCalled()
  })

  it('아래로 내려가는 중간 위치(부드러운 스크롤 도중)에서는 고정이 풀리지 않는다', () => {
    const { result, userScrollTo } = setup()
    userScrollTo(200)
    userScrollTo(800)

    expect(result.current.isPinned).toBe(true)
  })

  it('scrollToBottom은 고정을 다시 켜고 맨 아래로 이동한다', () => {
    const { result, scrollTo, userScrollTo } = setup()
    userScrollTo(BOTTOM)
    userScrollTo(100)
    act(() => result.current.scrollToBottom())

    expect(result.current.isPinned).toBe(true)
    expect(scrollTo).toHaveBeenLastCalledWith({ top: SCROLL_HEIGHT, behavior: 'smooth' })
  })

  it('동작 줄이기 설정이면 부드러운 스크롤을 끈다', () => {
    mockMatchMedia(true)
    const { scrollTo } = setup()
    contentGrew()

    expect(scrollTo).toHaveBeenLastCalledWith({ top: SCROLL_HEIGHT, behavior: 'auto' })
  })
})
