// 화면 테마. index.html의 인라인 스크립트도 같은 규칙(저장 키, 값, 시스템 설정 판단)을 쓴다.
// 둘이 어긋나지 않는지는 theme.test.ts에서 인라인 스크립트를 직접 실행해 확인한다.

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'theme'
export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark']
export const DARK_QUERY = '(prefers-color-scheme: dark)'

function isPreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value)
}

/** 저장된 선택. 저장소를 쓸 수 없거나(사생활 보호 모드, 차단) 값이 이상하면 'system'. 절대 예외를 던지지 않는다. */
export function readPreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isPreference(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

/** 선택을 저장한다. 실패해도 앱은 계속 동작한다(그 페이지 안에서만 유지). 저장했으면 true. */
export function writePreference(preference: ThemePreference): boolean {
  try {
    if (preference === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY)
    else window.localStorage.setItem(THEME_STORAGE_KEY, preference)
    return true
  } catch {
    return false
  }
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light'
  return preference
}

/** <html>에 테마를 적용한다. 색 토큰과 color-scheme은 CSS의 :root[data-theme] 규칙이 바꾼다. */
export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.dataset.theme = theme
}
