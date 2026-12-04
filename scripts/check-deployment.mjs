// 배포된 주소에서 브라우저 없이 확인할 수 있는 것을 점검한다. Node 기본 기능만 쓴다.
// 사용법: node scripts/check-deployment.mjs https://<배포 주소> [--skip-thinking]
// 보호된 미리보기 주소는 VERCEL_AUTOMATION_BYPASS_SECRET 환경 변수를 함께 준다.
//
// 1. /api/health가 데모 모드인지
// 2. index.html에 테마 깜빡임 방지 인라인 스크립트가 메인 스크립트보다 먼저 있는지
// 3. 문법 강조 모듈이 별도 파일로 나뉘어 있고 받아지는지
// 4. 라이선스 고지(/third-party-notices.txt)가 있는지
// 5. SSE가 모아서 한 번에 오지 않고 조금씩 도착하는지 (normal 시나리오)
// 6. thinking 시나리오(첫 글자 전 40초)가 끊기지 않고 끝나는지, 그동안 생각 중 신호가 계속 오는지
const base = process.argv[2]?.replace(/\/$/, '')
if (!base) {
  console.error('사용법: node scripts/check-deployment.mjs https://<배포 주소> [--skip-thinking]')
  process.exit(2)
}
const skipThinking = process.argv.includes('--skip-thinking')
const headers = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
  ? { 'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
  : {}

let failed = 0
const pass = (name, detail) => console.log(`✅ ${name}${detail ? ` — ${detail}` : ''}`)
const fail = (name, detail) => {
  failed++
  console.log(`❌ ${name}${detail ? ` — ${detail}` : ''}`)
}

async function get(path) {
  const res = await fetch(base + path, { headers })
  return { res, text: await res.text() }
}

// 이벤트가 도착한 시각(요청 시작 기준 ms)과 이벤트 이름을 기록한다. 네트워크 읽기 단위도 센다.
async function streamChat(scenario) {
  const started = performance.now()
  const res = await fetch(`${base}/api/chat?scenario=${scenario}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: '키보드 포커스 표시는 어떻게 만들어야 하나요?' }] }),
  })
  const events = []
  const reads = []
  const decoder = new TextDecoder()
  let buffer = ''
  for await (const chunk of res.body) {
    const at = performance.now() - started
    reads.push(at)
    buffer += decoder.decode(chunk, { stream: true })
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() ?? ''
    for (const block of blocks) {
      const name = /^event: (.+)$/m.exec(block)?.[1]
      if (name) events.push({ name, at })
    }
  }
  return { res, events, reads, total: performance.now() - started }
}

const seconds = (ms) => `${(ms / 1000).toFixed(1)}초`

// 1. 데모 모드
{
  const { res, text } = await get('/api/health')
  let body = null
  try {
    body = JSON.parse(text)
  } catch {}
  if (res.ok && body?.demoMode === true) pass('/api/health 데모 모드', text)
  else fail('/api/health 데모 모드', `${res.status} ${text.slice(0, 120)}`)
}

// 2·3. 첫 화면 HTML, 테마 인라인 스크립트, 문법 강조 조각
{
  const { res, text: html } = await get('/')
  if (!res.ok || !/text\/html/.test(res.headers.get('content-type') ?? '')) {
    fail('첫 화면 HTML', `${res.status} ${res.headers.get('content-type')}`)
  } else {
    const themeAt = html.indexOf('id="theme-init"')
    const mainAt = html.search(/<script type="module"[^>]*src=/)
    if (themeAt >= 0 && mainAt >= 0 && themeAt < mainAt) pass('테마 인라인 스크립트가 메인 스크립트보다 먼저 있음')
    else fail('테마 인라인 스크립트 위치', `theme-init ${themeAt}, main ${mainAt}`)

    const mainSrc = /<script type="module"[^>]*src="([^"]+)"/.exec(html)?.[1]
    const main = mainSrc ? await get(mainSrc.startsWith('/') ? mainSrc : `/${mainSrc}`) : null
    const chunk = main?.text.match(/highlighter-[\w-]+\.js/)?.[0]
    if (!chunk) {
      fail('문법 강조 모듈', '메인 스크립트에서 highlighter 조각 이름을 찾지 못함')
    } else {
      const { res: chunkRes, text: chunkText } = await get(`/assets/${chunk}`)
      const isJs = /javascript/.test(chunkRes.headers.get('content-type') ?? '')
      if (chunkRes.ok && isJs && !main.text.includes('createLowlight'))
        pass('문법 강조 모듈이 별도 파일로 받아짐', `${chunk}, ${(chunkText.length / 1024).toFixed(1)}KB`)
      else fail('문법 강조 모듈', `${chunkRes.status} ${chunkRes.headers.get('content-type')}`)
    }
  }
}

// 4. 라이선스 고지
{
  const { res, text } = await get('/third-party-notices.txt')
  if (res.ok && text.startsWith('# Third-Party Notices')) pass('라이선스 고지 /third-party-notices.txt', res.headers.get('content-type'))
  else fail('라이선스 고지 /third-party-notices.txt', `${res.status}`)
}

// 5. 스트리밍이 조금씩 도착하는지
{
  const { res, events, reads, total } = await streamChat('normal')
  const deltas = events.filter((e) => e.name === 'delta')
  const done = events.find((e) => e.name === 'done')
  const type = res.headers.get('content-type') ?? ''
  const firstDelta = deltas[0]?.at ?? Infinity
  // 버퍼링되면 첫 delta가 done 직전에 몰려서 온다. 첫 글자가 끝보다 충분히 먼저 와야 한다.
  const spread = done ? done.at - firstDelta : 0
  const detail = `읽기 ${reads.length}회, delta ${deltas.length}개, 첫 delta ${seconds(firstDelta)}, 완료 ${seconds(total)}`
  if (/text\/event-stream/.test(type) && done && reads.length >= 10 && spread > total * 0.5) pass('SSE가 조금씩 도착함', detail)
  else fail('SSE가 조금씩 도착함', `${type} / ${detail}`)
}

// 6. thinking 시나리오: 첫 글자 전 40초 동안 연결 유지
if (skipThinking) {
  console.log('⏭️  thinking 시나리오 건너뜀 (--skip-thinking)')
} else {
  console.log('… thinking 시나리오 확인 중 (약 1분)')
  const { events, total } = await streamChat('thinking')
  const thinking = events.filter((e) => e.name === 'thinking')
  const firstDelta = events.find((e) => e.name === 'delta')
  const done = events.find((e) => e.name === 'done')
  const gaps = events.map((e, i) => (i === 0 ? e.at : e.at - events[i - 1].at))
  const maxGap = Math.max(...gaps)
  const detail = `생각 중 신호 ${thinking.length}회, 첫 글자 ${seconds(firstDelta?.at ?? 0)}, 최대 간격 ${seconds(maxGap)}, 완료 ${seconds(total)}`
  if (done && firstDelta && firstDelta.at >= 40_000 && thinking.length >= 7 && maxGap < 10_000) pass('thinking 시나리오 완료', detail)
  else fail('thinking 시나리오 완료', detail)
}

console.log(failed ? `\n실패 ${failed}건` : '\n모두 통과')
process.exitCode = failed ? 1 : 0
