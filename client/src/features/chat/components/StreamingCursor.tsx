// 시각적 표시일 뿐이라 스크린리더에서 숨긴다. 진행 상태는 aria-busy와 LiveAnnouncer가 전달한다.
export function StreamingCursor() {
  return (
    <span
      aria-hidden="true"
      className="mt-1 inline-block h-5 w-2 animate-pulse rounded-sm bg-slate-700 motion-reduce:animate-none"
    />
  )
}
