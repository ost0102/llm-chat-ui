import { describe, expect, it } from 'vitest'
import { chatReducer, initialChatState, type ChatAction } from './chatReducer'
import type { ChatState } from './types'

const submit: ChatAction = { type: 'SUBMIT', userMessageId: 'u1', assistantMessageId: 'a1', content: '안녕' }
const error = { code: 'STREAM_FAILED', message: '실패' } as const

function reduce(...actions: ChatAction[]): ChatState {
  return actions.reduce(chatReducer, initialChatState)
}

// 상태 머신의 각 지점
const idleEmpty = initialChatState
const connecting = reduce(submit)
const streaming = reduce(submit, { type: 'RECEIVE_DELTA', messageId: 'a1', text: '반' })
const completed = reduce(submit, { type: 'RECEIVE_DELTA', messageId: 'a1', text: '반가워요' }, { type: 'COMPLETE', messageId: 'a1', finishReason: 'stop' })

describe('허용되는 전이', () => {
  it('idle → connecting: SUBMIT은 사용자 메시지와 빈 AI 메시지를 추가한다', () => {
    expect(connecting.request).toEqual({ status: 'connecting', messageId: 'a1' })
    expect(connecting.messages).toMatchObject([
      { id: 'u1', role: 'user', content: '안녕', status: 'complete' },
      { id: 'a1', role: 'assistant', content: '', status: 'streaming' },
    ])
  })

  it('connecting → streaming: 첫 delta', () => {
    expect(streaming.request).toEqual({ status: 'streaming', messageId: 'a1' })
    expect(streaming.messages[1]?.content).toBe('반')
  })

  it('streaming → streaming: delta를 이어 붙인다', () => {
    const next = chatReducer(streaming, { type: 'RECEIVE_DELTA', messageId: 'a1', text: '가워요' })
    expect(next.request.status).toBe('streaming')
    expect(next.messages[1]?.content).toBe('반가워요')
  })

  it.each([
    ['COMPLETE', { type: 'COMPLETE', messageId: 'a1', finishReason: 'stop' }, 'complete'],
    ['STOP', { type: 'STOP', messageId: 'a1' }, 'stopped'],
    ['FAIL', { type: 'FAIL', messageId: 'a1', error }, 'error'],
    ['TIMEOUT', { type: 'TIMEOUT', messageId: 'a1', seconds: 30, reason: 'idle' }, 'timeout'],
  ] as const)('connecting과 streaming 모두 %s로 idle이 된다', (_name, action, status) => {
    for (const from of [connecting, streaming]) {
      const next = chatReducer(from, action)
      expect(next.request).toEqual({ status: 'idle' })
      expect(next.messages[1]?.status).toBe(status)
    }
  })

  it('FAIL과 TIMEOUT은 메시지에 오류 정보를 남긴다', () => {
    expect(chatReducer(streaming, { type: 'FAIL', messageId: 'a1', error }).messages[1]?.error).toEqual(error)
    expect(chatReducer(streaming, { type: 'TIMEOUT', messageId: 'a1', seconds: 30, reason: 'idle' }).messages[1]?.error?.message).toBe(
      '응답이 30초 동안 없어 중단되었습니다.',
    )
  })

  it('idle → connecting: REGENERATE는 같은 id의 메시지를 비우고 다시 요청한다', () => {
    const liked = chatReducer(completed, { type: 'SET_FEEDBACK', messageId: 'a1', feedback: 'up' })
    const next = chatReducer(liked, { type: 'REGENERATE' })

    expect(next.request).toEqual({ status: 'connecting', messageId: 'a1' })
    expect(next.messages).toHaveLength(2)
    expect(next.messages[1]).toMatchObject({ id: 'a1', content: '', status: 'streaming', feedback: null, error: null })
  })

  it('중단·오류·타임아웃된 응답도 다시 생성할 수 있다', () => {
    for (const action of [
      { type: 'STOP', messageId: 'a1' },
      { type: 'FAIL', messageId: 'a1', error },
      { type: 'TIMEOUT', messageId: 'a1', seconds: 30, reason: 'idle' },
    ] as const) {
      expect(chatReducer(chatReducer(streaming, action), { type: 'REGENERATE' }).request.status).toBe('connecting')
    }
  })

  it('SET_FEEDBACK: 선택하고, 같은 값을 다시 누르면 해제하고, 다른 값으로 바꾼다', () => {
    const up = chatReducer(completed, { type: 'SET_FEEDBACK', messageId: 'a1', feedback: 'up' })
    expect(up.messages[1]?.feedback).toBe('up')
    expect(chatReducer(up, { type: 'SET_FEEDBACK', messageId: 'a1', feedback: 'up' }).messages[1]?.feedback).toBeNull()
    expect(chatReducer(up, { type: 'SET_FEEDBACK', messageId: 'a1', feedback: 'down' }).messages[1]?.feedback).toBe('down')
  })
})

