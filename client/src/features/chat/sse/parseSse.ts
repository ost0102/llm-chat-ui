import type { ChatStreamEvent } from '@shared/chat'

export class SseProtocolError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SseProtocolError'
  }
}

/**
 * 버퍼에서 완성된 이벤트 블록(빈 줄로 끝나는 부분)만 떼어 내고, 미완성 부분은 rest로 돌려준다.
 * 청크 경계는 이벤트 경계와 무관하므로 rest를 다음 청크 앞에 이어 붙여 다시 호출한다.
 */
export function splitSseBlocks(buffer: string): { blocks: string[]; rest: string } {
  // 줄바꿈은 \n, \r\n, \r 모두 허용된다(SSE 규격). 끝의 \r은 다음 청크의 \n과 짝일 수 있어 남겨 둔다.
  const holdCr = buffer.endsWith('\r')
  const normalized = (holdCr ? buffer.slice(0, -1) : buffer).replace(/\r\n?/g, '\n')
  const parts = normalized.split('\n\n')
  const rest = (parts.pop() ?? '') + (holdCr ? '\r' : '')
  return { blocks: parts.filter((block) => block !== ''), rest }
}

/** 이벤트 블록 하나를 해석한다. 주석만 있거나 모르는 이벤트면 null. */
export function parseSseBlock(block: string): ChatStreamEvent | null {
  let eventName = 'message'
  const dataLines: string[] = []

  for (const line of block.split('\n')) {
    if (line === '' || line.startsWith(':')) continue // ':'로 시작하면 주석(하트비트 등)
    const colon = line.indexOf(':')
    const field = colon === -1 ? line : line.slice(0, colon)
    let value = colon === -1 ? '' : line.slice(colon + 1)
    if (value.startsWith(' ')) value = value.slice(1)

    if (field === 'event') eventName = value
    else if (field === 'data') dataLines.push(value)
  }

  if (dataLines.length === 0) return null
  return toChatStreamEvent(eventName, dataLines.join('\n'))
}

function toChatStreamEvent(eventName: string, rawData: string): ChatStreamEvent | null {
  let data: unknown
  try {
    data = JSON.parse(rawData)
  } catch {
    throw new SseProtocolError(`'${eventName}' 이벤트의 data가 JSON이 아닙니다.`)
  }
  if (typeof data !== 'object' || data === null) {
    throw new SseProtocolError(`'${eventName}' 이벤트의 data가 객체가 아닙니다.`)
  }
  const fields = data as Record<string, unknown>

  switch (eventName) {
    case 'delta':
      if (typeof fields.text === 'string') return { event: 'delta', data: { text: fields.text } }
      break
    case 'thinking':
      if (typeof fields.elapsedMs === 'number') return { event: 'thinking', data: { elapsedMs: fields.elapsedMs } }
      break
    case 'done':
      if (fields.finishReason === 'stop' || fields.finishReason === 'length') {
        return { event: 'done', data: { finishReason: fields.finishReason } }
      }
      break
    case 'error':
      if (typeof fields.code === 'string' && typeof fields.message === 'string') {
        return { event: 'error', data: data as Extract<ChatStreamEvent, { event: 'error' }>['data'] }
      }
      break
    default:
      // 서버가 나중에 새 이벤트를 추가해도 기존 클라이언트가 깨지지 않게 무시한다.
      return null
  }
  throw new SseProtocolError(`'${eventName}' 이벤트의 data 형식이 올바르지 않습니다.`)
}

/**
 * 바이트 청크를 받아 이벤트로 바꾸는 디코더. 해석은 위의 순수 함수가 하고, 여기서는 버퍼만 관리한다.
 */
export function createSseDecoder() {
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  const drain = (): ChatStreamEvent[] => {
    const { blocks, rest } = splitSseBlocks(buffer)
    buffer = rest
    return blocks.map(parseSseBlock).filter((event) => event !== null)
  }

  return {
    push(bytes: Uint8Array): ChatStreamEvent[] {
      // stream: true면 청크 끝에서 잘린 멀티바이트 글자(한글 3바이트 등)를 다음 청크까지 보류한다.
      // 이 옵션이 없으면 잘린 바이트가 U+FFFD(�)로 바뀐다.
      buffer += decoder.decode(bytes, { stream: true })
      return drain()
    },
    end(): ChatStreamEvent[] {
      buffer += decoder.decode()
      const events = drain()
      // 빈 줄로 끝나지 않은 마지막 블록은 규격상 버린다.
      buffer = ''
      return events
    },
  }
}
