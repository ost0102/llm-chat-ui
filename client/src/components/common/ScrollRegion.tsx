import clsx from 'clsx'
import type { ReactNode } from 'react'
import { useOverflow } from '../../hooks/useOverflow'
import { focusRingInset } from '../../lib/styles'

interface ScrollRegionProps {
  /** 스크롤이 생겼을 때 영역의 접근 가능한 이름 (예: "css 코드") */
  label: string
  children: ReactNode
  className?: string
}

/**
 * 가로로 넘치는 내용(코드 블록, 표)을 키보드로 스크롤할 수 있게 하는 컨테이너. (WCAG 2.1.1)
 * 스크롤이 생겼을 때만 Tab으로 들어갈 수 있게 하고, 이름을 붙이기 위해 role="region"을 준다.
 * (role 없는 div에는 aria-label을 붙일 수 없다)
 */
export function ScrollRegion({ label, children, className }: ScrollRegionProps) {
  const { ref, isOverflowing } = useOverflow<HTMLDivElement>('x')

  return (
    <div
      ref={ref}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 스크롤 영역은 키보드로 스크롤하려면 포커스를 받아야 한다.
      tabIndex={isOverflowing ? 0 : undefined}
      role={isOverflowing ? 'region' : undefined}
      aria-label={isOverflowing ? `${label}, 가로 스크롤` : undefined}
      className={clsx('overflow-x-auto', isOverflowing && focusRingInset, className)}
    >
      {children}
    </div>
  )
}
