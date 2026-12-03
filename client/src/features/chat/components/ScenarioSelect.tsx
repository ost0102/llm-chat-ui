import { CHAT_SCENARIOS, type ChatScenario } from '@shared/chat'
import clsx from 'clsx'
import { useId } from 'react'
import { focusRing } from '../../../lib/styles'

const LABELS: Record<ChatScenario, string> = {
  normal: '정상 응답',
  slow: '느린 응답 (글자 간격 300ms)',
  error: '중간에 오류 발생',
  stall: '응답 멈춤 (35초 무응답, 타임아웃)',
}

function isScenario(value: string): value is ChatScenario {
  return (CHAT_SCENARIOS as readonly string[]).includes(value)
}

interface ScenarioSelectProps {
  value: ChatScenario
  onChange: (scenario: ChatScenario) => void
}

// 면접관이 오류·타임아웃 화면을 직접 재현해 볼 수 있게 하는 데모 전용 선택 상자.
export function ScenarioSelect({ value, onChange }: ScenarioSelectProps) {
  const selectId = useId()
  const hintId = useId()

  return (
    <div className="flex w-full flex-col gap-1 sm:w-auto">
      <div className="flex items-center gap-2">
        <label htmlFor={selectId} className="shrink-0 text-sm font-medium whitespace-nowrap text-slate-900">
          데모 시나리오
        </label>
        <select
          id={selectId}
          value={value}
          onChange={(event) => {
            if (isScenario(event.target.value)) onChange(event.target.value)
          }}
          aria-describedby={hintId}
          className={clsx(
            'min-h-11 min-w-0 flex-1 rounded-lg border border-slate-500 bg-white px-2 text-sm text-slate-900 sm:flex-none',
            focusRing,
          )}
        >
          {CHAT_SCENARIOS.map((scenario) => (
            <option key={scenario} value={scenario}>
              {LABELS[scenario]}
            </option>
          ))}
        </select>
      </div>
      <p id={hintId} className="text-xs text-slate-600">
        다음 질문부터 적용됩니다.
      </p>
    </div>
  )
}
