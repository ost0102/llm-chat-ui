// @vitest-environment jsdom
// ?raw: Vite가 파일 내용을 문자열로 넣어 준다 (Node API 없이 index.html을 읽는다)
import html from '../../../index.html?raw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readPreference, resolveTheme, THEME_STORAGE_KEY, writePreference } from './theme'

function mockMatchMedia(prefersDark: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: prefersDark && query === '(prefers-color-scheme: dark)',
    addEventListener() {},
    removeEventListener() {},
  }))
}

function blockStorage() {
  const blocked = () => {
    throw new Error('storage blocked')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

describe('resolveTheme', () => {
  it.each([
    ['system', false, 'light'],
    ['system', true, 'dark'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
  ] as const)('%s + OS 다크=%s → %s', (preference, systemDark, expected) => {
    expect(resolveTheme(preference, systemDark)).toBe(expected)
  })
})

describe('저장소', () => {
  it('저장하고 다시 읽는다. "시스템"은 저장 값을 지운다', () => {
    writePreference('dark')
    expect(readPreference()).toBe('dark')
    writePreference('system')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
    expect(readPreference()).toBe('system')
  })

  it('이상한 값이 저장돼 있으면 "시스템"', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'purple')
    expect(readPreference()).toBe('system')
  })

  it('저장소가 예외를 던져도 앱을 멈추지 않는다 (읽기는 "시스템", 쓰기는 false)', () => {
    blockStorage()
    expect(() => readPreference()).not.toThrow()
    expect(readPreference()).toBe('system')
    expect(writePreference('dark')).toBe(false)
  })
})

describe('index.html 인라인 스크립트 (화면을 그리기 전에 테마 적용)', () => {
  const script = /<script id="theme-init">([\s\S]*?)<\/script>/.exec(html)![1]!
  const run = () => new Function(script)()
  const applied = () => document.documentElement.dataset.theme

  it('<head>에서 메인 스크립트보다 먼저 실행된다', () => {
    expect(html.indexOf('id="theme-init"')).toBeLessThan(html.indexOf('src="/src/main.tsx"'))
    expect(html.indexOf('id="theme-init"')).toBeLessThan(html.indexOf('</head>'))
  })

  it.each([
    ['저장 없음 + OS 라이트', null, false, 'light'],
    ['저장 없음 + OS 다크', null, true, 'dark'],
    ['저장 light + OS 다크', 'light', true, 'light'],
    ['저장 dark + OS 라이트', 'dark', false, 'dark'],
    ['이상한 저장 값 + OS 다크', 'purple', true, 'dark'],
  ] as const)('%s → %s (React의 resolveTheme와 같은 결과)', (_name, stored, systemDark, expected) => {
    mockMatchMedia(systemDark)
    if (stored) localStorage.setItem(THEME_STORAGE_KEY, stored)
    run()

    expect(applied()).toBe(expected)
    expect(applied()).toBe(resolveTheme(readPreference(), systemDark))
  })

  it('저장소가 예외를 던져도 멈추지 않고 OS 설정을 따른다', () => {
    blockStorage()
    mockMatchMedia(true)
    expect(run).not.toThrow()
    expect(applied()).toBe('dark')
  })

  it('matchMedia가 없는 환경에서도 멈추지 않고 라이트로 둔다', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(run).not.toThrow()
    expect(applied()).toBe('light')
  })
})
