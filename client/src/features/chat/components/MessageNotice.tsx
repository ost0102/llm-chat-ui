import clsx from 'clsx'
import { Button } from '../../../components/common/Button'
import { RefreshIcon } from '../../../components/common/icons'
import type { Message } from '../types'

// truncated는 메시지 상태가 아니라 "완료됐지만 길이 제한으로 끊김"을 나타낸다.
export type NoticeStatus = Extract<Message['status'], 'stopped' | 'error' | 'timeout'> | 'truncated'

// 색만으로 구분하지 않도록 항상 제목 글자("중단됨" 등)를 함께 보여 준다. (WCAG 1.4.1)
const notices: Record<NoticeStatus, { title: string; className: string }> = {
  stopped: { title: '중단됨', className: 'border-notice-neutral-line bg-notice-neutral text-on-notice-neutral' },
  error: { title: '오류', className: 'border-notice-error-line bg-notice-error text-on-notice-error' },
  timeout: { title: '시간 초과', className: 'border-notice-warning-line bg-notice-warning text-on-notice-warning' },
  truncated: { title: '길이 제한', className: 'border-notice-info-line bg-notice-info text-on-notice-info' },
}

/**
 * 중단·오류·타임아웃·길이 제한 안내. role="alert"를 쓰지 않는 이유: 같은 내용을 LiveAnnouncer가 이미 알리므로
 * 여기까지 live region이면 두 번 읽힌다. 이 문단은 나중에 목록을 다시 읽을 때 확인하는 용도다.
 */
interface MessageNoticeProps {
  status: NoticeStatus
  detail: string
  /** 있으면 "다시 시도" 버튼을 보여 준다 */
  onRetry?: () => void
  retryInactive?: boolean
}

export function MessageNotice({ status, detail, onRetry, retryInactive }: MessageNoticeProps) {
  const { title, className } = notices[status]
  return (
    <div
      className={clsx('mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm', className)}
    >
      <p>
        <span className="font-semibold">{title}:</span> {detail}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" inactive={retryInactive} onClick={onRetry}>
          <RefreshIcon />
          다시 시도
        </Button>
      )}
    </div>
  )
}
