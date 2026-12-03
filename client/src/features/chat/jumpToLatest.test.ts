import { describe, expect, it } from 'vitest'
import { shouldShowJumpButton } from './jumpToLatest'

describe('shouldShowJumpButton', () => {
  it.each([
    // [최신 응답 시작이 보임, 맨 아래 고정, 출력 끝남, 기대값, 상황]
    [true, true, true, false, '짧은 응답이 끝남 (시작이 보임)'],
    [true, false, false, false, '이동 버튼을 누른 직후 (응답 시작이 보임)'],
    [false, false, false, true, '위로 올려서 이전 대화를 읽는 중'],
    [false, false, true, true, '위로 올려서 읽는 중 (응답 끝남)'],
    [false, true, false, false, '맨 아래에서 긴 응답이 아직 출력되는 중'],
    [false, true, true, true, '맨 아래에서 긴 응답이 끝남'],
  ])('보임=%s 고정=%s 끝남=%s → %s (%s)', (latestTopVisible, isPinned, latestFinished, expected) => {
    expect(shouldShowJumpButton({ latestTopVisible, isPinned, latestFinished })).toBe(expected)
  })
})
