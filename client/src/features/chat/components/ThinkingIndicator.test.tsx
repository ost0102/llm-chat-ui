// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { AnnouncerContext, type Announce } from '../../announcer/AnnouncerContext'
import type { Message } from '../types'
import { AssistantMessage } from './AssistantMessage'
import { ThinkingIndicator } from './ThinkingIndicator'

const tick = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })

beforeEach(() => {
  vi.useFakeTimers() // setInterval·Date까지 가짜로
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('ThinkingIndicator: 경과 시간', () => {
  it('처음에는 "생각하는 중…", 1초마다 "생각하는 중 · N초"로 센다', () => {
    render(<ThinkingIndicator />)
    const text = () => screen.getByText(/^생각하는 중/).textContent

    expect(text()).toBe('생각하는 중…')
    tick(1_000)
    expect(text()).toBe('생각하는 중 · 1초')
    tick(1_000)
    expect(text()).toBe('생각하는 중 · 2초') // 5초 단위로 튀지 않고 1초씩
    tick(10_000)
    expect(text()).toBe('생각하는 중 · 12초')
  })

  it('타이머가 늦게 돌아도 숫자는 실제 경과 시간을 따른다', () => {
    const { container } = render(<ThinkingIndicator />)
    // 백그라운드 탭처럼 시계만 3.5초 흐르고 타이머는 한 번만 돈 상황
    vi.setSystemTime(Date.now() + 2_500)
    tick(1_000)

    expect(container.textContent).toContain('3초')
  })

  it('화면에서 사라지면 타이머를 정리한다', () => {
    const view = render(<ThinkingIndicator />)
    expect(vi.getTimerCount()).toBe(1)

    view.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('live region이 아니어서 숫자가 바뀌어도 스크린리더가 읽지 않는다 (자신과 상위 모두)', () => {
    render(<ThinkingIndicator />)
    const el = screen.getByText(/^생각하는 중/)

    expect(el.closest('[aria-live], [role="status"], [role="alert"], [role="log"], [role="timer"]')).toBeNull()
    expect(el.parentElement!.querySelector('[aria-live], [role="status"], [role="alert"], [role="timer"]')).toBeNull()
  })
})

describe('AssistantMessage 안의 경과 시간 타이머 정리', () => {
  const message = (patch: Partial<Message>): Message => ({
    id: 'a1',
    role: 'assistant',
    content: '',
    status: 'streaming',
    error: null,
    feedback: null,
    truncated: false,
    ...patch,
  })
  let announce: Mock<Announce>

  function renderMessage(initial: Message) {
    const ui = (m: Message) => (
      <AnnouncerContext value={announce}>
        <AssistantMessage message={m} index={1} isLast isBusy={false} onRegenerate={() => true} onFeedback={() => true} />
      </AnnouncerContext>
    )
    const view = render(ui(initial))
    return { container: view.container, update: (m: Message) => view.rerender(ui(m)) }
  }

  // AssistantMessage는 타자 효과(requestAnimationFrame)도 쓰므로, 타이머 수 대신 경과 시간 interval이 정리됐는지 본다.
  function spyIntervals() {
    const setSpy = vi.spyOn(globalThis, 'setInterval')
    const clearSpy = vi.spyOn(globalThis, 'clearInterval')
    const elapsedId = () => setSpy.mock.results.find((r) => r.type === 'return')?.value
    return { cleared: () => clearSpy.mock.calls.some(([id]) => id === elapsedId()) }
  }

  beforeEach(() => {
    announce = vi.fn<Announce>()
  })

  it.each([
    ['첫 글자가 오면', message({ content: '첫' })],
    ['사용자가 중단하면', message({ status: 'stopped' })],
    ['오류가 나면', message({ status: 'error', error: { code: 'STREAM_FAILED', message: '실패' } })],
    ['시간 초과되면', message({ status: 'timeout', error: { code: 'STREAM_FAILED', message: '시간 초과' } })],
  ])('%s 경과 시간 표시가 사라지고 타이머가 정리된다', (_name, next) => {
    const intervals = spyIntervals()
    const view = renderMessage(message({}))
    tick(3_000)
    expect(view.container.textContent).toContain('생각하는 중 · 3초')

    view.update(next)

    expect(screen.queryByText(/^생각하는 중/)).toBeNull()
    expect(intervals.cleared()).toBe(true)
  })

  it('경과 시간이 바뀌는 동안 LiveAnnouncer 안내는 하지 않는다', () => {
    renderMessage(message({}))
    tick(10_000)

    expect(announce).not.toHaveBeenCalled()
  })

  it('다시 생성으로 다시 생각을 시작하면 0초부터 다시 센다', () => {
    const view = renderMessage(message({}))
    tick(5_000)
    view.update(message({ content: '답', status: 'complete' }))
    view.update(message({ content: '', status: 'streaming' })) // 같은 id로 다시 생성

    expect(screen.getByText(/^생각하는 중/).textContent).toBe('생각하는 중…')
    tick(1_000)
    expect(view.container.textContent).toContain('생각하는 중 · 1초')
  })
})
