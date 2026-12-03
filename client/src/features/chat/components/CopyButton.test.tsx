// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { AnnouncerContext, type Announce } from '../../announcer/AnnouncerContext'
import { COPY_RESET_MS } from '../useCopy'
import { CopyButton } from './CopyButton'

let announce: Mock<Announce>
let writeText: Mock<(text: string) => Promise<void>>

function setup() {
  render(
    <AnnouncerContext value={announce}>
      <CopyButton text="const a = 1" target="ts 코드" />
    </AnnouncerContext>,
  )
  return screen.getByRole('button')
}

// 클릭 → 클립보드 Promise → 상태 변경까지 처리한다.
async function click(button: HTMLElement) {
  await act(async () => {
    fireEvent.click(button)
  })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  announce = vi.fn<Announce>()
  writeText = vi.fn(async () => {})
  vi.stubGlobal('navigator', { clipboard: { writeText } })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('CopyButton', () => {
  it('접근 가능한 이름에 대상과 화면 글자가 함께 들어 있다', () => {
    expect(setup().textContent).toBe('ts 코드 복사')
  })

  it('성공하면 "복사됨"으로 바뀌고 안내한 뒤, 잠시 후 원래대로 돌아온다', async () => {
    const button = setup()
    await click(button)

    expect(writeText).toHaveBeenCalledWith('const a = 1')
    expect(button.textContent).toBe('ts 코드 복사됨')
    expect(announce).toHaveBeenCalledWith('복사했습니다.')

    act(() => {
      vi.advanceTimersByTime(COPY_RESET_MS)
    })
    expect(button.textContent).toBe('ts 코드 복사')
  })

  it('클립보드 쓰기가 거부되면 실패를 assertive로 안내한다', async () => {
    writeText.mockRejectedValue(new Error('denied'))
    const button = setup()
    await click(button)

    expect(button.textContent).toBe('ts 코드 복사 실패')
    expect(announce).toHaveBeenCalledWith('복사하지 못했습니다.', 'assertive')
  })

  it('클립보드 API가 없는 환경(보안 컨텍스트 아님)도 실패로 처리한다', async () => {
    vi.stubGlobal('navigator', {})
    const button = setup()
    await click(button)

    expect(announce).toHaveBeenCalledWith('복사하지 못했습니다.', 'assertive')
  })
})
