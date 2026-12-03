// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { AnnouncerContext, type Announce } from '../../announcer/AnnouncerContext'
import type { Message } from '../types'
import { AssistantMessage } from './AssistantMessage'

const message = (patch: Partial<Message>): Message => ({
  id: 'a1',
  role: 'assistant',
  content: '',
  status: 'streaming',
  error: null,
  feedback: null,
  ...patch,
})

let announce: Mock<Announce>

function renderMessage(initial: Message) {
  const view = render(
    <AnnouncerContext value={announce}>
      <AssistantMessage message={initial} index={1} />
    </AnnouncerContext>,
  )
  return {
    update: (next: Message) =>
      view.rerender(
        <AnnouncerContext value={announce}>
          <AssistantMessage message={next} index={1} />
        </AnnouncerContext>,
      ),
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
