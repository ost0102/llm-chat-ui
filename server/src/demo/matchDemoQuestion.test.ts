import { describe, expect, it } from 'vitest'
import { DEMO_EXAMPLES } from '../../../shared/demo.js'
import { buildFallbackResponse, matchDemoQuestion, MIN_MATCH_SCORE, selectDemoResponse } from './matchDemoQuestion.js'
import { MOCK_RESPONSES } from './mockResponses.js'

const idOf = (question: string) => {
  const match = matchDemoQuestion(question)
  return match.kind === 'example' ? match.id : 'fallback'
}

describe('matchDemoQuestion: 예시 질문', () => {
  it.each(DEMO_EXAMPLES.map((e, i) => [e.id, e.question, i] as const))(
    '예시 질문 "%s"은 연결된 답변 %#번을 고른다',
    (id, question, index) => {
      expect(idOf(question)).toBe(id)
      expect(selectDemoResponse(question)).toBe(MOCK_RESPONSES[index])
    },
  )

  it('공백·끝 문장부호·대소문자가 달라도 같은 예시 질문으로 본다', () => {
    expect(idOf('  키보드   포커스 표시는 어떻게 만들어야 하나요  ')).toBe('focus')
    expect(idOf('REACT에서 스트리밍 응답은 어떤 순서로 처리하나요!!')).toBe('streaming-react')
  })
})

describe('matchDemoQuestion: 직접 입력한 질문의 키워드', () => {
  it.each([
    ['버튼에 focus 링이 안 보여요', 'focus'],
    ['outline 없애도 되나요?', 'focus'],
    ['리액트에서 fetch로 받은 청크는 어떻게 나눠요?', 'streaming-react'],
    ['live region에서 assertive는 언제 써요?', 'aria-live'],
    ['WCAG 명도 대비 기준이 궁금해요', 'wcag-table'],
    ['스트리밍 화면 자동 스크롤은 어떻게 해야 접근성에 좋을까요', 'streaming-a11y'],
  ])('"%s" → %s', (question, id) => {
    expect(idOf(question)).toBe(id)
  })
})

describe('matchDemoQuestion: 맞는 답이 없을 때', () => {
  it.each([
    ['안녕', '관련 없는 인사'],
    ['오늘 날씨 어때?', '관련 없는 질문'],
    ['', '빈 질문'],
    ['접근성', `일반적인 낱말 하나 (${MIN_MATCH_SCORE}점 미만)`],
    ['스트리밍', '두 답에 걸치는 낱말 하나'],
    ['포커스 표시도 스트리밍 처리 순서랑 관련 있나요', '최고점이 둘 (애매함)'],
  ])('"%s" (%s) → fallback', (question) => {
    expect(idOf(question)).toBe('fallback')
    expect(selectDemoResponse(question)).toBe(buildFallbackResponse())
  })

  it('"포커스 표시" 같은 질문이 표(wcag-table)로 잘못 가지 않는다 (한 글자 키워드 없음)', () => {
    expect(idOf('포커스 표시')).toBe('focus')
  })
})

describe('buildFallbackResponse', () => {
  it('데모 안내와 예시 질문 전체를 마크다운 번호 목록으로 담는다', () => {
    const text = buildFallbackResponse()

    expect(text).toContain('데모 모드에서는 **예시 질문에 대한 답만** 준비되어 있습니다.')
    DEMO_EXAMPLES.forEach((example, i) => expect(text).toContain(`${i + 1}. ${example.question}`))
  })
})
