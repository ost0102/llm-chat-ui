import { useEffect, useState } from 'react'

/** id로 찾은 요소가 root(스크롤 컨테이너) 안에 보이는지. 요소나 IntersectionObserver가 없으면 true로 둔다. */
export function useIsInView(targetId: string | null, root: Element | null): boolean {
  const [isInView, setIsInView] = useState(true)

  useEffect(() => {
    const target = targetId ? document.getElementById(targetId) : null
    if (!target || !root || typeof IntersectionObserver === 'undefined') return
    // observe 직후 현재 상태로 한 번 콜백이 불린다.
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry?.isIntersecting ?? true), { root })
    observer.observe(target)
    return () => observer.disconnect()
  }, [targetId, root])

  return isInView
}
