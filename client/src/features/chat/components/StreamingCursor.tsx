// 시각적 표시일 뿐이라 스크린리더에서 숨긴다. 진행 상태는 aria-busy와 LiveAnnouncer가 전달한다.
// 고대비 모드에서는 배경색이 지워져 커서가 사라지므로, 글자색과 같은 시스템 색(CanvasText)으로 그린다.
export function StreamingCursor() {
  return (
    <span
      aria-hidden="true"
      data-streaming-cursor
      className="mt-1 inline-block h-5 w-2 animate-pulse rounded-sm bg-slate-700 motion-reduce:animate-none forced-colors:bg-[CanvasText]"
    />
  )
}
