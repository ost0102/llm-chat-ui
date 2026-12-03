// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { highlight } from './highlighter'

const renderCode = (code: string, language: string) => render(<code>{highlight(code, language)}</code>).container

describe('highlight (lowlight + 6개 언어)', () => {
  it('토큰을 hljs 클래스 span으로 감싸고, 글자는 원문과 같다', () => {
    const code = 'const total: number = 1 // 합계'
    const el = renderCode(code, 'ts')
    expect(el.querySelector('.hljs-keyword')?.textContent).toBe('const')
    expect(el.querySelector('.hljs-comment')?.textContent).toBe('// 합계')
    expect(el.textContent).toBe(code)
  })

  it.each(['ts', 'typescript', 'js', 'javascript', 'css', 'html', 'json', 'bash', 'sh', 'shell'])(
    '%s를 지원한다',
    (language) => {
      expect(highlight('x', language)).not.toBeNull()
    },
  )

  it('등록하지 않은 언어는 null (자동 추측하지 않는다)', () => {
    expect(highlight('print(1)', 'python')).toBeNull()
  })

  it('코드 안의 HTML은 요소가 아니라 글자로 남는다', () => {
    const code = '<img src=x onerror="alert(1)">'
    const el = renderCode(code, 'html')
    expect(el.querySelector('img')).toBeNull()
    expect(el.textContent).toBe(code)
    // span에는 class 외의 속성을 옮기지 않는다
    for (const span of el.querySelectorAll('span')) {
      expect(span.getAttributeNames()).toEqual(['class'])
    }
  })
})
