// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Composer } from './Composer'

afterEach(cleanup)

function setup({ isBusy = false } = {}) {
  const onSend = vi.fn(() => true)
  const onStop = vi.fn()
  render(<Composer isBusy={isBusy} onSend={onSend} onStop={onStop} />)
  const input = screen.getByRole<HTMLTextAreaElement>('textbox', { name: '메시지 입력' })
  const sendButton = screen.getByRole<HTMLButtonElement>('button', { name: '보내기' })
  return { onSend, onStop, input, sendButton }
}

describe('Composer: 전송', () => {
  it('Enter로 보내고 입력창을 비운다', () => {
    const { onSend, input } = setup()
    fireEvent.change(input, { target: { value: '안녕' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onSend).toHaveBeenCalledWith('안녕')
    expect(input.value).toBe('')
  })

  it('Shift+Enter는 보내지 않는다(줄바꿈)', () => {
    const { onSend, input } = setup()
    fireEvent.change(input, { target: { value: '안녕' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })

    expect(onSend).not.toHaveBeenCalled()
  })

  it('한글 조합 중의 Enter는 보내지 않는다', () => {
    const { onSend, input } = setup()
    fireEvent.change(input, { target: { value: '안녕' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })

    expect(onSend).not.toHaveBeenCalled()
  })
})

describe('Composer: aria-disabled 상태에서 실제로 막히는지', () => {
  it('응답 중에는 보내기 버튼이 aria-disabled이고 포커스는 받을 수 있다', () => {
    const { sendButton } = setup({ isBusy: true })

    expect(sendButton.getAttribute('aria-disabled')).toBe('true')
    expect(sendButton.disabled).toBe(false)
  })

  it('응답 중에는 버튼 클릭(Enter·Space 포함)과 입력창 Enter 모두 전송되지 않는다', () => {
    const { onSend, input, sendButton } = setup({ isBusy: true })
    fireEvent.change(input, { target: { value: '두 번째 질문' } })

    fireEvent.click(sendButton) // 키보드로 버튼을 눌러도 click 이벤트가 발생한다
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onSend).not.toHaveBeenCalled()
    expect(input.value).toBe('두 번째 질문') // 입력한 내용은 지우지 않는다
  })

  it('빈 입력이면 aria-disabled이고 클릭해도 전송되지 않는다', () => {
    const { onSend, sendButton } = setup()

    expect(sendButton.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(sendButton)
    expect(onSend).not.toHaveBeenCalled()
  })

  it('응답 중에만 중단 버튼이 보인다', () => {
    setup({ isBusy: true })
    expect(screen.getByRole('button', { name: '응답 중단' })).toBeTruthy()
  })
})
