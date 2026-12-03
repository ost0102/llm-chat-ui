// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { AnnouncerContext, type Announce } from '../../announcer/AnnouncerContext'
import type { Feedback, Message } from '../types'
import { AssistantMessage } from './AssistantMessage'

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
let onRegenerate: Mock<() => boolean>
let onFeedback: Mock<(id: string, feedback: Feedback) => boolean>

interface Options {
  isLast?: boolean
  isBusy?: boolean
}

function renderMessage(initial: Message, initialOptions: Options = {}) {
  const ui = (m: Message, { isLast = true, isBusy = false }: Options) => (
    <AnnouncerContext value={announce}>
      <AssistantMessage
        message={m}
        index={1}
        isLast={isLast}
        isBusy={isBusy}
        onRegenerate={onRegenerate}
        onFeedback={onFeedback}
      />
    </AnnouncerContext>
  )
  const view = render(ui(initial, initialOptions))
  return {
    update: (next: Message, options: Options = {}) => view.rerender(ui(next, options)),
    article: () => screen.getByRole('article'),
  }
}

// act 안의 상태 변경은 act가 끝날 때 렌더링된다. 브라우저처럼 프레임마다 렌더링되도록 한 프레임씩 act로 감싼다.
function advanceFrames(count: number) {
  for (let i = 0; i < count; i++) {
    act(() => {
      vi.advanceTimersByTime(16)
    })
  }
}

beforeEach(() => {
  announce = vi.fn<Announce>()
  onRegenerate = vi.fn(() => true)
  onFeedback = vi.fn(() => true)
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'] })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('AssistantMessage: 완료 안내와 aria-busy는 화면 출력이 끝난 시점에', () => {
  it('서버 done 직후에는 아직 안내하지 않고, 타자 출력이 끝나면 한 번만 안내한다', () => {
    const view = renderMessage(message({ content: '안녕' }))
    expect(view.article().getAttribute('aria-busy')).toBe('true')

    // 서버는 끝났지만(complete) 화면에는 아직 다 나오지 않았다.
    view.update(message({ content: '안녕하세요, 반갑습니다', status: 'complete' }))
    expect(view.article().getAttribute('aria-busy')).toBe('true')
    expect(announce).not.toHaveBeenCalled()

    // 한 글자씩 나오는 중간에도 아직 안내하지 않는다.
    advanceFrames(3)
    expect(view.article().getAttribute('aria-busy')).toBe('true')
    expect(announce).not.toHaveBeenCalled()

    advanceFrames(30)

    expect(view.article().getAttribute('aria-busy')).toBe('false')
    expect(announce).toHaveBeenCalledTimes(1)
    expect(announce).toHaveBeenCalledWith('AI 응답: 안녕하세요, 반갑습니다', 'polite')
  })

  it('중단되면 남은 글자를 바로 보여 주고 즉시 중단 안내를 한다', () => {
    const view = renderMessage(message({ content: '일부' }))

    view.update(message({ content: '일부 내용', status: 'stopped' }))

    expect(view.article().getAttribute('aria-busy')).toBe('false')
    expect(view.article().textContent).toContain('일부 내용')
    expect(view.article().textContent).toContain('중단됨:')
    expect(announce).toHaveBeenCalledWith('응답 생성을 중단했습니다.', 'polite')
  })

  it('타임아웃은 assertive로 안내한다', () => {
    const view = renderMessage(message({}))

    view.update(
      message({ status: 'timeout', error: { code: 'STREAM_FAILED', message: '응답이 30초 동안 없어 중단되었습니다.' } }),
    )

    expect(announce).toHaveBeenCalledWith('응답이 30초 동안 없어 중단되었습니다. 질문을 다시 보낼 수 있습니다.', 'assertive')
  })

  it('처음부터 완료 상태로 마운트된 메시지는 안내하지 않는다', () => {
    renderMessage(message({ content: '예전 응답', status: 'complete' }))
    advanceFrames(30)

    expect(announce).not.toHaveBeenCalled()
  })
})

