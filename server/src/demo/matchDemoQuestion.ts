import { DEMO_EXAMPLES, type DemoExample } from '../../../shared/demo.js'
import { MOCK_RESPONSES } from './mockResponses.js'

type ExampleId = DemoExample['id']

// 예시 질문 → 준비된 답변. 순서는 mockResponses.ts와 같다.
const RESPONSE_BY_ID: Record<ExampleId, string> = {
  focus: MOCK_RESPONSES[0]!,
  'streaming-react': MOCK_RESPONSES[1]!,
  'aria-live': MOCK_RESPONSES[2]!,
  'wcag-table': MOCK_RESPONSES[3]!,
  'streaming-a11y': MOCK_RESPONSES[4]!,
}

/**
 * 직접 입력한 질문을 고르는 키워드. (소문자로 비교한다)
 * 2점: 그 답에만 해당하는 구체적인 말 / 1점: 여러 답에 걸칠 수 있는 일반적인 말.
 * 한 글자 키워드는 쓰지 않는다. 예: "표"는 "포커스 표시"에도 걸린다.
 */
const KEYWORDS: Record<ExampleId, Readonly<Record<string, number>>> = {
  focus: { 포커스: 2, focus: 2, outline: 2, 아웃라인: 2, 키보드: 1, 테두리: 1 },
  'streaming-react': { react: 2, 리액트: 2, fetch: 2, readablestream: 2, textdecoder: 2, 청크: 2, 스트리밍: 1, 파싱: 1, 처리: 1 },
  'aria-live': { 'aria-live': 2, 'live region': 2, '라이브 리전': 2, polite: 2, assertive: 2, '상태 메시지': 1, 스크린리더: 1 },
  'wcag-table': { wcag: 2, '성공 기준': 2, '명도 대비': 1, 기준: 1, 표로: 1 },
  'streaming-a11y': { 접근성: 1, a11y: 2, '자동 스크롤': 2, 스트리밍: 1, 화면: 1, 스크린리더: 1 },
}

// 이 점수 이상이어야 답을 고른다. 일반적인 낱말 하나(1점)만으로는 엉뚱한 답이 나가지 않게 한다.
export const MIN_MATCH_SCORE = 2

export type DemoMatch = { kind: 'example'; id: ExampleId; score: number } | { kind: 'fallback' }

// 공백·끝 문장부호 차이는 같은 질문으로 본다.
const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/[.?!。？！]+$/, '').toLowerCase()

/**
 * 질문에 가장 잘 맞는 예시를 고른다. 순수 함수라 단위 테스트로 고정한다.
 * 1) 예시 질문과 같은 문장이면 그 예시
 * 2) 키워드 점수가 가장 높고 MIN_MATCH_SCORE 이상인 예시 (최고점이 둘 이상이면 애매하므로 fallback)
 * 3) 그 밖에는 fallback
 */
export function matchDemoQuestion(question: string): DemoMatch {
  const text = normalize(question)
  if (text === '') return { kind: 'fallback' }

  const exact = DEMO_EXAMPLES.find((example) => normalize(example.question) === text)
  if (exact) return { kind: 'example', id: exact.id, score: Number.POSITIVE_INFINITY }

  const scored = DEMO_EXAMPLES.map(({ id }) => ({
    id,
    score: Object.entries(KEYWORDS[id]).reduce((sum, [keyword, weight]) => (text.includes(keyword) ? sum + weight : sum), 0),
  })).sort((a, b) => b.score - a.score)

  const [best, second] = scored
  if (!best || best.score < MIN_MATCH_SCORE || best.score === second?.score) return { kind: 'fallback' }
  return { kind: 'example', id: best.id, score: best.score }
}

/** 예시 질문에 대한 답만 준비되어 있다고 알려 주는 답변. 마크다운이고, 예시 질문 목록을 포함한다. */
export function buildFallbackResponse(): string {
  const list = DEMO_EXAMPLES.map((example, i) => `${i + 1}. ${example.question}`).join('\n')
  return `데모 모드에서는 **예시 질문에 대한 답만** 준비되어 있습니다. 지금은 실제 AI에 연결되어 있지 않아서, 입력하신 질문에 맞는 답을 만들 수 없습니다.

아래 질문 중 하나를 보내 보세요. 대화 목록 아래의 **예시 질문** 버튼을 눌러도 됩니다.

${list}`
}

/** 마지막 사용자 질문에 보낼 데모 답변 ("무엇을 보낼지"). "어떻게 보낼지"는 시나리오가 정한다. */
export function selectDemoResponse(question: string): string {
  const match = matchDemoQuestion(question)
  return match.kind === 'example' ? RESPONSE_BY_ID[match.id] : buildFallbackResponse()
}
