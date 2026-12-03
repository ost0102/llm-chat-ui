/**
 * 첫 글자가 오기 전의 "생각하는 중" 표시.
 * - 점 애니메이션은 장식이라 스크린리더에서 숨기고, 동작 줄이기 설정이면 멈춘다.
 * - live region이 아니다. 생각 중 신호가 반복돼도 스크린리더는 다시 읽지 않는다.
 */
export function ThinkingIndicator() {
  return (
    <p className="flex items-center gap-2 text-sm text-slate-600" data-thinking-indicator>
      <span aria-hidden="true" className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="size-1.5 animate-bounce rounded-full bg-slate-500 motion-reduce:animate-none forced-colors:bg-[CanvasText]"
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </span>
      생각하는 중…
    </p>
  )
}
