import { Button } from '../../../components/common/Button'
import { ArrowDownIcon } from '../../../components/common/icons'

export function JumpToLatestButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" size="sm" onClick={onClick} className="shadow-md">
      <ArrowDownIcon />
      최신 응답으로 이동
    </Button>
  )
}
