import clsx from 'clsx'
import type { ReactNode } from 'react'
import { Button, type ButtonProps } from './Button'

interface IconButtonProps extends Omit<ButtonProps, 'children'> {
  icon: ReactNode
  /** 접근 가능한 이름. 화면에 안 보여도 스크린리더는 항상 읽는다. */
  label: string
  /** hidden: 항상 아이콘만 / responsive: 좁은 화면에서는 아이콘만, sm 이상에서는 글자도 표시 */
  labelVisibility?: 'hidden' | 'responsive'
}

// aria-label 대신 sr-only 텍스트를 쓰는 이유: 번역 도구가 텍스트 노드는 번역하지만 aria-label은 놓치는 경우가 많다.
export function IconButton({ icon, label, labelVisibility = 'hidden', ...props }: IconButtonProps) {
  return (
    <Button {...props}>
      <span aria-hidden="true">{icon}</span>
      <span className={clsx(labelVisibility === 'responsive' ? 'sr-only sm:not-sr-only' : 'sr-only')}>{label}</span>
    </Button>
  )
}
