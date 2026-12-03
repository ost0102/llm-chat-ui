import clsx from 'clsx'
import { useId } from 'react'
import type { ThemePreference } from './theme'

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: '시스템' },
  { value: 'light', label: '밝게' },
  { value: 'dark', label: '어둡게' },
]

interface ThemeSwitcherProps {
  preference: ThemePreference
  onChange: (preference: ThemePreference) => void
}

/**
 * 화면 테마 전환. 기본 라디오 그룹이라 Tab으로 그룹에 들어가고, 화살표 키로 고르며,
 * "화면 테마, 그룹 / 밝게, 라디오 버튼, 선택됨"처럼 상태 안내를 브라우저가 맡는다.
 * - 라디오는 화면에서만 숨기고(sr-only) 옆의 글자를 모양으로 쓴다. 포커스 표시는 그 글자에 그린다(peer-focus-visible).
 * - 선택된 항목은 배경색에 더해 굵은 글씨로도 구분한다(색만으로 구분하지 않기). 고대비 모드에서는 시스템 강조색.
 */
export function ThemeSwitcher({ preference, onChange }: ThemeSwitcherProps) {
  const name = useId()

  return (
    <fieldset className="flex items-center gap-2">
      <legend className="sr-only">화면 테마</legend>
      {/* 보이는 이름은 "테마". 그룹 이름 "화면 테마"가 이 글자를 포함한다(2.5.3). */}
      <span aria-hidden="true" className="text-sm font-medium whitespace-nowrap text-fg">
        테마
      </span>
      <div className="inline-flex rounded-lg border border-line-strong bg-surface p-0.5">
        {OPTIONS.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={preference === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span
              className={clsx(
                'flex min-h-10 items-center justify-center rounded-md px-2.5 text-sm whitespace-nowrap text-fg-muted',
                'transition-colors duration-100 hover:bg-hover hover:text-fg motion-reduce:transition-none',
                'peer-checked:bg-accent-soft peer-checked:font-semibold peer-checked:text-on-accent-soft',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus',
                'forced-colors:peer-checked:bg-[Highlight] forced-colors:peer-checked:text-[HighlightText]',
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
