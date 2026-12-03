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
import { ThinkingIndicator } from './ThinkingIndicator'

function toNoticeStatus(status: Message['status']): NoticeStatus | null {
  return status === 'stopped' || status === 'error' || status === 'timeout' ? status : null
}

const STOPPED_DETAIL = '응답 생성을 중단했습니다. 여기까지 받은 내용만 표시됩니다.'
const TRUNCATED_DETAIL = '답변이 길이 제한으로 중간에 끊겼습니다.'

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

  // 피드백은 LiveAnnouncer로 따로 안내하지 않는다. 토글 버튼의 aria-pressed 변화를 스크린리더가 이미
  // "눌림/눌리지 않음"으로 읽어 주므로, 안내를 더하면 NVDA에서 두 번 들렸다.
  const handleFeedback = (feedback: Feedback) => {
    onFeedback(message.id, feedback)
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
      className={clsx('w-full min-w-0 scroll-mt-4 rounded-xl border border-line bg-surface p-4', focusRing)}
    >
      <header id={messageTopDomId(message.id)} className="mb-2 flex items-center gap-2">
        <h3 id={headingId} className="sr-only">
          AI 응답 {index}
        </h3>
        <Badge>AI 생성</Badge>
      </header>

      {/* 첫 글자 전: 생각하는 중. 화면에만 보여 주고 따로 안내하지 않는다(전송 직후 안내 한 번으로 충분). */}
      {isWaiting ? <ThinkingIndicator /> : text !== '' && <MarkdownRenderer content={text} isComplete={isFinished} />}

      {!isFinished && !isWaiting && <StreamingCursor />}

      {noticeStatus && (
        <MessageNotice
          status={noticeStatus}
          detail={noticeStatus === 'stopped' ? STOPPED_DETAIL : (message.error?.message ?? '')}
          onRetry={canRetry ? handleRetry : undefined}
          retryInactive={isBusy}
        />
      )}
      {/* 길이 제한 안내는 화면 출력이 끝난 뒤에 보여 준다. (글자가 아직 나오는 중에 "끊겼다"가 먼저 보이지 않게) */}
      {message.status === 'complete' && message.truncated && isFinished && (
        <MessageNotice status="truncated" detail={TRUNCATED_DETAIL} />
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
