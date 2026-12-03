import { describe, expect, it } from 'vitest'
import { createSseDecoder, parseSseBlock, SseProtocolError, splitSseBlocks } from './parseSse'

const encoder = new TextEncoder()
const bytes = (text: string) => encoder.encode(text)

describe('SSE 디코더', () => {
  it('이벤트 하나가 두 청크에 나뉘어 와도 하나로 합친다', () => {
    const decoder = createSseDecoder()

    expect(decoder.push(bytes('event: delta\nda'))).toEqual([])
    expect(decoder.push(bytes('ta: {"text":"안녕"}\n\n'))).toEqual([{ event: 'delta', data: { text: '안녕' } }])
  })

  it('빈 줄(이벤트 경계)이 두 청크에 걸쳐 와도 처리한다', () => {
    const decoder = createSseDecoder()

    expect(decoder.push(bytes('event: delta\ndata: {"text":"a"}\n'))).toEqual([])
    expect(decoder.push(bytes('\n'))).toEqual([{ event: 'delta', data: { text: 'a' } }])
  })

  it('한 청크에 이벤트가 여러 개 오면 순서대로 모두 돌려준다', () => {
    const decoder = createSseDecoder()
    const chunk =
      'event: delta\ndata: {"text":"가"}\n\n' +
      'event: delta\ndata: {"text":"나"}\n\n' +
      'event: done\ndata: {"finishReason":"stop"}\n\n'

    expect(decoder.push(bytes(chunk))).toEqual([
      { event: 'delta', data: { text: '가' } },
      { event: 'delta', data: { text: '나' } },
      { event: 'done', data: { finishReason: 'stop' } },
    ])
  })

  it('한글 한 글자(3바이트)가 청크 경계에서 잘려도 깨지지 않는다', () => {
    const all = bytes('event: delta\ndata: {"text":"안녕"}\n\n')
    // '안'(EC 95 88)의 첫 바이트 바로 뒤에서 자른다.
    const cut = all.indexOf(0xec) + 1
    const first = all.slice(0, cut)
    const second = all.slice(cut)

    // 전제 확인: stream 옵션 없이 따로 디코딩하면 잘린 바이트가 U+FFFD로 바뀐다.
    expect(new TextDecoder().decode(first)).toContain('�')

    const decoder = createSseDecoder()
    expect(decoder.push(first)).toEqual([])
    expect(decoder.push(second)).toEqual([{ event: 'delta', data: { text: '안녕' } }])
  })

  it('끝까지 빈 줄이 오지 않은 마지막 블록은 버린다', () => {
    const decoder = createSseDecoder()
    decoder.push(bytes('event: delta\ndata: {"text":"미완성"}\n'))

    expect(decoder.end()).toEqual([])
  })
})

describe('splitSseBlocks', () => {
  it('\\r\\n 줄바꿈을 지원하고, 청크 끝의 \\r은 다음 청크까지 보류한다', () => {
    const first = splitSseBlocks('event: delta\r\ndata: {"text":"a"}\r\n\r')
    expect(first.blocks).toEqual([])

    const second = splitSseBlocks(first.rest + '\n')
    expect(second.blocks).toEqual(['event: delta\ndata: {"text":"a"}'])
    expect(second.rest).toBe('')
  })
})

describe('parseSseBlock', () => {
  it('주석(:으로 시작)만 있는 블록은 무시한다', () => {
    expect(parseSseBlock(': ping')).toBeNull()
  })

  it('모르는 이벤트는 무시한다', () => {
    expect(parseSseBlock('event: usage\ndata: {"tokens":10}')).toBeNull()
  })

  it('error 이벤트를 판별 유니온으로 돌려준다', () => {
    expect(parseSseBlock('event: error\ndata: {"code":"STREAM_FAILED","message":"실패"}')).toEqual({
      event: 'error',
      data: { code: 'STREAM_FAILED', message: '실패' },
    })
  })

  it('data가 JSON이 아니거나 필드가 틀리면 프로토콜 오류를 던진다', () => {
    expect(() => parseSseBlock('event: delta\ndata: 안녕')).toThrow(SseProtocolError)
    expect(() => parseSseBlock('event: delta\ndata: {"txt":"오타"}')).toThrow(SseProtocolError)
  })
})

describe('thinking 이벤트', () => {
  it('생각 중 이벤트를 판별 유니온으로 돌려준다', () => {
    expect(parseSseBlock('event: thinking\ndata: {"elapsedMs":5000}')).toEqual({
      event: 'thinking',
      data: { elapsedMs: 5000 },
    })
  })

  it('elapsedMs가 숫자가 아니면 프로토콜 오류', () => {
    expect(() => parseSseBlock('event: thinking\ndata: {"elapsedMs":"5초"}')).toThrow(SseProtocolError)
  })
})