describe('AssistantMessage: 피드백', () => {
  it('aria-pressed로 상태를 나타내고, 별도 안내는 하지 않는다 (NVDA 중복 안내 방지)', () => {
    renderMessage(message({ content: '답', status: 'complete' }))
    advanceFrames(5) // 피드백 버튼은 화면 출력이 끝난 뒤에 나타난다
    const up = screen.getByRole('button', { name: '좋아요' })

    expect(up.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(up)

    expect(onFeedback).toHaveBeenCalledWith('a1', 'up')
    expect(announce).not.toHaveBeenCalled()
  })

  it('이미 눌린 버튼을 다시 누르면 같은 값으로 호출해 해제를 요청한다', () => {
    renderMessage(message({ content: '답', status: 'complete', feedback: 'down' }))
    advanceFrames(5)
    const down = screen.getByRole('button', { name: '싫어요' })

    expect(down.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(down)

    expect(onFeedback).toHaveBeenCalledWith('a1', 'down') // 리듀서가 같은 값이면 해제한다
    expect(announce).not.toHaveBeenCalled()
  })

  it('완료되지 않은 응답(중단)에는 피드백 버튼이 없다', () => {
    renderMessage(message({ content: '일부', status: 'stopped' }))

    expect(screen.queryByRole('group', { name: '응답 평가' })).toBeNull()
  })
})

describe('AssistantMessage: 다시 생성', () => {
  it('마지막 응답에만 보인다', () => {
    renderMessage(message({ content: '답', status: 'complete' }), { isLast: false })

    expect(screen.queryByRole('button', { name: '다시 생성' })).toBeNull()
  })

  it('누른 뒤 응답이 다시 생성되는 동안에도 포커스가 버튼에 남고, 버튼은 aria-disabled가 된다', () => {
    const view = renderMessage(message({ content: '답', status: 'complete' }))
    const button = screen.getByRole('button', { name: '다시 생성' })
    button.focus()
    fireEvent.click(button)
    expect(onRegenerate).toHaveBeenCalledTimes(1)

    // 리듀서는 같은 id의 메시지를 비우고 streaming으로 바꾼다.
    view.update(message({ content: '', status: 'streaming' }), { isBusy: true })

    const after = screen.getByRole('button', { name: '다시 생성' })
    expect(after).toBe(button) // 같은 DOM 요소 (다시 마운트되지 않음)
    expect(document.activeElement).toBe(button)
    expect(after.getAttribute('aria-disabled')).toBe('true')
  })

  it('응답 중(aria-disabled)에는 눌러도 호출되지 않는다', () => {
    renderMessage(message({ content: '답', status: 'complete' }), { isBusy: true })
    fireEvent.click(screen.getByRole('button', { name: '다시 생성' }))

    expect(onRegenerate).not.toHaveBeenCalled()
  })
})

describe('AssistantMessage: 오류 안내의 다시 시도', () => {
  const failed = message({ status: 'error', error: { code: 'STREAM_FAILED', message: '실패' } })

  it('오류 응답에는 다시 생성 대신 다시 시도 버튼이 있다', () => {
    renderMessage(failed)

    expect(screen.getByRole('button', { name: '다시 시도' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 생성' })).toBeNull()
  })

  it('누르면 포커스가 메시지 article로 옮겨지고, 버튼이 사라진 뒤에도 유지된다', () => {
    const view = renderMessage(failed)
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))

    expect(onRegenerate).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(view.article())
    expect(view.article().getAttribute('tabindex')).toBe('-1')

    view.update(message({ status: 'streaming' }), { isBusy: true })
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
    expect(document.activeElement).toBe(view.article())
  })

  it('다시 시도가 시작되지 않으면(false) 포커스를 옮기지 않는다', () => {
    onRegenerate.mockReturnValue(false)
    const view = renderMessage(failed)
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))

    expect(document.activeElement).not.toBe(view.article())
  })
})

describe('AssistantMessage: 생각하는 중', () => {
  it('첫 글자 전에는 생각하는 중을 보여 주고 커서는 숨긴다. 안내(LiveAnnouncer)는 하지 않는다', () => {
    const view = renderMessage(message({ content: '' }))

    expect(view.article().textContent).toContain('생각하는 중…')
    expect(view.article().querySelector('[data-streaming-cursor]')).toBeNull()
    expect(announce).not.toHaveBeenCalled()

    view.update(message({ content: '첫' }))
    expect(view.article().textContent).not.toContain('생각하는 중')
  })

  it('점 애니메이션은 장식이라 스크린리더에서 숨기고 동작 줄이기 설정을 따른다', () => {
    renderMessage(message({ content: '' }))
    // 사용자가 보는 글자로 표시를 찾고, 그 옆의 장식 점 묶음을 확인한다
    const dots = screen.getByText('생각하는 중…').parentElement!.querySelector('[aria-hidden="true"]')

    expect(dots).not.toBeNull()
    for (const dot of dots!.children) expect(dot.className).toContain('motion-reduce:animate-none')
  })
})

describe('AssistantMessage: 길이 제한으로 끊긴 답', () => {
  it('화면 출력이 끝난 뒤 길이 제한 안내 상자를 보여 주고, 완료 안내에도 덧붙인다', () => {
    const view = renderMessage(message({ content: '잘' }))
    view.update(message({ content: '잘린 답', status: 'complete', truncated: true }))
    // 아직 글자가 나오는 중에는 안내 상자가 없다
    expect(view.article().textContent).not.toContain('길이 제한:')

    advanceFrames(30)
    expect(view.article().textContent).toContain('길이 제한: 답변이 길이 제한으로 중간에 끊겼습니다.')
    expect(announce).toHaveBeenCalledWith('AI 응답: 잘린 답 안내: 답변이 길이 제한으로 중간에 끊겼습니다.', 'polite')
  })

  it('정상 완료에는 길이 제한 안내가 없다', () => {
    const view = renderMessage(message({ content: '잘' }))
    view.update(message({ content: '정상 답', status: 'complete' }))
    advanceFrames(30)

    expect(view.article().textContent).not.toContain('길이 제한')
  })
})
