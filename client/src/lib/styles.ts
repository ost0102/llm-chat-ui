// 모든 인터랙티브 요소가 같은 포커스 표시를 쓰도록 한곳에 둔다.
// ring(box-shadow) 대신 outline을 쓰는 이유: Windows 고대비 모드(forced-colors)에서 box-shadow는 사라지지만 outline은 남는다.
export const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700'

// overflow가 있는 컨테이너 안쪽에 그리는 포커스 표시. 바깥쪽에 그리면 부모의 overflow-hidden에 잘린다.
export const focusRingInset =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700'
