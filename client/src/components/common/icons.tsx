// 장식용 아이콘. 의미는 항상 옆의 텍스트(sr-only 포함)가 전달하므로 스크린리더에서 숨긴다.
const fillProps = {
  'aria-hidden': true,
  focusable: false,
  viewBox: '0 0 20 20',
  fill: 'currentColor',
  className: 'size-5',
} as const

const strokeProps = {
  'aria-hidden': true,
  focusable: false,
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className: 'size-4',
} as const

export function SendIcon() {
  return (
    <svg {...fillProps}>
      <path d="M3.1 2.3a.75.75 0 0 1 .82-.06l13.5 7.1a.75.75 0 0 1 0 1.32l-13.5 7.1a.75.75 0 0 1-1.06-.88L4.9 10.6h5.35a.6.6 0 0 0 0-1.2H4.9L2.86 3.12a.75.75 0 0 1 .24-.82Z" />
    </svg>
  )
}

export function StopIcon() {
  return (
    <svg {...fillProps}>
      <rect x="5" y="5" width="10" height="10" rx="1.5" />
    </svg>
  )
}

export function CopyIcon() {
  return (
    <svg {...strokeProps}>
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7" />
    </svg>
  )
}

export function CheckIcon() {
  return (
    <svg {...strokeProps}>
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  )
}

export function RefreshIcon() {
  return (
    <svg {...strokeProps}>
      <path d="M16 10a6 6 0 0 1-10.4 4.1M4 10a6 6 0 0 1 10.4-4.1" />
      <path d="M14.5 2.5v3.5H11M5.5 17.5V14H9" />
    </svg>
  )
}

export function ArrowDownIcon() {
  return (
    <svg {...strokeProps}>
      <path d="M10 3v13M4.5 10.5 10 16l5.5-5.5" />
    </svg>
  )
}

// 눌린 상태는 색뿐 아니라 채워진 모양으로도 구분한다. (WCAG 1.4.1)
export function ThumbIcon({ direction, filled }: { direction: 'up' | 'down'; filled: boolean }) {
  return (
    <svg {...strokeProps} fill={filled ? 'currentColor' : 'none'}>
      <g transform={direction === 'down' ? 'rotate(180 10 10)' : undefined}>
        <path d="M2.5 9h3v8.5h-3z" />
        <path d="M7.5 9 10 3.5c1.1 0 2 .9 2 2V8h3.6a1.8 1.8 0 0 1 1.8 2.1l-1 5.6a2 2 0 0 1-2 1.8H7.5z" />
      </g>
    </svg>
  )
}
