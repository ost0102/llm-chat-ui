import clsx from 'clsx'
import { useCallback, useId, type ReactNode } from 'react'
import { useOverflow } from '../../../hooks/useOverflow'
import { focusRingInset } from '../../../lib/styles'
import type { Feedback, Message } from '../types'
import { AssistantMessage } from './AssistantMessage'
import { UserMessage } from './UserMessage'

interface ChatLogProps {
  messages: Message[]
  isBusy: boolean
  /** 자동 스크롤(useStickToBottom)이 관찰할 스크롤 컨테이너 ref */
  scrollRef: (element: HTMLElement | null) => void
  onRegenerate: () => boolean
  onFeedback: (messageId: string, feedback: Feedback) => boolean
  onFinished: (messageId: string) => void
  /** 목록 맨 위에 붙는 내용 (낮은 화면에서 머리글에 들어가지 못한 테마 전환) */
  header?: ReactNode
  /** 목록 맨 아래(입력창 바로 위)에 붙는 내용. 빈 상태와 대화 중 모두 같은 위치라 상태가 유지된다. */
  footer?: ReactNode
  className?: string
}

/**
 * 대화 목록. live region이 아니다(스트리밍 중 글자마다 읽히지 않게). 안내는 LiveAnnouncer가 맡는다.
 * 이 영역이 세로 스크롤 컨테이너라 입력창과 겹치지 않는다. sticky 입력창을 쓰면 포커스된 요소가
 * 입력창 뒤에 가려질 수 있다. (WCAG 2.2 2.4.11)
 */
export function ChatLog({
  messages,
  isBusy,
  scrollRef,
  onRegenerate,
  onFeedback,
  onFinished,
  header,
  footer,
  className,
}: ChatLogProps) {
  const headingId = useId()
  const { ref: overflowRef, isOverflowing } = useOverflow<HTMLElement>('y')
  // 두 훅이 같은 요소를 봐야 한다. 매 렌더 새 함수를 만들면 ref가 null→요소로 계속 다시 연결되므로 고정한다.
  const setRefs = useCallback(
    (element: HTMLElement | null) => {
      overflowRef(element)
      scrollRef(element)
    },
    [overflowRef, scrollRef],
  )

  // 메시지 제목 번호: "질문 1", "AI 응답 1"…  제목 목록(NVDA Insert+F7)에서 대화 흐름이 보이게 한다.
  let userCount = 0
  let assistantCount = 0
  const lastIndex = messages.length - 1

  return (
    <section
      ref={setRefs}
      aria-labelledby={headingId}
      // section에 이름이 있으면 region 랜드마크가 된다. 스크롤이 생기면 키보드로 스크롤할 수 있게 포커스를 받는다.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 스크롤 컨테이너의 키보드 접근(WCAG 2.1.1)
      tabIndex={isOverflowing ? 0 : undefined}
      // relative: 안쪽 sr-only 요소(메시지 제목, 복사 버튼의 숨김 텍스트)는 position:absolute라서,
      // 이 스크롤 컨테이너가 기준점이 아니면 목록 밖으로 벗어나 페이지 전체에 빈 세로 스크롤을 만든다.
      // (응답 1개에서 400% 544px, 375px 116px 재현)
      className={clsx('relative overflow-y-auto', isOverflowing && focusRingInset, className)}
    >
      <h2 id={headingId} className="sr-only">
        대화 내용
      </h2>
      {header && <div className="mb-4">{header}</div>}
      {messages.length === 0 ? (
        <p className="py-10 text-center text-fg-muted">아래 예시 질문을 누르거나 직접 질문을 입력해 대화를 시작하세요.</p>
      ) : (
        <ol className="flex flex-col gap-6">
          {messages.map((message, i) => (
            <li key={message.id} className="flex">
              {message.role === 'user' ? (
                <UserMessage message={message} index={++userCount} />
              ) : (
                <AssistantMessage
                  message={message}
                  index={++assistantCount}
                  isLast={i === lastIndex}
                  isBusy={isBusy}
                  onRegenerate={onRegenerate}
                  onFeedback={onFeedback}
                  onFinished={onFinished}
                />
              )}
            </li>
          ))}
        </ol>
      )}
      {footer}
    </section>
  )
}
