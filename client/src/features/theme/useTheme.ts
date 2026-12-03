import { useCallback, useEffect, useState } from 'react'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { applyTheme, DARK_QUERY, readPreference, resolveTheme, writePreference, type ThemePreference } from './theme'

/**
 * 테마 선택 상태. 첫 화면의 테마는 index.html 인라인 스크립트가 이미 적용해 두었고,
 * 이 훅은 같은 규칙으로 상태를 이어받아 선택 변경과 OS 설정 변경("시스템"일 때)을 반영한다.
 */
export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference)
  const systemPrefersDark = useMediaQuery(DARK_QUERY)
  const resolved = resolveTheme(preference, systemPrefersDark)

  useEffect(() => {
    applyTheme(resolved)
  }, [resolved])

  const setPreference = useCallback((next: ThemePreference) => {
    writePreference(next) // 실패해도 화면은 바뀐다 (그 페이지 안에서만 유지)
    setPreferenceState(next)
  }, [])

  return { preference, resolved, setPreference }
}
