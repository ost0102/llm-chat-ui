import { ScrollRegion } from '../../../components/common/ScrollRegion'
import { CopyButton } from './CopyButton'

interface CodeBlockProps {
  code: string
  language: string | null
}

export function CodeBlock({ code, language }: CodeBlockProps) {
  const name = language ? `${language} 코드` : '코드'

  return (
    // surface-dark: 코드 블록은 라이트 테마에서도 어두운 배경이다. 안쪽 토큰(글자, 경계, hover, 포커스 색)이 어두운 값으로 바뀐다.
    <div className="surface-dark my-3 overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex min-h-10 items-center justify-between border-b border-line bg-surface-muted pr-1 pl-3 text-xs font-medium text-fg-muted">
        <span>{language ?? '코드'}</span>
        <CopyButton text={code} target={name} />
      </div>
      <ScrollRegion label={name}>
        {/* w-max: pre가 내용 폭만큼 커져야 ResizeObserver가 넘침을 감지한다. */}
        <pre className="w-max min-w-full p-3 font-mono text-sm leading-6 text-fg">
          <code>{code}</code>
        </pre>
      </ScrollRegion>
    </div>
  )
}
