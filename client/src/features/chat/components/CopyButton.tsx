import { Button } from '../../../components/common/Button'
import { CheckIcon, CopyIcon } from '../../../components/common/icons'
import { useCopy, type CopyStatus } from '../useCopy'

const STATUS_TEXT: Record<CopyStatus, string> = {
  idle: '복사',
  copied: '복사됨',
  failed: '복사 실패',
}

interface CopyButtonProps {
  text: string
  /** 무엇을 복사하는지. 접근 가능한 이름 앞에 붙는다 (예: "응답 복사", "css 코드 복사") */
  target: string
  inactive?: boolean
}

// 화면 글자("복사")가 접근 가능한 이름("응답 복사") 안에 그대로 들어 있어야 음성 명령으로도 누를 수 있다. (WCAG 2.5.3)
export function CopyButton({ text, target, inactive }: CopyButtonProps) {
  const { status, copy } = useCopy()

  return (
    <Button variant="ghost" size="sm" inactive={inactive} onClick={() => void copy(text)}>
      {status === 'copied' ? <CheckIcon /> : <CopyIcon />}
      <span>
        <span className="sr-only">{target} </span>
        {STATUS_TEXT[status]}
      </span>
    </Button>
  )
}
