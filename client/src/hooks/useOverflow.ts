import { useEffect, useState } from 'react'

/**
 * 요소가 지정한 방향으로 넘쳐서 스크롤이 생겼는지 알려 준다.
 * 스크롤이 있을 때만 tabindex를 주기 위해 쓴다(스크롤이 없는 코드 블록까지 Tab 정지점이 되면 오히려 불편하다).
 */
export function useOverflow<T extends HTMLElement>(axis: 'x' | 'y') {
  const [element, setElement] = useState<T | null>(null)
  const [isOverflowing, setIsOverflowing] = useState(false)

  useEffect(() => {
    if (!element || typeof ResizeObserver === 'undefined') return

    const check = () =>
      setIsOverflowing(
        axis === 'x' ? element.scrollWidth > element.clientWidth : element.scrollHeight > element.clientHeight,
      )

    // 컨테이너 크기가 그대로여도 내용(스트리밍 텍스트, 새 메시지)이 커지면 넘칠 수 있어 자식도 관찰한다.
    // ResizeObserver는 observe 직후 한 번 콜백을 호출하므로 첫 측정도 여기서 된다.
    const resizeObserver = new ResizeObserver(check)
    const observeAll = () => {
      resizeObserver.disconnect()
      resizeObserver.observe(element)
      for (const child of element.children) resizeObserver.observe(child)
    }
    observeAll()

    // 자식이 바뀌면(빈 안내 문구 → 메시지 목록) 새 자식도 관찰한다.
    const mutationObserver = new MutationObserver(observeAll)
    mutationObserver.observe(element, { childList: true })

    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    }
  }, [element, axis])

  // ref 객체 대신 콜백 ref(setElement)를 돌려줘서, 요소가 마운트되는 시점에 effect가 다시 돈다.
  return { ref: setElement, isOverflowing }
}
