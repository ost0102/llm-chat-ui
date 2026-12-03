import { describe, expect, it } from 'vitest'
import { describeCompletion, MAX_SPOKEN_LENGTH, toSpokenText } from './announcements'
import type { Message } from './types'

const message = (patch: Partial<Message>): Message => ({
  id: 'a1',
  role: 'assistant',
  content: '',
  status: 'complete',
  error: null,
  feedback: null,
  truncated: false,
  ...patch,
})

describe('toSpokenText', () => {
  it('마크다운 기호를 지우고 코드 블록은 언어와 줄 수로 요약한다', () => {
    const markdown = '**포커스**는 중요합니다.\n\n- `outline` 확인\n- 대비 확인\n\n```css\na {}\nb {}\n```\n\n끝.'
    expect(toSpokenText(markdown)).toBe('포커스는 중요합니다. outline 확인 대비 확인 코드 블록, css, 2줄. 끝.')
  })

  it('스트리밍 중 닫히지 않은 코드 블록도 요약한다', () => {
    expect(toSpokenText('설명\n\n```ts\nconst a = 1')).toBe('설명 코드 블록, ts, 1줄.')
  })

  it('표는 구분선을 지우고 칸을 공백으로 잇는다', () => {
    expect(toSpokenText('| 값 | 설명 |\n| --- | --- |\n| polite | 나중에 |')).toBe('값 설명 polite 나중에')
  })
})

describe('describeCompletion', () => {
  it('완료: 전체 내용을 polite로', () => {
    expect(describeCompletion(message({ content: '안녕하세요' }))).toEqual({
      text: 'AI 응답: 안녕하세요',
      politeness: 'polite',
    })
  })

  it('완료지만 너무 길면 직접 읽도록 안내한다', () => {
    const { text } = describeCompletion(message({ content: '가'.repeat(MAX_SPOKEN_LENGTH + 1) }))
    expect(text).toBe('AI 응답이 완료되었습니다. 내용이 길어 최신 응답으로 이동 버튼으로 처음부터 읽을 수 있습니다.')
  })

  it('중단은 polite, 오류·타임아웃은 assertive', () => {
    const error = { code: 'STREAM_FAILED', message: '응답을 생성하는 중 문제가 발생했습니다.' } as const

    expect(describeCompletion(message({ status: 'stopped' }))).toEqual({
      text: '응답 생성을 중단했습니다.',
      politeness: 'polite',
    })
    expect(describeCompletion(message({ status: 'error', error }))).toEqual({
      text: '오류: 응답을 생성하는 중 문제가 발생했습니다.',
      politeness: 'assertive',
    })
    expect(
      describeCompletion(message({ status: 'timeout', error: { ...error, message: '응답이 30초 동안 없어 중단되었습니다.' } })),
    ).toEqual({ text: '응답이 30초 동안 없어 중단되었습니다. 질문을 다시 보낼 수 있습니다.', politeness: 'assertive' })
  })
})

describe('describeCompletion: 길이 제한으로 끊긴 답', () => {
  it('완료 안내 끝에 끊겼다는 사실을 "안내:"로 구분해 덧붙인다', () => {
    expect(describeCompletion(message({ content: '잘린 답', truncated: true }))).toEqual({
      text: 'AI 응답: 잘린 답 안내: 답변이 길이 제한으로 중간에 끊겼습니다.',
      politeness: 'polite',
    })
  })

  it('긴 응답 안내에도 끊겼다는 사실을 넣는다', () => {
    const { text } = describeCompletion(message({ content: '가'.repeat(MAX_SPOKEN_LENGTH + 1), truncated: true }))
    expect(text).toBe(
      'AI 응답이 완료되었습니다. 안내: 답변이 길이 제한으로 중간에 끊겼습니다. 내용이 길어 최신 응답으로 이동 버튼으로 처음부터 읽을 수 있습니다.',
    )
  })
})
