// 장식용 아이콘. 의미는 항상 옆의 텍스트(sr-only 포함)가 전달하므로 스크린리더에서 숨긴다.
const svgProps = {
  'aria-hidden': true,
  focusable: false,
  viewBox: '0 0 20 20',
  fill: 'currentColor',
  className: 'size-5',
} as const

export function SendIcon() {
  return (
    <svg {...svgProps}>
      <path d="M3.1 2.3a.75.75 0 0 1 .82-.06l13.5 7.1a.75.75 0 0 1 0 1.32l-13.5 7.1a.75.75 0 0 1-1.06-.88L4.9 10.6h5.35a.6.6 0 0 0 0-1.2H4.9L2.86 3.12a.75.75 0 0 1 .24-.82Z" />
    </svg>
  )
}

export function StopIcon() {
  return (
    <svg {...svgProps}>
      <rect x="5" y="5" width="10" height="10" rx="1.5" />
    </svg>
  )
}
