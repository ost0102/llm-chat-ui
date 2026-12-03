// @vitest-environment jsdom
import { DEMO_EXAMPLES } from '@shared/demo'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExampleQuestions } from './ExampleQuestions'

afterEach(cleanup)

function setup({ hasMessages = false, isBusy = false } = {}) {
  const onPick = vi.fn(() => true)
  const view = render(<ExampleQuestions hasMessages={hasMessages} isBusy={isBusy} onPick={onPick} />)
  const details = () => view.container.querySelector('details')!
  const summary = () => view.container.querySelector('summary')!
  const rerender = (props: { hasMessages: boolean; isBusy?: boolean }) =>
    view.rerender(<ExampleQuestions hasMessages={props.hasMessages} isBusy={props.isBusy ?? false} onPick={onPick} />)
  return { onPick, details, summary, rerender }
}

describe('ExampleQuestions', () => {
  it('"예시 질문" 목록 안에 예시 질문 버튼을 모두 보여 준다', () => {
    setup()
    const list = screen.getByRole('list', { name: '예시 질문' })

    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(DEMO_EXAMPLES.map((e) => e.label))
  })

  it('버튼을 누르면 보이는 이름이 아니라 전체 질문을 보낸다', () => {
    const { onPick } = setup()
    fireEvent.click(screen.getByRole('button', { name: DEMO_EXAMPLES[0]!.label }))

    expect(onPick).toHaveBeenCalledWith(DEMO_EXAMPLES[0]!.question)
  })

  it('응답 중에는 aria-disabled이고 눌러도 보내지 않는다 (버튼은 사라지지 않는다)', () => {
    const { onPick } = setup({ hasMessages: true, isBusy: true })
    const button = screen.getByRole('button', { name: DEMO_EXAMPLES[1]!.label })

    expect(button.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(button)
    expect(onPick).not.toHaveBeenCalled()
  })

  it('대화 전에는 펼쳐 두고, 대화가 시작되면 한 번 접는다', () => {
    const { details, rerender } = setup()
    expect(details().open).toBe(true)

    rerender({ hasMessages: true })
    expect(details().open).toBe(false)
  })

  it('첫 질문을 예시 버튼으로 보내면 접히면서 포커스가 접기 버튼(summary)으로 옮겨진다', () => {
    const { summary, rerender } = setup()
    const button = screen.getByRole('button', { name: DEMO_EXAMPLES[2]!.label })
    button.focus()
    fireEvent.click(button)
    rerender({ hasMessages: true })

    expect(document.activeElement).toBe(summary())
  })

  it('대화 중에 다시 펼쳐서 고르면 포커스를 옮기지 않는다 (누른 버튼이 그대로 보이므로)', () => {
    const { onPick } = setup({ hasMessages: true })
    const button = screen.getByRole('button', { name: DEMO_EXAMPLES[3]!.label, hidden: true })
    button.focus()
    fireEvent.click(button)

    expect(onPick).toHaveBeenCalledWith(DEMO_EXAMPLES[3]!.question)
    expect(document.activeElement).toBe(button)
  })
})
