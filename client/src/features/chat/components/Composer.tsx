import clsx from 'clsx'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { IconButton } from '../../../components/common/IconButton'
import { SendIcon, StopIcon } from '../../../components/common/icons'
import { focusRing } from '../../../lib/styles'

export const COMPOSER_INPUT_ID = 'chat-input'

interface ComposerProps {
  isBusy: boolean
  /** 전송을 시작했으면 true. useChat.send를 그대로 넘긴다. */
  onSend: (content: string) => boolean
  onStop: () => void
  /** 입력창 줄에 함께 놓을 버튼 (낮은 화면의 "최신 응답으로 이동") */
  extraAction?: ReactNode
  /** 입력창 설명에 함께 연결할 요소 id (예: 데모 모드 안내) */
  describedBy?: string
}

export function Composer({ isBusy, onSend, onStop, extraAction, describedBy }: ComposerProps) {
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const stopHadFocusRef = useRef(false)
  const hintId = useId()

  const canSend = !isBusy && value.trim() !== ''

  // 중단 버튼은 응답이 끝나면 사라진다. 그 버튼에 포커스가 있었다면 body로 떨어지지 않게 입력창으로 옮긴다.
  useEffect(() => {
    if (isBusy || !stopHadFocusRef.current) return
    stopHadFocusRef.current = false
    if (document.activeElement === null || document.activeElement === document.body) inputRef.current?.focus()
  }, [isBusy])

  // 버튼이 aria-disabled여도 Enter 키 경로가 따로 있으므로, 실제 전송 직전에 한 번 더 막는다.
  const submit = () => {
    if (!canSend) return
    if (onSend(value)) setValue('')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return
    // 한글 조합 중의 Enter는 글자를 확정하는 키다. 이때 보내면 마지막 글자가 빠지거나 두 번 전송된다.
    // keyCode 229는 isComposing을 지원하지 않는 일부 브라우저(Safari)의 조합 중 신호.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    submit()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-1.5">
      <label htmlFor={COMPOSER_INPUT_ID} className="sr-only">
        메시지 입력
      </label>
      <div className="flex items-end gap-2">
        <textarea
          ref={inputRef}
          id={COMPOSER_INPUT_ID}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-describedby={describedBy ? `${describedBy} ${hintId}` : hintId}
          placeholder="질문을 입력하세요"
          rows={2}
          className={clsx(
            // field-sizing-content: 입력한 줄 수만큼 높이가 늘어난다(지원 안 하는 브라우저는 rows=2 고정).
            'field-sizing-content max-h-40 min-h-12 min-w-0 flex-1 resize-none rounded-lg border border-slate-500 bg-white px-3 py-2.5 text-slate-900 placeholder:text-slate-500',
            focusRing,
          )}
        />
        {extraAction}
        {isBusy && (
          <IconButton
            variant="secondary"
            icon={<StopIcon />}
            label="응답 중단"
            labelVisibility="responsive"
            onClick={onStop}
            onFocus={() => {
              stopHadFocusRef.current = true
            }}
            onBlur={(event) => {
              // 버튼이 DOM에서 사라질 때의 blur는 relatedTarget이 없다. 그 경우는 포커스를 옮겨야 하므로 기록을 지우지 않는다.
              if (event.relatedTarget) stopHadFocusRef.current = false
            }}
          />
        )}
        <IconButton type="submit" icon={<SendIcon />} label="보내기" labelVisibility="responsive" inactive={!canSend} />
      </div>
      {/* 낮은 화면에서는 화면에서만 숨긴다. aria-describedby 설명으로는 계속 읽힌다. */}
      <p id={hintId} className="text-xs text-slate-600 short:sr-only">
        Enter로 보내기, Shift+Enter로 줄바꿈
      </p>
    </form>
  )
}
