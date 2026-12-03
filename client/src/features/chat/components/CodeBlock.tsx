import { useEffect, useMemo, useState } from 'react'
import { ScrollRegion } from '../../../components/common/ScrollRegion'
import { highlighterLoader, type Highlight } from '../highlight/loadHighlighter'
import { CopyButton } from './CopyButton'

interface CodeBlockProps {
  code: string
  language: string | null
  /** 코드 블록이 닫혔거나 응답 출력이 끝났는지. true가 된 뒤에만 문법 강조를 한다 */
  ready?: boolean
}

// 강조 모듈은 코드 블록이 처음 화면에 나올 때 불러오기 시작한다. (닫히기 전에 미리 받아 둔다)
// 불러오지 못하면 null 그대로라 단색으로 보인다.
function useHighlighter(): Highlight | null {
  const [highlight, setHighlight] = useState(highlighterLoader.peek)

  useEffect(() => {
    if (highlight) return
    let active = true
    void highlighterLoader.load().then((loaded) => {
      if (active && loaded) setHighlight(() => loaded)
    })
    return () => {
      active = false
    }
  }, [highlight])

  return highlight
}

export function CodeBlock({ code, language, ready = true }: CodeBlockProps) {
  const name = language ? `${language} 코드` : '코드'
  const highlight = useHighlighter()
  // 스트리밍 중(ready=false)에는 강조하지 않는다. 닫힌 뒤에는 code가 더 바뀌지 않으므로 한 번만 계산된다.
  const highlighted = useMemo(
    () => (ready && highlight && language ? highlight(code, language) : null),
    [ready, highlight, code, language],
  )

  return (
    // surface-dark: 코드 블록은 라이트 테마에서도 어두운 배경이다. 안쪽 토큰(글자, 경계, hover, 포커스 색)이 어두운 값으로 바뀐다.
    <div className="surface-dark my-3 overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex min-h-10 items-center justify-between border-b border-line bg-surface-muted pr-1 pl-3 text-xs font-medium text-fg-muted">
        <span>{language ?? '코드'}</span>
        {/* 복사는 강조 결과가 아니라 원문 문자열을 쓴다 */}
        <CopyButton text={code} target={name} />
      </div>
      <ScrollRegion label={name}>
        {/* w-max: pre가 내용 폭만큼 커져야 ResizeObserver가 넘침을 감지한다.
            강조는 글자 색만 바꾸는 span이고 역할·이름이 없어, 스크린리더에는 단색 코드와 같은 글자로 전달된다. */}
        <pre className="w-max min-w-full p-3 font-mono text-sm leading-6 text-fg">
          <code>{highlighted ?? code}</code>
        </pre>
      </ScrollRegion>
    </div>
  )
}
