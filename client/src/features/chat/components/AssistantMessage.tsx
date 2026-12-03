import clsx from 'clsx'
import { useEffect, useId, useRef } from 'react'
import { Badge } from '../../../components/common/Badge'
import { focusRing } from '../../../lib/styles'
import { useAnnouncer } from '../../announcer/AnnouncerContext'
import { describeCompletion } from '../announcements'
import { messageDomId, messageTopDomId } from '../domIds'
import type { Feedback, Message } from '../types'
import { useTypewriter } from '../useTypewriter'
import { MarkdownRenderer } from './MarkdownRenderer'
import { MessageActions } from './MessageActions'
import { MessageNotice, type NoticeStatus } from './MessageNotice'
import { StreamingCursor } from './StreamingCursor'

function toNoticeStatus(status: Message['status']): NoticeStatus | null {
  return status === 'stopped' || status === 'error' || status === 'timeout' ? status : null
}

const STOPPED_DETAIL = '응답 생성을 중단했습니다. 여기까지 받은 내용만 표시됩니다.'
const FEEDBACK_NAME: Record<Feedback, string> = { up: '좋아요', down: '싫어요' }

interface AssistantMessageProps {
  message: Message
  index: number
  /** 마지막 메시지인지. 다시 생성·다시 시도는 마지막 응답에만 있다. */
  isLast: boolean
  isBusy: boolean
  onRegenerate: () => boolean
  onFeedback: (messageId: string, feedback: Feedback) => boolean
  /** 실시간으로 받은 응답의 화면 출력이 끝났을 때 */
  onFinished?: (messageId: string) => void
}

export function AssistantMessage({
  message,
  index,
  isLast,
  isBusy,
  onRegenerate,
  onFeedback,
  onFinished,
}: AssistantMessageProps) {
  const headingId = useId()
  const articleRef = useRef<HTMLElement>(null)
  const announce = useAnnouncer()
  const isStreaming = message.status === 'streaming'
  const noticeStatus = toNoticeStatus(message.status)

  // 중단·오류·타임아웃이면 남은 글자를 애니메이션 없이 바로 보여 준다.
  const { text, isFinished } = useTypewriter(message.content, {
    isComplete: !isStreaming,
    skipAnimation: noticeStatus !== null,
  })

  // 이 화면에서 실시간으로 받은 응답만 완료 안내를 한다. (이미 끝난 메시지가 다시 마운트될 때 읽히지 않게)
  const pendingAnnouncementRef = useRef(isStreaming)
  useEffect(() => {
    if (isStreaming) pendingAnnouncementRef.current = true
  }, [isStreaming])

  // 완료 안내는 서버의 done이 아니라 화면 출력이 끝난 시점(isFinished)에 한다.
  // done 시점에 읽기 시작하면 화면에는 아직 글자가 나오는 중이라, 보이는 것과 들리는 것이 어긋난다.
  useEffect(() => {
    if (!isFinished || !pendingAnnouncementRef.current) return
    pendingAnnouncementRef.current = false
    const { text: spoken, politeness } = describeCompletion(message)
    if (spoken) announce(spoken, politeness)
    onFinished?.(message.id)
  }, [isFinished, message, announce, onFinished])

  const canRetry = isLast && (message.status === 'error' || message.status === 'timeout')

  // "다시 시도"를 누르면 안내 상자(와 버튼)가 사라지므로, 포커스를 메시지 자체로 옮긴다.
  const handleRetry = () => {
    if (onRegenerate()) articleRef.current?.focus()
  }

  const handleFeedback = (feedback: Feedback) => {
    const removing = message.feedback === feedback
    if (!onFeedback(message.id, feedback)) return
    announce(`${FEEDBACK_NAME[feedback]}를 ${removing ? '취소했습니다' : '표시했습니다'}.`)
  }

  const isWaiting = isStreaming && message.content === ''

  return (
    // tabIndex=-1: Tab 순서에는 넣지 않고, "최신 응답으로 이동"·"다시 시도"에서 프로그램으로 포커스를 줄 때만 쓴다.
    // aria-busy는 isFinished 기준: 출력 중에는 스크린리더가 바뀌는 내용을 읽지 않도록 한다.
    <article
      ref={articleRef}
      id={messageDomId(message.id)}
      tabIndex={-1}
      aria-labelledby={headingId}
      aria-busy={!isFinished}
      className={clsx('w-full min-w-0 scroll-mt-4 rounded-lg', focusRing)}
    >
      <header id={messageTopDomId(message.id)} className="mb-2 flex items-center gap-2">
        <h3 id={headingId} className="sr-only">
          AI 응답 {index}
        </h3>
        <Badge>AI 생성</Badge>
      </header>

      {isWaiting ? (
        <p className="text-sm text-slate-600">응답을 기다리는 중…</p>
      ) : (
        text !== '' && <MarkdownRenderer content={text} />
      )}

      {!isFinished && <StreamingCursor />}

      {noticeStatus && (
        <MessageNotice
          status={noticeStatus}
          detail={noticeStatus === 'stopped' ? STOPPED_DETAIL : (message.error?.message ?? '')}
          onRetry={canRetry ? handleRetry : undefined}
          retryInactive={isBusy}
        />
      )}

      <MessageActions
        message={message}
        isFinished={isFinished}
        // 오류·타임아웃이면 안내 상자의 "다시 시도"가 같은 일을 하므로 중복해서 보여 주지 않는다.
        showRegenerate={isLast && !canRetry}
        isBusy={isBusy}
        onRegenerate={onRegenerate}
        onFeedback={handleFeedback}
      />
    </article>
  )
}
