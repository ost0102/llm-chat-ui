import type { ReactNode } from 'react'

// lowlight가 돌려주는 hast 트리 중 이 변환에 필요한 부분만 적는다. (hast 타입 패키지에 직접 의존하지 않기 위해)
interface HastNode {
  type: string
  value?: string
  properties?: { className?: unknown }
  children?: HastNode[]
}

// lowlight 결과는 텍스트와 <span class="hljs-…">뿐이다. 그 밖의 노드(주석 등)는 버린다.
// span에는 class만 옮기고 다른 속성은 쓰지 않는다. 글자는 React가 이스케이프한다.
export function hastToReact(nodes: readonly HastNode[]): ReactNode[] {
  return nodes.map((node, index) => {
    if (node.type === 'text') return node.value ?? ''
    if (node.type === 'element') {
      const { className } = node.properties ?? {}
      return (
        <span key={index} className={Array.isArray(className) ? className.join(' ') : undefined}>
          {hastToReact(node.children ?? [])}
        </span>
      )
    }
    return null
  })
}
