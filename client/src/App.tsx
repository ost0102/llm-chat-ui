import { useEffect, useState } from 'react'

type Health = { status: 'ok'; demoMode: boolean }

// 개발 환경 확인용 임시 화면. 채팅 컴포넌트를 만들면서 교체한다.
function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? (res.json() as Promise<Health>) : Promise.reject(new Error(String(res.status)))))
      .then(setHealth)
      .catch(() => setFailed(true))
  }, [])

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 text-slate-900">
      <h1 className="text-2xl font-bold">AI 채팅</h1>
      <p className="mt-4">
        {failed && '서버에 연결하지 못했습니다.'}
        {!failed && !health && '서버 연결 확인 중…'}
        {health && `서버 연결됨 (${health.demoMode ? '데모 모드' : '실제 API 모드'})`}
      </p>
    </main>
  )
}

export default App
