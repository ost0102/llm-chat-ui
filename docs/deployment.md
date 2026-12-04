# Vercel 배포

[README로 돌아가기](../README.md)

공개 데모는 Vercel Hobby 플랜에 **데모 모드로만** 배포합니다. Vercel에는 OpenAI API 키를 등록하지 않습니다.

## 구성: Vercel Services

프로젝트 하나에 서비스 두 개를 둡니다. [Vercel Services](https://vercel.com/docs/services)는 Beta이고 모든 플랜에서 쓸 수 있습니다.

| 서비스 | 폴더 | 공개 경로 | 빌드 |
| --- | --- | --- | --- |
| `client` | `client/` | `/` (아래 전부) | `npm run build` (타입 검사 + Vite) 뒤 라이선스 고지를 `dist/third-party-notices.txt`로 복사 |
| `server` | `server/` | `/api/*` | `tsc --noEmit`으로 타입 검사만 함(파일을 만들지 않음). 진입점 `src/vercel.ts`는 Vercel이 TypeScript를 변환 |

`vercel.json`의 `rewrites`는 위에서부터 순서대로 적용됩니다. `/api/(.*)`가 먼저 `server`로 가고, 나머지는 `client`로 갑니다. 서비스로 넘어간 요청은 그 서비스 안에서 끝납니다. 그래서 없는 `/api/...` 경로는 화면이 아니라 서버의 404가 됩니다.

| 파일 | 역할 |
| --- | --- |
| `vercel.json` | 서비스 두 개와 경로 규칙 |
| `server/src/vercel.ts` | 배포 진입점. 데모 모드를 코드로 고정 |
| `server/src/vercel.test.ts` | 환경 변수와 상관없이 데모 모드인지 검사 |
| `scripts/check-deployment.mjs` | 배포된 주소 점검 스크립트 |

### 확인한 것과 확인이 필요한 것

| 항목 | 상태 |
| --- | --- |
| 요청 경로 | 문서: "서비스는 원래 요청 경로를 받는다. `GET /api/users`는 `/users`가 아니라 `/api/users`로 도착한다." Express 라우트(`/api/chat`, `/api/health`)와 맞음 |
| 서비스 간 호출(바인딩) | 필요 없음. 브라우저가 같은 도메인의 `/api/chat`을 부르고, 서버끼리 부르는 코드는 없음 |
| Express 진입점 | 첫 배포에서 확인됨: Vercel은 **빌드 전에** 진입점 파일이 있는지 검사함. 그래서 저장소에 있는 `src/vercel.ts`를 지정함 ([배포 기록](#배포-기록) 참고) |
| `shared/` (두 서비스 폴더 밖) | **확인 필요.** 아래 참고 |
| Vite 서비스의 정적 파일 제공 | **확인 필요.** Services 문서에 Vite 예시가 없음. 이 앱은 화면이 `/` 하나라 SPA 경로 대체 규칙은 넣지 않음 |

### `shared/` 처리

- `client`: Vite가 빌드할 때 `@shared` 별칭으로 `../shared`를 번들에 넣습니다. 실행 중에는 `shared`가 필요 없습니다. 조건은 **빌드가 폴더 밖을 읽을 수 있는지**뿐입니다.
- `server`: 진입점 `src/vercel.ts`를 Vercel이 직접 변환합니다. 서버 코드는 실행 중에 `shared/demo.ts`(예시 질문 목록)와 `shared/chat.ts`(`isTerminalEvent`, 요청 제한 상수)의 **값**을 씁니다. 그래서 Vercel이 진입점에서 따라간 import 중 서비스 폴더 밖 파일(`../../shared/*.ts`)도 변환해 함수에 넣어야 합니다. 나머지 `shared` import는 `import type`이라 변환할 때 사라집니다.
  - 서비스 빌드 명령 `tsc --noEmit`도 `../shared`를 읽습니다. 폴더 밖을 읽을 수 없다면 실행 중에 깨지기 전에 **빌드 단계에서 먼저 실패**하므로, 원인이 로그에 분명히 남습니다.
  - 폴더 밖 파일이 함수에 들어가지 않으면 빌드는 성공해도 `/api/*`가 모듈을 찾지 못해 500이 됩니다. 배포 후 `/api/health`와 점검 스크립트로 바로 드러납니다.

프로젝트의 Root Directory에 대해서는 문서가 "기본적으로 빌드는 그 폴더 밖 파일에 접근할 수 있다"고 하고, 이를 끄는 설정("Include files outside the root directory in the Build Step")이 있습니다. 서비스에도 같은 규칙이 적용되는지, 함수 번들에 폴더 밖 import가 들어가는지는 Services 문서에 없어 재배포에서 확인합니다.

안 될 때의 대안:

| 방법 | 장점 | 단점 |
| --- | --- | --- |
| 1. 프로젝트 설정 "Include files outside the root directory" 켜기 | 코드 변경 없음 | 서비스에 적용되는지 문서에 없음 |
| 2. 저장소에 진입 파일(예: `server/vercel-entry.js`)을 두고, 그 파일이 빌드에서 `tsc`로 만든 `dist/server/src/vercel.js`를 불러오게 함 | 진입점 존재 검사를 통과함. `shared`가 `server/dist/shared`로 컴파일되어 실행 중에는 폴더 밖이 필요 없음 | 빌드 산출물 경로를 손으로 맞춰야 함. 빌드에서 폴더 밖을 읽을 수 있어야 하는 조건은 같음 |
| 3. 서비스 `root`를 저장소 루트(`.`)로 두고 `entrypoint`·명령을 하위 폴더 경로로 지정 | `shared`가 서비스 안에 들어옴 | 서비스마다 저장소 전체가 대상이 되고, 설치 명령을 직접 지정해야 함 |
| 4. Services 대신 프로젝트 하나 + Express 기본 지원(빌드 결과를 `public/`으로) | 폴더 밖 문제가 없음. 로컬에서 같은 방식으로 검증해 봄 | Vercel 가져오기 화면이 제안한 구성과 다름 |
| 5. `shared`를 각 서비스 안에 복사해 커밋 | 어떤 환경에서도 동작 | 같은 코드가 세 곳에 생겨 어긋날 위험 |

### 데모 모드 고정

`server/src/vercel.ts`는 `DEMO_MODE` 환경 변수를 읽지 않고 `demoMode: true`로 앱을 만듭니다. 배포 후 `GET /api/health`가 `{"status":"ok","demoMode":true}`이면 데모 모드입니다.

혹시 Vercel이 `entrypoint`를 무시하고 `src/index.ts`(로컬용)를 실행하더라도, `DEMO_MODE`가 비어 있으면 데모 모드입니다. 로컬 개발(`npm run dev`)은 지금처럼 `src/index.ts`와 `server/.env`를 씁니다.

## 로컬에서 미리 확인한 것

Vercel과 같지는 않습니다. 서비스별 빌드 명령을 각 폴더에서 실행하고, `vercel.json`의 경로 규칙대로 나눠 보내는 작은 서버로 확인했습니다. 서버 진입점 `src/vercel.ts`는 `DEMO_MODE=false`인 상태에서 tsx로 TypeScript를 그대로 불러왔습니다. Vercel의 TypeScript 변환과 함수 번들링(폴더 밖 파일 포함 여부)은 재현하지 못했습니다.

| 항목 | 결과 |
| --- | --- |
| 서비스별 빌드 | 둘 다 성공. 화면 번들 크기·파일 이름이 기존 빌드와 같음. 서버 빌드(`tsc --noEmit`)는 파일을 만들지 않음 |
| 진입점 | default export가 Express 앱. `DEMO_MODE=false`여도 `demoMode: true` (단위 테스트로도 고정) |
| 점검 스크립트 6항목 | 모두 통과 (SSE 118회에 나눠 도착, thinking 40.0초 뒤 첫 글자, 생각 중 신호 5초 간격) |
| E2E 전체를 빌드 결과에 실행 | 77회 통과, 4회 건너뜀(깜빡임 방지 테스트, 아래 참고) |
| 메인 스크립트를 막고 빌드 결과 열기 | 인라인 스크립트만으로 테마 적용 (저장된 어둡게, 저장된 밝게, OS 다크 3가지) |

## 배포 기록

### 1차 배포 실패: 진입점 파일 없음 (빌드 전)

```text
Error: [ENTRYPOINT_NOT_FOUND] Service "server" has entrypoint "dist/server/src/vercel.js" but that path does not exist.
```

- **원인**: 처음에는 서버를 빌드 단계에서 `tsc`로 컴파일하고, 그 결과 파일(`dist/server/src/vercel.js`)을 진입점으로 지정했습니다. 그런데 Vercel은 **빌드를 시작하기 전에** 진입점 파일이 저장소에 있는지 검사합니다. `dist/`는 빌드가 만드는 폴더이고 Git에도 올리지 않으므로 그 시점에는 없습니다. 문서에 없는 동작이라 추측으로 정했던 부분이었습니다.
- **해결**:
  - 진입점을 저장소에 있는 `src/vercel.ts`로 바꾸고, TypeScript 변환은 Vercel이 맡게 했습니다.
  - 서버 빌드 명령은 파일을 만들 필요가 없어져 `tsc --noEmit`(타입 검사만)으로 바꿨습니다. 타입 오류가 있으면 배포 전에 막고, `shared`를 읽지 못하면 빌드 단계에서 실패하게 하려는 것입니다.
  - 쓰지 않게 된 `server/tsconfig.build.json`은 지웠습니다.
- **남은 확인**: Vercel이 `src/vercel.ts`에서 따라간 `../../shared/*.ts`(서비스 폴더 밖)를 함수에 넣는지. 재배포 후 `/api/health`와 점검 스크립트로 확인합니다. 안 되면 위 대안 2번을 씁니다.

## 실행 시간과 사용량

- 서비스는 Vercel Functions와 같은 제한과 과금 방식을 따릅니다. Hobby 최대 실행 시간은 300초입니다.
- 가장 긴 데모 응답은 "느린 응답" 시나리오의 약 128초, thinking은 약 53초라 모두 들어갑니다. 그래서 `maxDuration`은 따로 정하지 않았습니다.
- 대기하는 동안에는 Active CPU가 과금되지 않지만 메모리 사용량은 계속 쌓입니다.
- Hobby는 요금이 청구되지 않는 대신, 포함 사용량을 넘으면 배포가 멈추고(`503 DEPLOYMENT_PAUSED`) 보통 30일을 기다려야 합니다. 자동으로 다시 켜지지 않습니다. 서비스 요청은 Hobby에 월 1,000,000회가 포함됩니다.

## 남용 보호 (비용 없음)

1. **방화벽 요청 제한 규칙**: Hobby는 프로젝트당 사용자 규칙 3개, 그중 요청 제한 규칙 1개를 쓸 수 있습니다.
   - 대상: 경로가 `/api/chat`으로 시작하는 POST
   - 기준: IP당 60초에 20회, 동작은 429
   - 사람이 쓰는 속도로는 걸리지 않습니다. 응답 하나가 끝나기 전에는 다음 질문을 보낼 수 없기 때문입니다.
2. **Attack Mode**: 대량 요청이 들어오면 방화벽 화면에서 켭니다. 모든 플랜에서 무료이고, 막힌 요청은 사용량에 들어가지 않습니다.
3. **이미 있는 서버 제한**: 요청 본문 100KB, 메시지 50개, 메시지당 4,000자. 데모 응답은 길이가 정해져 있어 300초를 넘지 않습니다.
4. **사용량 확인**: 대시보드의 Usage에서 가끔 확인합니다.

E2E 한 번에 실제 `/api/chat` 요청은 34회이고 1분 안에 모두 보냅니다(로컬 측정). 요청 제한 규칙을 켠 채 배포 주소로 E2E를 돌리면 일부가 429로 실패하므로, E2E를 돌리는 동안에는 규칙 동작을 잠시 Log로 바꿉니다.

서버 안의 요청 제한(express-rate-limit)은 데모 모드에서 쓰지 않습니다. 함수 인스턴스마다 메모리가 따로라 여러 인스턴스에 걸친 남용을 막지 못하기 때문입니다.

## Vercel 화면에서 할 일

1. https://vercel.com/new 에서 GitHub 저장소 `ost0102/llm-chat-ui`를 가져옵니다(Import).
2. Vercel이 서비스 두 개(client, server)를 감지하면 저장소의 `vercel.json`을 그대로 씁니다. 화면에서 서비스 설정을 따로 바꾸지 않습니다.
3. **Environment Variables: 아무것도 넣지 않습니다.** `OPENAI_API_KEY`, `DEMO_MODE` 모두 필요 없습니다.
4. Deploy를 누릅니다.
5. Settings → Build and Deployment
   - Node.js Version을 **24.x**로 바꿉니다. 새 프로젝트 기본값은 26.x인데, 개발과 테스트는 24에서 했습니다.
   - Root Directory 항목의 "Include files outside the root directory in the Build Step"이 켜져 있는지 봅니다(기본값은 켜짐).
   - 바꾼 것이 있으면 다시 배포합니다.
6. Settings → Deployment Protection
   - Vercel Authentication(기본값)을 그대로 둡니다. 미리보기 주소는 로그인해야 보이고, 운영 주소는 공개입니다.
   - 미리보기 주소로 E2E를 돌리려면 Protection Bypass for Automation에서 비밀 값을 만듭니다. 이 값은 저장소에 올리지 않습니다.
7. Firewall → 요청 제한 규칙을 추가합니다 (위 "남용 보호" 1번).

## 미리보기(Preview)와 운영(Production) 주소

| | 언제 만들어지나 | 주소 | 기본 공개 여부 |
| --- | --- | --- | --- |
| 운영 | `main` 브랜치에 push | `<이름>.vercel.app` (항상 최신 운영 배포) | 공개 |
| 미리보기 | 다른 브랜치에 push, PR | 브랜치 주소(그 브랜치의 최신), 커밋 주소(그 배포에 고정) | Vercel 로그인 필요 |

배포마다 생기는 긴 주소(해시가 들어간 주소)도 보호될 수 있습니다. **면접관에게는 운영 주소 `<이름>.vercel.app`을 공유합니다.** 로그인 없이 열리고, 새로 배포해도 바뀌지 않습니다.

## 배포 주소로 점검하기

```bash
# 브라우저 없이 점검 (약 1분)
node scripts/check-deployment.mjs https://<이름>.vercel.app

# E2E 전체 (로컬 서버를 띄우지 않음)
E2E_BASE_URL=https://<이름>.vercel.app npm run test:e2e

# 보호된 미리보기 주소
VERCEL_AUTOMATION_BYPASS_SECRET=<비밀 값> E2E_BASE_URL=https://<미리보기 주소> npm run test:e2e
```

Windows PowerShell에서는 `$env:E2E_BASE_URL="https://…"; npm run test:e2e` 형식으로 실행합니다.

**건너뛰는 테스트**: E2E의 "첫 화면 깜빡임 방지" 2개는 개발 서버 경로 `/src/main.tsx`를 막고 확인합니다. 빌드 결과에는 이 경로가 없어 막을 수 없으므로, 배포 주소로 실행하면 통과가 아니라 건너뜀(skipped)으로 표시됩니다. 화면 크기 2가지라 4회입니다. 배포 환경에서는 점검 스크립트가 인라인 스크립트 위치를 확인하고, 빌드 결과에서의 동작은 위 "로컬에서 미리 확인한 것"에서 따로 확인했습니다.

## 배포 후 직접 확인할 것

- [ ] Vercel 빌드 로그에서 두 서비스 모두 빌드 성공 (`ENTRYPOINT_NOT_FOUND`, `shared`를 찾지 못한다는 오류가 없는지)
- [ ] `https://<이름>.vercel.app/api/health` → `{"status":"ok","demoMode":true}`
- [ ] `node scripts/check-deployment.mjs https://<이름>.vercel.app` → 모두 통과
- [ ] 예시 질문을 눌러 답이 한 글자씩 나오는지
- [ ] 시나리오 "오래 생각"으로 40초 이상 기다린 뒤 답이 나오는지 ("생각하는 중 · N초"가 올라감)
- [ ] 시나리오 "응답 멈춤"이 30초 뒤 타임아웃 안내로 끝나는지
- [ ] 어둡게로 바꾸고 새로고침했을 때 밝은 화면이 잠깐도 보이지 않는지
- [ ] 코드가 있는 답에서 문법 강조가 되고, 개발자 도구 Network에 `highlighter-*.js`가 답이 나온 뒤에 받아지는지
- [ ] `https://<이름>.vercel.app/third-party-notices.txt`가 열리는지
- [ ] `https://<이름>.vercel.app/api/없는경로`가 화면이 아니라 404인지
- [ ] 키보드만으로 질문 보내기, NVDA로 완료 안내 듣기
- [ ] 휴대폰(실제 기기)에서 열어 보기
- [ ] 시크릿 창(로그인 안 된 상태)에서 운영 주소가 열리는지
- [ ] E2E: `E2E_BASE_URL=… npm run test:e2e` (요청 제한 규칙은 잠시 Log로)

## 참고한 Vercel 공식 문서

- Services: https://vercel.com/docs/services , https://vercel.com/docs/services/config-reference , https://vercel.com/docs/services/routing , https://vercel.com/docs/services/bindings , https://vercel.com/docs/services/pricing
- vercel.json: https://vercel.com/docs/project-configuration/vercel-json
- 빌드 설정(Root Directory, 폴더 밖 파일): https://vercel.com/docs/builds/configure-a-build
- Express on Vercel: https://vercel.com/docs/frameworks/backend/express
- Express 배포 가이드(스트리밍): https://vercel.com/kb/guide/ship-a-express-app-on-vercel
- 스트리밍: https://vercel.com/docs/functions/streaming-functions
- 함수 제한과 실행 시간: https://vercel.com/docs/functions/limitations , https://vercel.com/docs/functions/configuring-functions/duration
- Node.js 버전: https://vercel.com/docs/functions/runtimes/node-js/node-js-versions
- Hobby 플랜: https://vercel.com/docs/plans/hobby
- 함수 사용량과 초과 시 정지: https://vercel.com/docs/functions/usage-and-pricing
- 배포 환경과 미리보기 주소: https://vercel.com/docs/deployments/environments
- 배포 보호: https://vercel.com/docs/deployment-protection , https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation
- 방화벽: https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting , https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules , https://vercel.com/docs/vercel-firewall/attack-mode
