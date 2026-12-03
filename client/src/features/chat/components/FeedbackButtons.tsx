import { IconButton } from '../../../components/common/IconButton'
import { ThumbIcon } from '../../../components/common/icons'
import type { Feedback } from '../types'

interface FeedbackButtonsProps {
  value: Feedback | null
  onChange: (feedback: Feedback) => void
}

/**
 * 좋아요/싫어요 토글 버튼. 상태는 aria-pressed로만 전달하고 이름("좋아요")은 바꾸지 않는다.
 * 이름까지 "좋아요 취소"로 바꾸면 스크린리더가 "좋아요 취소, 눌림"처럼 상태를 두 번 말하게 된다.
 */
export function FeedbackButtons({ value, onChange }: FeedbackButtonsProps) {
  return (
    <div role="group" aria-label="응답 평가" className="flex gap-1">
      <IconButton
        variant="ghost"
        size="sm"
        aria-pressed={value === 'up'}
        icon={<ThumbIcon direction="up" filled={value === 'up'} />}
        label="좋아요"
        onClick={() => onChange('up')}
      />
      <IconButton
        variant="ghost"
        size="sm"
        aria-pressed={value === 'down'}
        icon={<ThumbIcon direction="down" filled={value === 'down'} />}
        label="싫어요"
        onClick={() => onChange('down')}
      />
    </div>
  )
}
