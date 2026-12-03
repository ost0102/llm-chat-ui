import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, searchForWorkspaceRoot } from 'vite'

const sharedDir = fileURLToPath(new URL('../shared', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // server와 같은 타입·상수 파일을 쓰기 위한 별칭. tsconfig.app.json의 paths와 짝을 맞춘다.
    alias: { '@shared': sharedDir },
  },
  server: {
    // 브라우저는 같은 출처(/api)로만 요청하고, Vite가 Express로 넘긴다.
    // CORS 설정이 필요 없고, 클라이언트 코드에 서버 주소나 키가 들어가지 않는다.
    // API_PROXY_TARGET은 서버 포트를 바꿔 테스트할 때만 쓴다. 이 값은 Vite(Node)에서만 읽혀 번들에 포함되지 않는다.
    proxy: {
      '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:8787',
    },
    // Vite는 기본으로 client 폴더 밖 파일을 제공하지 않는다. shared 폴더만 추가로 허용한다.
    fs: {
      allow: [searchForWorkspaceRoot(process.cwd()), sharedDir],
    },
  },
})
