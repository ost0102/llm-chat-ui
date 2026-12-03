// 데모 모드 응답. 화면 테스트에 필요한 요소를 골고루 넣었다.
// - 1: 문단 + 순서 없는 목록 + 짧은 코드 블록
// - 2: 순서 있는 목록 + 긴 줄이 있는 코드 블록(가로 스크롤 확인용)
// - 3: 표(remark-gfm) + 인라인 코드 + 코드 블록 2개
export const MOCK_RESPONSES: readonly string[] = [
  `웹 접근성에서 **포커스 표시**는 키보드 사용자가 현재 위치를 알 수 있게 해 주는 핵심 요소입니다.

자주 놓치는 부분은 다음과 같습니다.

- \`outline: none\`만 적용하고 대체 스타일을 주지 않는 경우
- 배경색과 포커스 색의 명도 대비가 부족한 경우
- 마우스 클릭에도 포커스 링이 보여서 디자인 단계에서 지워 버리는 경우

마지막 문제는 \`:focus-visible\`로 해결할 수 있습니다.

\`\`\`css
button:focus-visible {
  outline: 3px solid #1d4ed8;
  outline-offset: 2px;
}
\`\`\`

이렇게 하면 키보드로 이동할 때만 포커스 링이 표시됩니다.`,

  `스트리밍 응답을 React에서 다루는 순서를 정리하면 다음과 같습니다.

1. \`fetch\`로 요청하고 \`response.body\`에서 리더를 얻습니다.
2. \`TextDecoder\`로 바이트를 문자열로 바꿉니다.
3. 빈 줄(\`\\n\\n\`)을 기준으로 이벤트를 나눕니다.
4. 이벤트 이름에 따라 상태를 갱신합니다.

\`\`\`ts
const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
while (true) {
  const { value, done } = await reader.read()
  if (done) break
  buffer += value // 이벤트 경계(\\n\\n)가 청크 중간에 올 수 있으므로 버퍼에 이어 붙인 뒤 나눈다
}
\`\`\`

청크 경계와 이벤트 경계가 일치하지 않는다는 점이 가장 흔한 실수입니다.`,

  `\`aria-live\`의 두 값은 이렇게 구분해서 씁니다.

| 값 | 안내 시점 | 사용 예 |
| --- | --- | --- |
| \`polite\` | 현재 읽던 내용을 마친 뒤 | 응답 완료, 복사 완료 |
| \`assertive\` | 즉시 끼어들어 안내 | 오류, 타임아웃 |

live region은 **처음부터 DOM에 있어야** 변화가 안내됩니다.

\`\`\`html
<div class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>
\`\`\`

나중에 조건부로 렌더링하면 첫 안내가 누락될 수 있습니다. 같은 문장을 다시 안내하려면 내용을 비운 뒤 다시 넣습니다.

\`\`\`ts
region.textContent = ''
requestAnimationFrame(() => { region.textContent = message })
\`\`\``,
]
