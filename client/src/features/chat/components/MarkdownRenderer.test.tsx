// @vitest-environment jsdom
import { cleanup, render as rtlRender } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { AnnouncerContext } from '../../announcer/AnnouncerContext'
import { MarkdownRenderer } from './MarkdownRenderer'

afterEach(cleanup)

// 코드 블록의 복사 버튼이 안내(useAnnouncer)를 쓰므로 Provider로 감싼다.
const render = (ui: ReactNode) => rtlRender(<AnnouncerContext value={() => {}}>{ui}</AnnouncerContext>)

describe('MarkdownRenderer: 원시 HTML', () => {
  it('HTML 태그를 요소로 만들지 않고 글자로 보여 준다', () => {
    const { container } = render(
      <MarkdownRenderer content={'<img src="x" onerror="alert(1)">\n\n<script>alert(1)</script>\n\n<b>굵게</b>'} />,
    )

    expect(container.querySelector('img, script, b')).toBeNull()
    expect(container.textContent).toContain('<img src="x" onerror="alert(1)">')
  })

  it('javascript: 링크의 주소를 비운다', () => {
    const { container } = render(<MarkdownRenderer content="[눌러 보기](javascript:alert(1))" />)

    expect(container.querySelector('a')?.getAttribute('href') ?? '').not.toContain('javascript:')
  })
})

describe('MarkdownRenderer: 구조', () => {
  it('코드 블록은 언어 이름과 함께 CodeBlock으로 렌더링한다', () => {
    const { container } = render(<MarkdownRenderer content={'```css\na { color: red; }\n```'} />)

    expect(container.querySelector('pre code')?.textContent).toBe('a { color: red; }')
    expect(container.textContent).toContain('css')
  })

  it('마크다운 제목은 메시지 제목(h3)보다 낮은 단계로 내린다', () => {
    const { container } = render(<MarkdownRenderer content={'# 큰 제목\n\n## 작은 제목'} />)

    expect(container.querySelector('h1, h2, h3')).toBeNull()
    expect(container.querySelector('h4')?.textContent).toBe('큰 제목')
    expect(container.querySelector('h5')?.textContent).toBe('작은 제목')
  })

  it('GFM 표를 렌더링하고 머리글 칸에 scope를 준다', () => {
    const { container } = render(<MarkdownRenderer content={'| 값 | 설명 |\n| --- | --- |\n| polite | 나중에 |'} />)

    expect(container.querySelectorAll('th[scope="col"]')).toHaveLength(2)
  })
})
