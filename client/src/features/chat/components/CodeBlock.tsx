import { ScrollRegion } from '../../../components/common/ScrollRegion'
import { CopyButton } from './CopyButton'

interface CodeBlockProps {
  code: string
  language: string | null
}

export function CodeBlock({ code, language }: CodeBlockProps) {
  const name = language ? `${language} 코드` : '코드'

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-slate-300 bg-slate-50">
      <div className="flex min-h-10 items-center justify-between border-b border-slate-300 bg-slate-100 pr-1 pl-3 text-xs font-medium text-slate-700">
        <span>{language ?? '코드'}</span>
        <CopyButton text={code} target={name} />
      </div>
      <ScrollRegion label={name}>
        {/* w-max: pre가 내용 폭만큼 커져야 ResizeObserver가 넘침을 감지한다. */}
        <pre className="w-max min-w-full p-3 font-mono text-sm leading-6 text-slate-900">
          <code>{code}</code>
        </pre>
      </ScrollRegion>
    </div>
  )
}
