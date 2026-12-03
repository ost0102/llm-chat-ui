import { Button } from '../../../components/common/Button'
import { RefreshIcon } from '../../../components/common/icons'
import type { Feedback, Message } from '../types'
import { CopyButton } from './CopyButton'
import { FeedbackButtons } from './FeedbackButtons'

interface MessageActionsProps {
  message: Message
  /** 화면 출력이 끝났는지 (useTypewriter) */
  isFinished: boolean
  showRegenerate: boolean
  isBusy: boolean
  onRegenerate: () => void
  onFeedback: (feedback: Feedback) => void
}

export function MessageActions({
  message,
  isFinished,
  showRegenerate,
  isBusy,
  onRegenerate,
  onFeedback,
}: MessageActionsProps) {
  const showCopy = message.content !== ''
  // 피드백은 끝까지 받은 응답에만 받는다 (리듀서도 complete가 아니면 무시한다).
  const showFeedback = message.status === 'complete' && isFinished
  if (!showCopy && !showRegenerate && !showFeedback) return null

  return (
    <div role="group" aria-label="응답 도구" className="mt-3 flex flex-wrap items-center gap-1">
      {showCopy && <CopyButton text={message.content} target="응답" inactive={!isFinished} />}
      {showRegenerate && (
        // 응답 중에도 언마운트하지 않고 aria-disabled로만 바꾼다. 누른 뒤 포커스가 이 버튼에 그대로 남게 하기 위해서다.
        <Button variant="ghost" size="sm" inactive={isBusy} onClick={onRegenerate}>
          <RefreshIcon />
          다시 생성
        </Button>
      )}
      {showFeedback && <FeedbackButtons value={message.feedback} onChange={onFeedback} />}
    </div>
  )
}
