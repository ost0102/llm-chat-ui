import { ScrollRegion } from '../../../components/common/ScrollRegion'

interface CodeBlockProps {
  code: string
  language: string | null
}

export function CodeBlock({ code, language }: CodeBlockProps) {
  return (
    <div className="my-3 overflow-hidden rounded-lg border border-slate-300 bg-slate-50">
      <div className="flex min-h-9 items-center justify-between border-b border-slate-300 bg-slate-100 px-3 text-xs font-medium text-slate-700">
        <span>{language ?? '코드'}</span>
        {/* 2차: 복사 버튼 자리 */}
      </div>
      <ScrollRegion label={language ? `${language} 코드` : '코드'}>
        {/* w-max: pre가 내용 폭만큼 커져야 ResizeObserver가 넘침을 감지한다. */}
        <pre className="w-max min-w-full p-3 font-mono text-sm leading-6 text-slate-900">
          <code>{code}</code>
        </pre>
      </ScrollRegion>
    </div>
  )
}
