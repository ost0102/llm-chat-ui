import type { ReactNode } from 'react'

/** 강조한 코드를 돌려준다. 지원하지 않는 언어면 null */
export type Highlight = (code: string, language: string) => ReactNode[] | null

type Importer = () => Promise<{ highlight: Highlight }>

// 강조 모듈은 처음 필요할 때 한 번만 불러온다. 불러오는 중이면 같은 Promise를 함께 기다린다.
// 실패하면 null로 끝내고 다시 시도하지 않는다. (브라우저도 실패한 동적 import를 같은 결과로 기억한다)
// 실패해도 예외를 던지지 않으므로, 코드 블록은 단색으로 그대로 보인다.
export function createHighlighterLoader(importer: Importer) {
  let loaded: Highlight | null | undefined // undefined: 아직 안 불러옴, null: 실패
  let pending: Promise<Highlight | null> | undefined

  return {
    /** 이미 불러왔으면 바로 돌려준다. (두 번째 코드 블록부터는 단색 → 강조로 깜빡이지 않게) */
    peek: (): Highlight | null => loaded ?? null,
    load(): Promise<Highlight | null> {
      pending ??= importer().then(
        (module) => (loaded = module.highlight),
        () => (loaded = null),
      )
      return pending
    },
  }
}

export const highlighterLoader = createHighlighterLoader(() => import('./highlighter'))