describe('허용되지 않는 전이는 무시한다 (같은 state 객체를 돌려줌)', () => {
  const finishActions: ChatAction[] = [
    { type: 'RECEIVE_DELTA', messageId: 'a1', text: '늦은 delta' },
    { type: 'COMPLETE', messageId: 'a1', finishReason: 'stop' },
    { type: 'STOP', messageId: 'a1' },
    { type: 'FAIL', messageId: 'a1', error },
    { type: 'TIMEOUT', messageId: 'a1', seconds: 30, reason: 'idle' },
  ]

  it.each(finishActions)('idle 상태에서 $type', (action) => {
    expect(chatReducer(idleEmpty, action)).toBe(idleEmpty)
    expect(chatReducer(completed, action)).toBe(completed)
  })

  it.each(finishActions.map((a) => ({ ...a, messageId: 'old' })))('다른 요청의 id로 온 $type', (action) => {
    expect(chatReducer(streaming, action)).toBe(streaming)
  })

  it('응답 중에 SUBMIT', () => {
    const again: ChatAction = { type: 'SUBMIT', userMessageId: 'u2', assistantMessageId: 'a2', content: '또' }
    expect(chatReducer(connecting, again)).toBe(connecting)
    expect(chatReducer(streaming, again)).toBe(streaming)
  })

  it('빈 내용(공백만)으로 SUBMIT', () => {
    expect(chatReducer(idleEmpty, { ...submit, content: '   ' })).toBe(idleEmpty)
  })

  it('응답 중이거나, 메시지가 없거나, 마지막이 사용자 메시지일 때 REGENERATE', () => {
    const lastIsUser: ChatState = { ...completed, messages: [...completed.messages, { ...completed.messages[0]!, id: 'u2' }] }

    expect(chatReducer(streaming, { type: 'REGENERATE' })).toBe(streaming)
    expect(chatReducer(idleEmpty, { type: 'REGENERATE' })).toBe(idleEmpty)
    expect(chatReducer(lastIsUser, { type: 'REGENERATE' })).toBe(lastIsUser)
  })

  it('완료되지 않은 메시지나 사용자 메시지에 SET_FEEDBACK', () => {
    const stopped = chatReducer(streaming, { type: 'STOP', messageId: 'a1' })

    expect(chatReducer(streaming, { type: 'SET_FEEDBACK', messageId: 'a1', feedback: 'up' })).toBe(streaming)
    expect(chatReducer(stopped, { type: 'SET_FEEDBACK', messageId: 'a1', feedback: 'up' })).toBe(stopped)
    expect(chatReducer(completed, { type: 'SET_FEEDBACK', messageId: 'u1', feedback: 'up' })).toBe(completed)
  })
})

describe('길이 제한과 타임아웃 사유', () => {
  it('COMPLETE(length)는 complete + truncated, 다시 생성하면 truncated가 풀린다', () => {
    const truncated = chatReducer(streaming, { type: 'COMPLETE', messageId: 'a1', finishReason: 'length' })
    expect(truncated.messages[1]).toMatchObject({ status: 'complete', truncated: true })

    const regenerated = chatReducer(truncated, { type: 'REGENERATE' })
    expect(regenerated.messages[1]?.truncated).toBe(false)
  })

  it('잘린 답에도 피드백을 줄 수 있다 (완료된 답이므로)', () => {
    const truncated = chatReducer(streaming, { type: 'COMPLETE', messageId: 'a1', finishReason: 'length' })
    expect(chatReducer(truncated, { type: 'SET_FEEDBACK', messageId: 'a1', feedback: 'up' }).messages[1]?.feedback).toBe('up')
  })

  it('TIMEOUT의 사유에 따라 안내 문구가 다르다', () => {
    expect(chatReducer(streaming, { type: 'TIMEOUT', messageId: 'a1', seconds: 30, reason: 'idle' }).messages[1]?.error?.message).toBe(
      '응답이 30초 동안 없어 중단되었습니다.',
    )
    expect(
      chatReducer(streaming, { type: 'TIMEOUT', messageId: 'a1', seconds: 120, reason: 'thinking' }).messages[1]?.error?.message,
    ).toBe('AI가 120초 동안 답을 쓰지 않아 중단되었습니다.')
  })
})
