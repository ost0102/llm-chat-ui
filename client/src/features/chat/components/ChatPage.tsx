import type { ChatScenario } from '@shared/chat'
import clsx from 'clsx'
import { useCallback, useState } from 'react'
import { Badge } from '../../../components/common/Badge'
import { useIsInView } from '../../../hooks/useIsInView'
import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { useAnnouncer } from '../../announcer/AnnouncerContext'
import { messageDomId, messageTopDomId } from '../domIds'
import { shouldShowJumpButton } from '../jumpToLatest'
import { useChat } from '../useChat'
import { usePrefersReducedMotion } from '../usePrefersReducedMotion'
import { useStickToBottom } from '../useStickToBottom'
import { ChatLog } from './ChatLog'
import { COMPOSER_INPUT_ID, Composer } from './Composer'
import { ExampleQuestions } from './ExampleQuestions'
import { JumpToLatestButton } from './JumpToLatestButton'
import { ScenarioSelect } from './ScenarioSelect'
import { ThemeSwitcher } from '../../theme/ThemeSwitcher'
import { useTheme } from '../../theme/useTheme'

const DEMO_NOTICE_ID = 'demo-notice'
const DEMO_NOTICE = '실제 AI 대신 미리 준비된 답변을 보여 줍니다.'

export function ChatPage() {
  const [scenario, setScenario] = useState<ChatScenario>('normal')
  const chat = useChat({ scenario })
  const announce = useAnnouncer()
  const stick = useStickToBottom<HTMLElement>()
  const prefersReducedMotion = usePrefersReducedMotion()
  const theme = useTheme()
  // index.css의 short 변형과 같은 기준. 400% 확대처럼 낮은 화면에서는 테마 전환이 머리글 한 줄에 들어가지 않는다
  // (320px 폭에서 79px 넘침 측정). 숨기지 않고 대화 목록 맨 위로 옮긴다. 라디오 그룹은 한 곳에만 렌더링한다.
  // 첫 화면에서는 자동 스크롤로 목록 아래쪽(예시 질문)이 보이고 테마 전환은 위로 밀려 있는데, 의도한 것이다:
  // 보이는 공간이 좁을 때는 핵심 기능인 예시 질문을 먼저 보여 주고, 기본값이 "시스템"이라 대부분 바꿀 필요가 없는
  // 테마 전환은 Tab 순서(머리글 → 대화 내용 영역 → 테마 전환)나 위로 스크롤해서 쓰게 한다.
  const isShort = useMediaQuery('(max-height: 30rem)')
  const themeSwitcher = <ThemeSwitcher preference={theme.preference} onChange={theme.setPreference} />

  // 화면 출력까지 끝난 최신 응답의 id (긴 응답이 끝났을 때 이동 버튼을 보여 주기 위해)
  const [finishedId, setFinishedId] = useState<string | null>(null)
  const latest = chat.messages.findLast((m) => m.role === 'assistant')
  const latestTopVisible = useIsInView(latest ? messageTopDomId(latest.id) : null, stick.element)
  const showJump =
    latest !== undefined &&
    shouldShowJumpButton({ latestTopVisible, isPinned: stick.isPinned, latestFinished: finishedId === latest.id })

  const { send, regenerate, setFeedback } = chat
  const { scrollToBottom } = stick

  const handleSend = (content: string) => {
    const started = send(content)
    if (started) {
      setFinishedId(null)
      // 질문을 보내면 읽던 위치와 상관없이 새 대화를 따라간다.
      scrollToBottom()
      announce('응답을 생성하고 있습니다.')
    }
    return started
  }

  const handleRegenerate = useCallback(() => {
    const started = regenerate()
    if (started) {
      setFinishedId(null)
      announce('응답을 다시 생성하고 있습니다.')
    }
    return started
  }, [regenerate, announce])

  const handleFinished = useCallback((messageId: string) => setFinishedId(messageId), [])

  // 응답의 처음부터 읽을 수 있게 article 시작 위치로 스크롤하고 포커스를 옮긴다.
  // 포커스 이동에 따른 기본 스크롤은 막고(preventScroll) 위치는 scrollIntoView로 정한다.
  const handleJump = () => {
    if (!latest) return
    const article = document.getElementById(messageDomId(latest.id))
    article?.focus({ preventScroll: true })
    article?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion ? 'auto' : 'smooth' })
  }

  return (
    // 화면 높이를 고정하고 대화 목록만 스크롤한다. 입력창은 항상 아래에 보이고 내용과 겹치지 않는다.
    <div className="mx-auto flex h-dvh max-w-3xl flex-col bg-canvas text-fg">
      <a
        href={`#${COMPOSER_INPUT_ID}`}
        className={clsx(
          'sr-only rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent',
          'focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        )}
      >
        메시지 입력으로 건너뛰기
      </a>

      {/* short(화면 높이 30rem 이하): 머리글을 한 줄로 줄여 대화 영역을 확보한다. (400% 확대에서 48px → 측정 결과는 보고서 참고) */}
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface px-4 py-3 short:flex-nowrap short:items-center short:py-1.5">
        {/* md 이상(앱 열이 최대 폭 768px에 닿는 크기)에서는 제목 영역이 남는 폭에 맞춰 줄어들어 데모 설명이 접히고,
            시나리오 선택·테마 전환과 한 줄에 들어간다. basis-0 + min-w-min: 줄바꿈 판단은 최소 폭(제목 한 줄)으로 하고
            남는 폭을 차지한다. 글꼴 차이로 그래도 모자라면 가로로 넘치지 않고 지금처럼 두 줄이 된다. */}
        <div className="min-w-0 shrink-0 md:min-w-min md:flex-1 md:basis-0">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold">AI 채팅</h1>
            <span className="short:sr-only">
              <Badge tone="neutral">데모 모드</Badge>
            </span>
          </div>
          {/* 데모라는 사실을 화면 처음에 밝힌다. 머리글 바로 다음이라 스크린리더로 위에서부터 읽어도 처음에 들리고,
              건너뛰기 링크로 입력창에 바로 간 사용자도 입력창 설명(aria-describedby)으로 듣는다. */}
          <p id={DEMO_NOTICE_ID} className="mt-0.5 text-xs break-keep text-fg-muted short:sr-only">
            {DEMO_NOTICE}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-3 short:min-w-0 short:flex-1">
          <ScenarioSelect value={scenario} onChange={setScenario} />
          {!isShort && themeSwitcher}
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <ChatLog
          messages={chat.messages}
          isBusy={chat.isBusy}
          scrollRef={stick.ref}
          onRegenerate={handleRegenerate}
          onFeedback={setFeedback}
          onFinished={handleFinished}
          header={isShort ? themeSwitcher : undefined}
          footer={<ExampleQuestions hasMessages={chat.messages.length > 0} isBusy={chat.isBusy} onPick={handleSend} />}
          className="min-h-0 flex-1 px-4 py-6 short:py-3"
        />
        {/* 목록 위에 띄우지 않고 목록과 입력창 사이에 둔다. 띄우면 아래에 있는 작은 버튼(좋아요 등)에
            포커스가 갔을 때 이 버튼에 거의 다 가려졌다(375px에서 99% 재현, WCAG 2.2 2.4.11).
            DOM 순서도 목록 다음·입력창 앞이라 Tab 순서가 자연스럽고, 나타날 때 포커스를 빼앗지 않는다.
            낮은 화면(short)에서는 이 줄(44px)을 숨기고 입력창 줄의 아이콘 버튼으로 바꿔 대화 영역을 지킨다.
            숨긴 쪽은 display:none이라 포커스 순서·접근성 트리에서도 빠져, 같은 이름의 버튼은 항상 하나다. */}
        {showJump && (
          <div className="flex justify-center px-4 pb-2 short:hidden">
            <JumpToLatestButton onClick={handleJump} />
          </div>
        )}
        <div className="border-t border-line bg-surface px-4 pt-3 pb-4 short:py-2">
          <Composer
            isBusy={chat.isBusy}
            onSend={handleSend}
            onStop={chat.stop}
            describedBy={DEMO_NOTICE_ID}
            extraAction={
              showJump && (
                // Button의 inline-flex와 충돌하지 않도록 래퍼에서 표시 여부를 정한다. (contents: 래퍼 상자 없이 버튼만 배치)
                <span className="hidden short:contents">
                  <JumpToLatestButton compact onClick={handleJump} />
                </span>
              )
            }
          />
        </div>
      </main>
    </div>
  )
}
