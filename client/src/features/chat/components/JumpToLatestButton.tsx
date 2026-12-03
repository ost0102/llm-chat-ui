import { Button } from '../../../components/common/Button'
import { IconButton } from '../../../components/common/IconButton'
import { ArrowDownIcon } from '../../../components/common/icons'

interface JumpToLatestButtonProps {
  onClick: () => void
  /** 입력창 줄에 들어가는 아이콘 버튼 형태 (낮은 화면용). 이름은 sr-only로 같다. */
  compact?: boolean
}

export function JumpToLatestButton({ onClick, compact = false }: JumpToLatestButtonProps) {
  if (compact) {
    return <IconButton variant="secondary" icon={<ArrowDownIcon />} label="최신 응답으로 이동" onClick={onClick} />
  }
  return (
    <Button variant="secondary" size="sm" onClick={onClick} className="shadow-md">
      <ArrowDownIcon />
      최신 응답으로 이동
    </Button>
  )
}
