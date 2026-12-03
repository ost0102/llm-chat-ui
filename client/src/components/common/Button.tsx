import clsx from 'clsx'
import type { ComponentProps, MouseEvent } from 'react'
import { focusRing } from '../../lib/styles'

type Variant = 'primary' | 'secondary'

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant
  /**
   * disabled 대신 쓰는 비활성 상태. aria-disabled만 붙이고 포커스는 유지한다.
   * disabled를 쓰면 버튼이 포커스 순서에서 빠져, 누르려던 키보드 사용자가 위치를 잃는다.
   * 그 대신 클릭(마우스·Enter·Space)은 아래 핸들러에서 직접 막는다.
   */
  inactive?: boolean
}

const variantClasses: Record<Variant, string> = {
  primary: 'bg-blue-700 text-white hover:bg-blue-800',
  secondary: 'border border-slate-500 bg-white text-slate-900 hover:bg-slate-100',
}

export function Button({
  variant = 'primary',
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
        'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold',
        'transition-colors motion-reduce:transition-none',
        focusRing,
        inactive ? 'cursor-not-allowed bg-slate-200 text-slate-600' : variantClasses[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
