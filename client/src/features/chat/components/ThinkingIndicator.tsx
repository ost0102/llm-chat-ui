import { useElapsedSeconds } from '../../../hooks/useElapsedSeconds'

/**
 * 첫 글자가 오기 전의 "생각하는 중 · N초" 표시.
 * - 전송하는 순간 나타나고(빈 AI 메시지가 만들어질 때), 첫 글자·중단·오류·시간 초과로 사라진다.
 *   경과 시간 타이머는 이 컴포넌트와 함께 사라지므로 따로 정리할 곳이 없다.
 * - 서버의 생각 중 신호(5초 간격)가 아니라 클라이언트에서 1초마다 센다. 신호 값을 쓰면 5초씩 튀어 멈춘 것처럼 보인다.
 * - live region이 아니다(상위에도 없다). 숫자가 1초마다 바뀌어도 스크린리더는 읽지 않고,
 *   사용자가 직접 이 위치로 이동했을 때만 "생각하는 중 · 12초"를 듣는다.
 * - 점 애니메이션은 장식이라 스크린리더에서 숨기고, 동작 줄이기 설정이면 멈춘다.
 */
export function ThinkingIndicator() {
  const seconds = useElapsedSeconds()

  return (
    <p className="flex items-center gap-2 text-sm text-fg-muted">
      <span aria-hidden="true" className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="size-1.5 animate-bounce rounded-full bg-fg-subtle motion-reduce:animate-none forced-colors:bg-[CanvasText]"
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </span>
      {/* 한 덩어리의 글자로 둔다. 숫자를 따로 감싸면 "생각하는 중 · 8초"가 화면 낭독·검색에서 끊겨 읽힌다.
          tabular-nums: 고정폭 숫자라 자릿값이 바뀌어도 글자 폭이 흔들리지 않는다. */}
      <span className="tabular-nums">{seconds === 0 ? '생각하는 중…' : `생각하는 중 · ${seconds}초`}</span>
    </p>
  )
}
