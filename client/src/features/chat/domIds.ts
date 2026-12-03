// 메시지 DOM id. 최신 응답으로 이동(포커스)과 화면 안에 보이는지 관찰할 때 같은 규칙을 쓴다.
export const messageDomId = (messageId: string) => `message-${messageId}`
export const messageTopDomId = (messageId: string) => `message-${messageId}-top`
