import clsx from 'clsx'
import type { ComponentProps, MouseEvent } from 'react'
import { focusRing } from '../../lib/styles'

type Variant = 'primary' | 'secondary' | 'ghost'
type Size = 'md' | 'sm'

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant
  size?: Size
  /**
   * disabled 대신 쓰는 비활성 상태. aria-disabled만 붙이고 포커스는 유지한다.
   * disabled를 쓰면 버튼이 포커스 순서에서 빠져, 누르려던 키보드 사용자가 위치를 잃는다.
   * 그 대신 클릭(마우스·Enter·Space)은 아래 핸들러에서 직접 막는다.
   */
  inactive?: boolean
}

// 모든 버튼에 1px 테두리를 두고 색만 바꾼다. 평소에는 투명이라 보이지 않지만, 고대비 모드(forced-colors)에서는
// 투명 테두리도 시스템 색으로 그려져 버튼 경계가 드러난다. 테두리가 없으면 글자만 남아 버튼인지 알기 어렵다.
const variantClasses: Record<Variant, string> = {
  primary: 'border-transparent bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-press',
  secondary: 'border-line-strong bg-surface text-fg hover:bg-hover active:bg-press',
  // aria-pressed 상태(토글 버튼)는 속성 선택자라 일반 배경 클래스보다 우선한다.
  // 고대비 모드에서는 배경색이 지워지므로, 눌린 상태를 강조색(Highlight) 테두리로도 보여 준다.
  ghost:
    'border-transparent text-fg-muted hover:bg-hover hover:text-fg active:bg-press aria-pressed:bg-accent-soft aria-pressed:text-on-accent-soft forced-colors:aria-pressed:border-[Highlight]',
}

// 고대비 모드에서는 회색 글자가 시스템 색으로 덮어써져 비활성 버튼이 활성 버튼과 똑같아 보인다.
// 비활성 텍스트용 시스템 색(GrayText)을 직접 지정하면 덮어쓰이지 않는다.
const inactiveForcedColors = 'forced-colors:border-[GrayText] forced-colors:text-[GrayText]'

const inactiveClasses: Record<Variant, string> = {
  primary: 'border-transparent bg-inactive text-on-inactive',
  secondary: 'border-line bg-inactive text-on-inactive',
  ghost: 'border-transparent text-fg-subtle',
}

// sm도 36px로, WCAG 2.2 대상 크기 최소 기준(2.5.8, 24px)보다 크다.
const sizeClasses: Record<Size, string> = {
  md: 'min-h-11 min-w-11 gap-1.5 px-3 text-sm',
  sm: 'min-h-9 min-w-9 gap-1 px-2 text-xs',
}

export function Button({
  variant = 'primary',
  size = 'md',
  inactive = false,
  type = 'button',
  className,
  onClick,
  children,
  ...props
}: ButtonProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (inactive) {
      // type="submit" 버튼이면 폼 제출까지 막아야 한다.
      event.preventDefault()
      return
    }
    onClick?.(event)
  }

  return (
    <button
      type={type}
      aria-disabled={inactive || undefined}
      onClick={handleClick}
      className={clsx(
        'inline-flex items-center justify-center rounded-lg border font-semibold',
        // 누름 피드백: 배경이 한 단계 진해지고(active:), 동작이 허용될 때만 살짝 작아진다.
        // motion-safe:는 동작 줄이기 설정이 없을 때만 적용되므로, 기본값이 "움직이지 않음"이다.
        'transition-[color,background-color,border-color,scale] duration-100 motion-reduce:transition-none',
        !inactive && 'motion-safe:active:scale-[0.97]',
        sizeClasses[size],
        focusRing,
        inactive ? ['cursor-not-allowed', inactiveClasses[variant], inactiveForcedColors] : variantClasses[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
