import type { Politeness } from '../announcer/AnnouncerContext'
import type { Message } from './types'

// live region에 이보다 긴 글을 넣으면 일부 스크린리더가 끝까지 읽지 않는다. (기준값은 NVDA·VoiceOver 실측으로 조정 필요)
export const MAX_SPOKEN_LENGTH = 1000

const countLines = (code: string) => code.replace(/\n$/, '').split('\n').length

/** 마크다운을 소리 내어 읽기 좋은 평문으로 바꾼다. 코드 블록은 기호가 많아 "코드 블록, 언어, N줄"로 요약한다. */
export function toSpokenText(markdown: string): string {
  return markdown
    .replace(/```([\w-]*)\n([\s\S]*?)(?:```|$)/g, (_match, lang: string, code: string) =>
      ` 코드 블록${lang ? `, ${lang}` : ''}, ${countLines(code)}줄. `,
    )
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\|?\s*:?-{3,}.*$/gm, '') // 표 구분선
    .replace(/\|/g, ' ')
    .replace(/\*\*|__|~~|\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export const TRUNCATED_NOTE = '안내: 답변이 길이 제한으로 중간에 끊겼습니다.'

/** 화면 출력이 끝난 메시지에 대해 스크린리더로 알릴 문장과 채널 (설계 문서의 안내 표 기준) */
export function describeCompletion(message: Message): { text: string; politeness: Politeness } {
  switch (message.status) {
    case 'complete': {
      const spoken = toSpokenText(message.content)
      // 길이 제한으로 끊긴 답은 그 사실을 함께 알린다. "안내:"를 붙여 답변 내용과 구분되게 한다.
      const truncatedNote = message.truncated ? ` ${TRUNCATED_NOTE}` : ''
      if (spoken === '') return { text: `AI 응답이 비어 있습니다.${truncatedNote}`, politeness: 'polite' }
      if (spoken.length > MAX_SPOKEN_LENGTH) {
        return {
          text: `AI 응답이 완료되었습니다.${truncatedNote} 내용이 길어 최신 응답으로 이동 버튼으로 처음부터 읽을 수 있습니다.`,
          politeness: 'polite',
        }
      }
      return { text: `AI 응답: ${spoken}${truncatedNote}`, politeness: 'polite' }
    }
    case 'stopped':
      return { text: '응답 생성을 중단했습니다.', politeness: 'polite' }
    case 'timeout':
      return {
        text: `${message.error?.message ?? '응답이 없어 중단되었습니다.'} 질문을 다시 보낼 수 있습니다.`,
        politeness: 'assertive',
      }
    case 'error':
      return { text: `오류: ${message.error?.message ?? '응답을 받지 못했습니다.'}`, politeness: 'assertive' }
    case 'streaming':
      return { text: '', politeness: 'polite' }
  }
}
