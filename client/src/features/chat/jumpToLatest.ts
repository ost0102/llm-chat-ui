interface JumpButtonState {
  /** 최신 AI 응답의 시작 부분(머리글)이 대화 목록 화면 안에 보이는지 */
  latestTopVisible: boolean
  /** 사용자가 맨 아래 근처에 있는지 (useStickToBottom) */
  isPinned: boolean
  /** 최신 응답의 화면 출력이 끝났는지 (useTypewriter의 isFinished) */
  latestFinished: boolean
}

/**
 * "최신 응답으로 이동" 버튼 표시 조건.
 * - 최신 응답의 시작이 이미 보이면 이동할 필요가 없으므로 숨긴다. (이동한 직후에도 자연히 사라진다)
 * - 위로 올려서 읽는 중이면 표시한다.
 * - 맨 아래에 있어도 응답이 길어 시작 부분이 밀려 올라갔다면, 출력이 끝난 뒤에 표시한다.
 *   (출력 중에 나타났다 사라지기를 반복하지 않게)
 */
export function shouldShowJumpButton({ latestTopVisible, isPinned, latestFinished }: JumpButtonState): boolean {
  if (latestTopVisible) return false
  return !isPinned || latestFinished
}
