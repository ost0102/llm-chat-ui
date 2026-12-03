import { describe, expect, it, vi } from 'vitest'
import { config } from '../config.js'
import { fake, fakeStream } from './fakeEvents.js'
import { createOpenAIStream, type ResponsesClient } from './provider.js'
import { SYSTEM_PROMPT } from './systemPrompt.js'

describe('createOpenAIStream: Responses API 요청 형태', () => {
  it('시스템 프롬프트, 대화 기록, 최대 출력 토큰, 스트리밍, 취소 신호를 넘긴다', async () => {
    const create = vi.fn(async () => fakeStream([fake.completed()]))
    const sdk = { responses: { create } } as unknown as ResponsesClient
    const controller = new AbortController()

    await createOpenAIStream(
      [
        { role: 'user', content: '안녕' },
        { role: 'assistant', content: '반가워요' },
        { role: 'user', content: '질문' },
      ],
      controller.signal,
      sdk,
    )

    expect(create).toHaveBeenCalledWith(
      {
        model: config.openai.model,
        instructions: SYSTEM_PROMPT,
        input: [
          { role: 'user', content: '안녕' },
          { role: 'assistant', content: '반가워요' },
          { role: 'user', content: '질문' },
        ],
        max_output_tokens: config.openai.maxOutputTokens,
        stream: true,
        store: false,
      },
      { signal: controller.signal },
    )
  })
})
