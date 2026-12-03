// 데모 모드의 예시 질문. 클라이언트는 버튼으로 보여 주고, 서버는 같은 id로 준비된 답변을 고른다.
// 질문 문장이 바뀌어도 양쪽이 어긋나지 않도록 한곳에 둔다.

export interface DemoExample {
  id: 'focus' | 'streaming-react' | 'aria-live' | 'wcag-table' | 'streaming-a11y'
  /** 버튼에 보이는 짧은 이름 (접근 가능한 이름이기도 하다) */
  label: string
  /** 누르면 실제로 보내는 질문 */
  question: string
}

export const DEMO_EXAMPLES: readonly DemoExample[] = [
  { id: 'focus', label: '포커스 표시 만들기', question: '키보드 포커스 표시는 어떻게 만들어야 하나요?' },
  { id: 'streaming-react', label: 'React 스트리밍 처리', question: 'React에서 스트리밍 응답은 어떤 순서로 처리하나요?' },
  { id: 'aria-live', label: 'aria-live 값 차이', question: 'aria-live의 polite와 assertive는 어떻게 다른가요?' },
  { id: 'wcag-table', label: 'WCAG 2.2 기준 표', question: '채팅 화면에 적용되는 WCAG 2.2 기준을 표로 정리해 주세요.' },
  {
    id: 'streaming-a11y',
    label: '스트리밍 화면 접근성',
    question: '스트리밍 응답 화면을 접근성 있게 만드는 방법을 자세히 알려 주세요.',
  },
]
