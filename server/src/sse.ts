import { once } from 'node:events'
import type { Response } from 'express'
import type { ChatStreamEvent } from '../../shared/chat.js'

export function openSseStream(res: Response): void {
  res.status(200)
  // EventSource 규격의 MIME 타입. 브라우저 개발자 도구도 이 값을 보고 EventStream 탭을 보여 준다.
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  // no-cache: 중간 캐시가 응답을 저장했다가 재사용하지 않게 한다.
  // no-transform: 프록시가 압축·변환하려고 응답을 모아 두는 것을 막는다.
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  // nginx는 기본으로 프록시 응답을 버퍼링한다. 배포 시 nginx 뒤에 있어도 바로 흘려보내게 한다.
  res.setHeader('X-Accel-Buffering', 'no')
  // Connection: keep-alive는 넣지 않는다. HTTP/1.1은 기본이 keep-alive이고,
  // HTTP/2에서는 연결별 헤더가 금지라 오히려 오류가 날 수 있다.

  // 첫 이벤트를 기다리지 않고 헤더를 먼저 보내서, 클라이언트가 "연결됨" 상태로 바로 넘어가게 한다.
  res.flushHeaders()
}

export async function sendEvent(
  res: Response,
  { event, data }: ChatStreamEvent,
  signal?: AbortSignal,
): Promise<void> {
  signal?.throwIfAborted()
  // JSON.stringify는 줄바꿈을 \n으로 이스케이프하므로 data가 여러 줄로 쪼개지지 않는다.
  const ok = res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  // 소켓 버퍼가 가득 차면 비워질 때까지 기다린다 (backpressure).
  // 연결이 끊기면 drain이 영원히 오지 않으므로 signal로 대기를 풀어 준다.
  if (!ok) await once(res, 'drain', { signal })
}
