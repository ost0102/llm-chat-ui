import type { ChatScenario } from '@shared/chat'
import clsx from 'clsx'
import { useState } from 'react'
import { Badge } from '../../../components/common/Badge'
import { useAnnouncer } from '../../announcer/AnnouncerContext'
import { useChat } from '../useChat'
import { ChatLog } from './ChatLog'
import { COMPOSER_INPUT_ID, Composer } from './Composer'
import { ScenarioSelect } from './ScenarioSelect'

export function ChatPage() {
  const [scenario, setScenario] = useState<ChatScenario>('normal')
  const chat = useChat({ scenario })
  const announce = useAnnouncer()

  const handleSend = (content: string) => {
    const started = chat.send(content)
    if (started) announce('응답을 생성하고 있습니다.')
    return started
  }

  return (
    // 화면 높이를 고정하고 대화 목록만 스크롤한다. 입력창은 항상 아래에 보이고 내용과 겹치지 않는다.
    <div className="mx-auto flex h-dvh max-w-3xl flex-col bg-white text-slate-900">
      <a
        href={`#${COMPOSER_INPUT_ID}`}
        className={clsx(
          'sr-only rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white',
          'focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700',
        )}
      >
        메시지 입력으로 건너뛰기
      </a>

      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-bold">AI 채팅</h1>
          <Badge tone="slate">데모 모드</Badge>
        </div>
        <ScenarioSelect value={scenario} onChange={setScenario} />
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <ChatLog messages={chat.messages} className="min-h-0 flex-1 px-4 py-6" />
        <div className="border-t border-slate-200 px-4 pt-3 pb-4">
          <Composer isBusy={chat.isBusy} onSend={handleSend} onStop={chat.stop} />
        </div>
      </main>
    </div>
  )
}
