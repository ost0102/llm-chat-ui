import { Children, createContext, isValidElement, memo, useContext, type ReactNode } from 'react'
import Markdown, { type Components, type ExtraProps } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ScrollRegion } from '../../../components/common/ScrollRegion'
import { focusRing } from '../../../lib/styles'
import { isFenceClosed } from '../highlight/codeFence'
import { CodeBlock } from './CodeBlock'

// ── 원시 HTML을 렌더링하지 않는 근거 (react-markdown 10.1 readme 기준) ─────────────
// 1. rehypePlugins에 rehype-raw를 넣지 않는다. react-markdown은 rehype-raw가 있을 때만 HTML을 실제 요소로 만들고,
//    그 외에는 HTML을 이스케이프해 글자 그대로 보여 준다. (<img onerror>도 요소가 아니라 텍스트가 됨)
// 2. skipHtml은 기본값(false)으로 둔다. true면 HTML을 아예 지워서, 모델이 "<br>"을 설명하는 문장 일부가 사라질 수 있다.
// 3. urlTransform을 지정하지 않는다. 기본값 defaultUrlTransform이 javascript: 같은 위험한 URL을 비운다.
// 4. remark-gfm은 표·취소선 같은 문법만 추가하고 HTML 처리에는 관여하지 않는다.
// 이 동작은 MarkdownRenderer.test.tsx에서 고정한다.

function extractCode(children: ReactNode): { code: string; language: string | null } {
  const child = Children.toArray(children)[0]
  if (isValidElement<{ className?: string; children?: ReactNode }>(child)) {
    const language = /language-([\w-]+)/.exec(child.props.className ?? '')?.[1] ?? null
    return { code: String(child.props.children ?? '').replace(/\n$/, ''), language }
  }
  return { code: '', language: null }
}

// 코드 블록 강조 시점을 정하기 위해 원문과 출력 완료 여부를 pre까지 전달한다.
const SourceContext = createContext({ source: '', isComplete: true })

// 문법 강조는 코드 블록이 닫혔거나(닫는 펜스까지 출력됨) 응답 출력이 끝난 뒤에만 한다.
function Pre({ children, node }: { children?: ReactNode } & ExtraProps) {
  const { source, isComplete } = useContext(SourceContext)
  const start = node?.position?.start.offset
  const end = node?.position?.end.offset
  const ready = isComplete || (start !== undefined && end !== undefined && isFenceClosed(source.slice(start, end)))
  return <CodeBlock {...extractCode(children)} ready={ready} />
}

// 메시지 안의 제목은 페이지 제목 구조(h1 페이지, h2 대화 내용, h3 메시지) 아래로 내린다.
// 줄 길이 제한(약 68ch)과 넉넉한 줄 간격(leading-8)은 글 읽기용 요소에만 건다. 코드 블록·표는 넓게 쓴다.
const proseWidth = 'max-w-[68ch]'
// 한글 줄바꿈: 낱말 중간이 아니라 띄어쓰기에서만 바꾼다(break-keep).
// 다만 띄어쓰기 없는 긴 문자열(URL, 인라인 코드, 긴 영어 이름)은 그러면 넘치므로, 한 줄에 안 들어갈 때만
// 아무 곳에서나 강제로 바꾼다(wrap-anywhere = overflow-wrap: anywhere). break-word와 달리 최소 폭 계산에도
// 반영되어 표 칸이 긴 URL 때문에 넓어지지 않는다. 코드 블록(pre)에는 걸지 않는다(가로 스크롤로 원문 유지).
const proseWrap = 'break-keep wrap-anywhere'
const headingClass = `mt-4 mb-2 font-semibold text-fg ${proseWidth}`

const components: Components = {
  h1: ({ children }) => <h4 className={headingClass}>{children}</h4>,
  h2: ({ children }) => <h5 className={headingClass}>{children}</h5>,
  h3: ({ children }) => <h6 className={headingClass}>{children}</h6>,
  h4: ({ children }) => <h6 className={headingClass}>{children}</h6>,
  h5: ({ children }) => <h6 className={headingClass}>{children}</h6>,
  h6: ({ children }) => <h6 className={headingClass}>{children}</h6>,
  p: ({ children }) => <p className={`my-3 leading-8 first:mt-0 last:mb-0 ${proseWidth} ${proseWrap}`}>{children}</p>,
  ul: ({ children }) => <ul className={`my-3 list-disc space-y-1 pl-6 leading-8 ${proseWidth} ${proseWrap}`}>{children}</ul>,
  ol: ({ children }) => <ol className={`my-3 list-decimal space-y-1 pl-6 leading-8 ${proseWidth} ${proseWrap}`}>{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className={`my-3 border-l-4 border-line pl-4 text-fg-muted ${proseWidth}`}>{children}</blockquote>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      className={`rounded-sm font-medium text-accent-text underline underline-offset-2 hover:decoration-2 ${focusRing}`}
    >
      {children}
    </a>
  ),
  code: ({ className, children }) => (
    <code className={className ?? 'rounded bg-surface-muted px-1 py-0.5 font-mono text-[0.9em] text-fg'}>
      {children}
    </code>
  ),
  pre: Pre,
  table: ({ children }) => (
    <ScrollRegion label="표" className="my-3">
      <table className="min-w-full border-collapse text-sm">{children}</table>
    </ScrollRegion>
  ),
  // min-w-28 + break-keep: 좁은 화면에서 칸이 한 글자 폭까지 줄어 세로로 끊기는 것을 막는다.
  // wrap-anywhere: 칸 안의 긴 URL·코드는 강제로 줄을 바꾼다. 그래도 표가 넘치면 ScrollRegion이 키보드 가로 스크롤을 제공한다.
  th: ({ children }) => (
    <th scope="col" className="min-w-28 border border-line bg-surface-muted px-3 py-2 text-left font-semibold break-keep wrap-anywhere">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="min-w-28 border border-line px-3 py-2 align-top break-keep wrap-anywhere">{children}</td>
  ),
}

const remarkPlugins = [remarkGfm]

// 스트리밍 중에는 프레임마다 다시 그려지므로, 같은 텍스트면 파싱을 건너뛰도록 memo로 감싼다.
// isComplete: 내용이 더 늘어나지 않는지(응답 출력 완료). 기본값은 완성된 글로 본다.
export const MarkdownRenderer = memo(function MarkdownRenderer({
  content,
  isComplete = true,
}: {
  content: string
  isComplete?: boolean
}) {
  return (
    <div className="text-fg">
      <SourceContext value={{ source: content, isComplete }}>
        <Markdown remarkPlugins={remarkPlugins} components={components}>
          {content}
        </Markdown>
      </SourceContext>
    </div>
  )
})
