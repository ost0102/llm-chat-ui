import { useCallback, useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

// 맨 아래에서 이 거리 안이면 "맨 아래 근처"로 본다.
export const STICK_THRESHOLD_PX = 80

/**
 * 사용자가 맨 아래 근처에 있을 때만 새 내용을 따라 자동 스크롤한다.
 * 위로 올려서 읽는 중이면(고정 해제) 따라가지 않는다.
 */
export function useStickToBottom<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null)
  const [isPinned, setIsPinned] = useState(true)
  // ResizeObserver 콜백은 렌더와 무관하게 불리므로 최신 값을 ref로도 들고 있는다.
  const pinnedRef = useRef(true)
  const lastScrollTopRef = useRef(0)
  const behavior: ScrollBehavior = usePrefersReducedMotion() ? 'auto' : 'smooth'

  const setPinned = useCallback((pinned: boolean) => {
    pinnedRef.current = pinned
    setIsPinned(pinned)
  }, [])

  const scrollToBottom = useCallback(() => {
    setPinned(true)
    element?.scrollTo({ top: element.scrollHeight, behavior })
  }, [element, behavior, setPinned])

  // 고정 여부는 사용자의 스크롤로만 바뀐다.
  useEffect(() => {
    if (!element) return
    const handleScroll = () => {
      const distance = element.scrollHeight - element.scrollTop - element.clientHeight
      if (distance <= STICK_THRESHOLD_PX) setPinned(true)
      // 위로 움직였을 때만 해제한다. 자동 스크롤(부드러운 스크롤 포함)은 항상 아래로만 움직이므로,
      // 애니메이션 도중의 중간 위치 때문에 고정이 풀리지 않는다.
      else if (element.scrollTop < lastScrollTopRef.current) setPinned(false)
      lastScrollTopRef.current = element.scrollTop
    }
    element.addEventListener('scroll', handleScroll, { passive: true })
    return () => element.removeEventListener('scroll', handleScroll)
  }, [element, setPinned])

  // 내용이 커질 때(새 메시지, 스트리밍 글자)와 목록 자체가 작아질 때(아래에 이동 버튼이 나타남)
  // 고정 상태면 맨 아래를 유지한다.
  useEffect(() => {
    if (!element || typeof ResizeObserver === 'undefined') return
    const follow = () => {
      if (pinnedRef.current) element.scrollTo({ top: element.scrollHeight, behavior })
    }
    const resizeObserver = new ResizeObserver(follow)
    const observeChildren = () => {
      resizeObserver.disconnect()
      resizeObserver.observe(element)
      for (const child of element.children) resizeObserver.observe(child)
    }
    observeChildren()
    const mutationObserver = new MutationObserver(observeChildren)
    mutationObserver.observe(element, { childList: true })
    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    }
  }, [element, behavior])

  return { ref: setElement, element, isPinned, scrollToBottom }
}
