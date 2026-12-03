import { useId } from 'react'
import type { Message } from '../types'

export function UserMessage({ message, index }: { message: Message; index: number }) {
  const headingId = useId()

  return (
    <article aria-labelledby={headingId} className="ml-auto max-w-[85%] rounded-xl bg-bubble px-4 py-3">
      <h3 id={headingId} className="sr-only">
        질문 {index}
      </h3>
      {/* 사용자가 입력한 줄바꿈을 그대로 보여 준다. 마크다운으로 해석하지 않는다. */}
      <p className="whitespace-pre-wrap break-words leading-7 text-on-bubble">{message.content}</p>
    </article>
  )
}
