import {
  CHAT_LIMITS,
  CHAT_SCENARIOS,
  type ChatMessageInput,
  type ChatScenario,
} from '../../shared/chat.js'

type Result<T> = { ok: true; value: T } | { ok: false; message: string }

function isChatMessage(value: unknown): value is ChatMessageInput {
  if (typeof value !== 'object' || value === null) return false
  const { role, content } = value as Record<string, unknown>
  return (role === 'user' || role === 'assistant') && typeof content === 'string'
}

export function validateMessages(body: unknown): Result<ChatMessageInput[]> {
  const messages = (body as { messages?: unknown } | undefined)?.messages

  if (!Array.isArray(messages) || messages.length === 0) {
    return { ok: false, message: 'messages 배열에 메시지를 1개 이상 보내 주세요.' }
  }
  if (messages.length > CHAT_LIMITS.maxMessages) {
    return { ok: false, message: `메시지는 최대 ${CHAT_LIMITS.maxMessages}개까지 보낼 수 있습니다.` }
  }
  if (!messages.every(isChatMessage)) {
    return { ok: false, message: '각 메시지는 role(user 또는 assistant)과 content(문자열)를 가져야 합니다.' }
  }
  if (messages.some((m) => m.content.length > CHAT_LIMITS.maxContentLength)) {
    return { ok: false, message: `메시지 하나는 최대 ${CHAT_LIMITS.maxContentLength}자까지 보낼 수 있습니다.` }
  }
  const last = messages[messages.length - 1]!
  if (last.role !== 'user' || last.content.trim() === '') {
    return { ok: false, message: '마지막 메시지는 내용이 있는 사용자 메시지여야 합니다.' }
  }
  return { ok: true, value: messages }
}

export function parseScenario(query: unknown): Result<ChatScenario> {
  if (query === undefined) return { ok: true, value: 'normal' }
  if (typeof query === 'string' && (CHAT_SCENARIOS as readonly string[]).includes(query)) {
    return { ok: true, value: query as ChatScenario }
  }
  return { ok: false, message: `scenario는 ${CHAT_SCENARIOS.join(', ')} 중 하나여야 합니다.` }
}
