// 이 파일은 loadHighlighter.ts에서 동적 import()로만 불러온다. 정적으로 import하면 lowlight·highlight.js가
// 첫 화면 번들에 들어가므로, 다른 곳에서 직접 import하지 않는다.
// 라이선스: lowlight(MIT), highlight.js(BSD-3-Clause). 언어 파일에는 저작권 주석이 없어 빌드 결과물에도 고지가 남지 않는다.
// 배포할 때는 두 라이선스 고지를 별도로 함께 제공해야 한다. (BSD-3-Clause 2항, MIT 고지 조건)
import { createLowlight } from 'lowlight'
import bash from 'highlight.js/lib/languages/bash'
import css from 'highlight.js/lib/languages/css'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import { hastToReact } from './hastToReact'
import type { Highlight } from './loadHighlighter'

// 6개 언어만 등록한다. 언어 정의에 있는 별칭(ts, tsx, js, jsx, html, sh 등)은 함께 등록된다.
const lowlight = createLowlight({ bash, css, javascript, json, typescript, xml })
lowlight.registerAlias({ bash: ['shell'] })

// 언어를 자동으로 추측하지 않는다. 등록되지 않은 언어나 언어 표시가 없는 코드는 null을 돌려줘 단색으로 둔다.
export const highlight: Highlight = (code, language) => {
  if (!lowlight.registered(language)) return null
  return hastToReact(lowlight.highlight(language, code).children)
}
