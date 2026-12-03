import clsx from 'clsx'
import { useId } from 'react'
import { useOverflow } from '../../../hooks/useOverflow'
import { focusRingInset } from '../../../lib/styles'
import type { Message } from '../types'
import { AssistantMessage } from './AssistantMessage'
import { UserMessage } from './UserMessage'

/**
 * 대화 목록. live region이 아니다(스트리밍 중 글자마다 읽히지 않게). 안내는 LiveAnnouncer가 맡는다.
 * 이 영역이 세로 스크롤 컨테이너라 입력창과 겹치지 않는다. sticky 입력창을 쓰면 포커스된 요소가
 * 입력창 뒤에 가려질 수 있다. (WCAG 2.2 2.4.11)
 */
export function ChatLog({ messages, className }: { messages: Message[]; className?: string }) {
  const headingId = useId()
  const { ref, isOverflowing } = useOverflow<HTMLElement>('y')

  // 메시지 제목 번호: "질문 1", "AI 응답 1"…  제목 목록(NVDA Insert+F7)에서 대화 흐름이 보이게 한다.
  let userCount = 0
  let assistantCount = 0

  return (
    <section
      ref={ref}
      aria-labelledby={headingId}
      // section에 이름이 있으면 region 랜드마크가 된다. 스크롤이 생기면 키보드로 스크롤할 수 있게 포커스를 받는다.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 스크롤 컨테이너의 키보드 접근(WCAG 2.1.1)
      tabIndex={isOverflowing ? 0 : undefined}
      className={clsx('overflow-y-auto', isOverflowing && focusRingInset, className)}
    >
      <h2 id={headingId} className="sr-only">
        대화 내용
      </h2>
      {messages.length === 0 ? (
        <p className="py-10 text-center text-slate-600">질문을 입력해 대화를 시작하세요.</p>
      ) : (
        <ol className="flex flex-col gap-6">
          {messages.map((message) => (
            <li key={message.id} className="flex">
              {message.role === 'user' ? (
                <UserMessage message={message} index={++userCount} />
              ) : (
                <AssistantMessage message={message} index={++assistantCount} />
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
