import { DEMO_EXAMPLES } from '@shared/demo'
import clsx from 'clsx'
import { useRef, useState } from 'react'
import { Button } from '../../../components/common/Button'
import { focusRing } from '../../../lib/styles'

interface ExampleQuestionsProps {
  hasMessages: boolean
  isBusy: boolean
  /** 질문을 보낸다. 전송을 시작했으면 true (ChatPage의 handleSend) */
  onPick: (question: string) => boolean
}

/**
 * 데모 모드의 예시 질문. 누르면 그 질문이 바로 전송되고, 준비된 답이 정확히 나온다.
 *
 * 접근성 설계
 * - 기본 <details>/<summary>로 펼치고 접는다. 키보드(Enter·Space)와 "펼쳐짐/접힘" 안내를 브라우저가 제공한다.
 * - 대화 전에는 펼쳐 두고, 대화가 시작되면 한 번 접는다. 완전히 숨기지 않는 이유: 데모에서는 직접 입력하면
 *   대부분 안내 답변이 나오므로, 다음 예시를 계속 고를 수 있어야 한다.
 * - 대화 목록(스크롤 영역)의 맨 아래, 입력창 바로 위에 둔다. 고정 영역에 두면 400% 확대에서 대화 영역이 줄어든다.
 * - 응답 중에는 버튼을 숨기지 않고 aria-disabled로만 바꾼다. (포커스가 사라지지 않게)
 */
export function ExampleQuestions({ hasMessages, isBusy, onPick }: ExampleQuestionsProps) {
  const [open, setOpen] = useState(!hasMessages)
  const summaryRef = useRef<HTMLElement>(null)

  // 대화가 시작되는 순간 한 번 접는다. (렌더 중 이전 값과 비교하는 React 공식 패턴)
  const [prevHasMessages, setPrevHasMessages] = useState(hasMessages)
  if (hasMessages !== prevHasMessages) {
    setPrevHasMessages(hasMessages)
    if (hasMessages) setOpen(false)
  }

  const pick = (question: string) => {
    const started = onPick(question)
    // 첫 질문이면 목록이 접혀 누른 버튼이 사라진다. 포커스가 문서 처음으로 떨어지지 않게 접기 버튼으로 옮긴다.
    if (started && !hasMessages) summaryRef.current?.focus()
  }

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="mt-6 rounded-xl border border-line bg-surface"
    >
      <summary
        ref={summaryRef}
        className={clsx('min-h-11 cursor-pointer rounded-xl px-3 py-2.5 text-sm font-semibold text-fg hover:bg-hover', focusRing)}
      >
        예시 질문 {DEMO_EXAMPLES.length}개
      </summary>
      <ul aria-label="예시 질문" className="flex flex-wrap gap-2 px-3 pb-3">
        {DEMO_EXAMPLES.map((example) => (
          <li key={example.id}>
            <Button variant="secondary" size="sm" inactive={isBusy} onClick={() => pick(example.question)}>
              {example.label}
            </Button>
          </li>
        ))}
      </ul>
    </details>
  )
}
