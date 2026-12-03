// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_STORAGE_KEY } from './theme'
import { ThemeSwitcher } from './ThemeSwitcher'
import { useTheme } from './useTheme'

// OS 설정 변경을 흉내 낼 수 있는 matchMedia
function mockSystemDark(initial: boolean) {
  let dark = initial
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === '(prefers-color-scheme: dark)' && dark
    },
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }))
  return {
    set(next: boolean) {
      dark = next
      listeners.forEach((fn) => fn())
    },
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

describe('ThemeSwitcher', () => {
  it('"화면 테마" 그룹 안에 같은 이름의 라디오 3개가 있고, 현재 선택이 체크돼 있다', () => {
    render(<ThemeSwitcher preference="dark" onChange={() => {}} />)
    const group = screen.getByRole('group', { name: '화면 테마' })
    const radios = within(group).getAllByRole('radio')

    expect(radios.map((r) => (r as HTMLInputElement).labels?.[0]?.textContent)).toEqual(['시스템', '밝게', '어둡게'])
    expect(new Set(radios.map((r) => (r as HTMLInputElement).name)).size).toBe(1) // 화살표 키로 이동하는 하나의 그룹
    expect(within(group).getByRole('radio', { name: '어둡게' })).toHaveProperty('checked', true)
  })

  it('고르면 onChange로 알린다', () => {
    const onChange = vi.fn()
    render(<ThemeSwitcher preference="system" onChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: '밝게' }))

    expect(onChange).toHaveBeenCalledWith('light')
  })
})

describe('useTheme', () => {
  it('선택을 <html data-theme>에 적용하고 저장한다', () => {
    mockSystemDark(false)
    const { result } = renderHook(() => useTheme())
    act(() => result.current.setPreference('dark'))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })

  it('"시스템"이면 OS 설정이 바뀔 때 새로고침 없이 따라간다', () => {
    const os = mockSystemDark(false)
    const { result } = renderHook(() => useTheme())
    expect(result.current.resolved).toBe('light')

    act(() => os.set(true))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('직접 고른 테마는 OS 설정이 바뀌어도 유지된다', () => {
    const os = mockSystemDark(false)
    const { result } = renderHook(() => useTheme())
    act(() => result.current.setPreference('light'))
    act(() => os.set(true))

    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('저장된 선택으로 시작한다', () => {
    mockSystemDark(false)
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    const { result } = renderHook(() => useTheme())

    expect(result.current.preference).toBe('dark')
  })
})
