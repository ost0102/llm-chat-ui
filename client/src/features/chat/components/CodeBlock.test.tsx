// @vitest-environment jsdom
import { act, cleanup, fireEvent, render as baseRender, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { AnnouncerContext } from '../../announcer/AnnouncerContext'
import type { Highlight } from '../highlight/loadHighlighter'
import { CodeBlock } from './CodeBlock'
import { MarkdownRenderer } from './MarkdownRenderer'

// 실제 동적 import 대신, 언제 끝날지·성공할지를 테스트에서 정하는 로더로 바꾼다.
const loader = vi.hoisted(() => ({
  peek: vi.fn<() => Highlight | null>(),
  load: vi.fn<() => Promise<Highlight | null>>(),
}))
vi.mock('../highlight/loadHighlighter', () => ({ highlighterLoader: loader }))

// 첫 낱말만 키워드 span으로 감싸는 가짜 강조기
const fakeHighlight = vi.fn<Highlight>((code) => {
  const [first, ...rest] = code.split(' ')
  return [
    <span key="k" className="hljs-keyword">
      {first}
    </span>,
    rest.length ? ` ${rest.join(' ')}` : '',
  ]
})

// 복사 버튼이 결과를 알리므로 알림 컨텍스트 안에서 렌더링한다.
const render = (ui: ReactNode) =>
  baseRender(ui, { wrapper: ({ children }) => <AnnouncerContext value={vi.fn()}>{children}</AnnouncerContext> })

function deferred() {
  let resolve!: (value: Highlight | null) => void
  const promise = new Promise<Highlight | null>((r) => (resolve = r))
  return { promise, resolve }
}

// 스크롤 영역은 넘칠 때만 region 역할을 받는다(jsdom에서는 넘치지 않음). 그래서 요소로 직접 찾는다.
const codeElement = () => document.querySelector('pre code')!
const keyword = () => codeElement().querySelector('.hljs-keyword')

let writeText: Mock<(text: string) => Promise<void>>

beforeEach(() => {
  loader.peek.mockReset().mockReturnValue(null)
  loader.load.mockReset().mockResolvedValue(fakeHighlight)
  fakeHighlight.mockClear()
  writeText = vi.fn(async () => {})
  vi.stubGlobal('navigator', { clipboard: { writeText } })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('CodeBlock 문법 강조', () => {
  it('코드 블록이 나오면 강조 모듈을 불러오고, 불러오는 동안은 단색, 불러온 뒤 강조한다', async () => {
    const pending = deferred()
    loader.load.mockReturnValue(pending.promise)
    render(<CodeBlock code="const a = 1" language="ts" />)

    expect(loader.load).toHaveBeenCalledTimes(1)
    expect(keyword()).toBeNull()
    expect(codeElement().textContent).toBe('const a = 1')

    await act(async () => pending.resolve(fakeHighlight))
    expect(keyword()?.textContent).toBe('const')
    expect(codeElement().textContent).toBe('const a = 1')
  })

  it('이미 불러왔으면 처음부터 강조한다 (단색으로 깜빡이지 않음)', () => {
    loader.peek.mockReturnValue(fakeHighlight)
    render(<CodeBlock code="const a = 1" language="ts" />)
    expect(keyword()).not.toBeNull()
    expect(loader.load).not.toHaveBeenCalled()
  })

  it('불러오기에 실패하면 단색 코드가 그대로 보이고 오류가 나지 않는다', async () => {
    loader.load.mockResolvedValue(null)
    render(<CodeBlock code="const a = 1" language="ts" />)
    await act(async () => {})
    expect(keyword()).toBeNull()
    expect(codeElement().textContent).toBe('const a = 1')
    expect(codeElement().children).toHaveLength(0)
  })

  it('ready가 false(스트리밍 중)면 불러왔어도 강조하지 않는다', () => {
    loader.peek.mockReturnValue(fakeHighlight)
    const { rerender } = render(<CodeBlock code="const a = 1" language="ts" ready={false} />)
    expect(keyword()).toBeNull()
    rerender(<CodeBlock code="const a = 1" language="ts" ready />)
    expect(keyword()).not.toBeNull()
  })

  it('지원하지 않는 언어와 언어 표시가 없는 코드는 단색이다', () => {
    loader.peek.mockReturnValue((code, language) => (language === 'ts' ? fakeHighlight(code, language) : null))
    render(
      <>
        <CodeBlock code="print(1)" language="python" />
        <CodeBlock code="plain" language={null} />
      </>,
    )
    const codes = document.querySelectorAll('pre code')
    expect(codes).toHaveLength(2)
    for (const code of codes) {
      expect(code.children).toHaveLength(0)
    }
  })

  it('복사 버튼은 강조 결과가 아니라 원문 코드만 복사한다', async () => {
    loader.peek.mockReturnValue(fakeHighlight)
    const code = 'const a = 1\n  // 들여쓰기와 줄바꿈 유지'
    render(<CodeBlock code={code} language="ts" />)
    expect(keyword()).not.toBeNull()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /복사/ }))
    })
    expect(writeText).toHaveBeenCalledWith(code)
  })
})

describe('MarkdownRenderer: 강조 시점', () => {
  const fence = '```ts\nconst a = 1\n```'

  it('스트리밍 중에는 코드 블록이 닫힌 뒤에 강조하고, 이후 글자가 늘어나도 다시 강조하지 않는다', () => {
    loader.peek.mockReturnValue(fakeHighlight)
    const { rerender } = render(<MarkdownRenderer content={'```ts\nconst a'} isComplete={false} />)
    expect(keyword()).toBeNull()
    rerender(<MarkdownRenderer content={'```ts\nconst a = 1\n``'} isComplete={false} />)
    expect(keyword()).toBeNull()
    expect(fakeHighlight).not.toHaveBeenCalled()

    rerender(<MarkdownRenderer content={fence} isComplete={false} />)
    expect(keyword()?.textContent).toBe('const')
    rerender(<MarkdownRenderer content={`${fence}\n\n다음 문단`} isComplete={false} />)
    rerender(<MarkdownRenderer content={`${fence}\n\n다음 문단입니다.`} isComplete={false} />)
    rerender(<MarkdownRenderer content={`${fence}\n\n다음 문단입니다.`} isComplete />)
    expect(keyword()).not.toBeNull()
    expect(fakeHighlight).toHaveBeenCalledTimes(1)
  })

  it('닫히지 않은 채 출력이 끝나면 그때 강조한다', () => {
    loader.peek.mockReturnValue(fakeHighlight)
    const { rerender } = render(<MarkdownRenderer content={'```ts\nconst a = 1'} isComplete={false} />)
    expect(keyword()).toBeNull()
    rerender(<MarkdownRenderer content={'```ts\nconst a = 1'} isComplete />)
    expect(keyword()?.textContent).toBe('const')
  })
})
