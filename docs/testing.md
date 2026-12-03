# 테스트

[README로 돌아가기](../README.md)

## 개수 (README 작성 시점 실행 결과)

| 종류 | 도구 | 결과 |
| --- | --- | --- |
| 클라이언트 단위 테스트 | Vitest + Testing Library + jsdom | 21개 파일, 187개 통과 |
| 서버 단위 테스트 | Vitest | 8개 파일, 62개 통과 |
| E2E 테스트 | Playwright + axe-core | 5개 파일, 81회 실행 통과 |
| 타입 검사 · 린트 | TypeScript strict · ESLint(jsx-a11y strict) | 통과 |

E2E는 같은 테스트를 화면 크기와 테마별 프로젝트에서 반복 실행하므로, 실행 횟수로 셉니다.

| E2E 파일 | 실행 프로젝트 | 실행 횟수 |
| --- | --- | --- |
| `a11y.spec.ts` | 375px, 1280px, 375px 다크, 1280px 다크 | 10 × 4 = 40 |
| `syntax.spec.ts` | 375px, 1280px | 7 × 2 = 14 |
| `theme.spec.ts` | 375px, 1280px | 7 × 2 = 14 |
| `forced-colors.spec.ts` | 375px, 1280px | 3 × 2 = 6 |
| `layout.spec.ts` | layout (크기를 테스트 안에서 바꿈) | 7 |

## 무엇을 검사하는가

### 클라이언트

| 파일 | 검사 내용 |
| --- | --- |
| `sse/parseSse.test.ts` | 이벤트가 청크 경계에서 나뉘거나 한글 한 글자(3바이트)가 잘려도 올바르게 합침, `\r\n` 줄바꿈 |
| `sse/streamChat.test.ts` | 스트림 전 JSON 오류(400, 503), 오류 페이지, `done` 없이 끊긴 스트림, 생각 중 이벤트 |
| `chatReducer.test.ts` | 대화 상태 전이(전송, 스트리밍, 완료, 오류, 다시 생성, 피드백)와 허용되지 않는 전이 |
| `useChat.test.ts` | 이어 붙이기, 중복 전송 방지, 30초 무응답 타임아웃, 생각 중 최대 시간, 중단과 타임아웃 구분 |
| `useTypewriter*.test.ts` | 한 글자씩 출력 속도 조절, 이모지를 반으로 자르지 않음, 다시 마운트돼도 처음부터 다시 출력하지 않음 |
| `announcements.test.ts` | 스크린리더 안내 문장: 마크다운 기호 제거, 코드 블록 요약, 긴 답 안내, 채널(polite·assertive) |
| `useStickToBottom.test.tsx` | 맨 아래에서만 따라가기, 위로 올리면 고정 해제, 동작 줄이기 설정 |
| `jumpToLatest.test.ts` | "최신 응답으로 이동" 버튼을 보여 줄 조건 |
| `components/MarkdownRenderer.test.tsx` | 원시 HTML과 `javascript:` 링크를 실행하지 않음, 제목 단계 조정, 표·코드 블록 |
| `components/AssistantMessage.test.tsx` | 출력 완료 시점의 안내, `aria-busy`, 피드백 토글, 다시 시도 후 포커스 |
| `components/Composer.test.tsx` | Enter 전송, Shift+Enter 줄바꿈, 한글 조합 중 Enter는 보내지 않음, 응답 중 `aria-disabled`로 실제 전송이 막히는지 |
| `components/ExampleQuestions.test.tsx`, `CopyButton.test.tsx`, `ThinkingIndicator.test.tsx` | 예시 질문 전송과 접힘 후 포커스, 복사 결과 안내, "생각하는 중 · N초" 표시와 타이머 정리 |
| `components/CodeBlock.test.tsx`, `highlight/*.test.ts(x)` | 문법 강조: 동적 로딩, 불러오기 실패 시 단색, 스트리밍 중 강조하지 않음, 한 번만 강조, 원문만 복사 |
| `theme/*.test.ts(x)` | 테마 저장·적용, `index.html` 인라인 스크립트, 저장소를 쓸 수 없을 때 |

### 서버

| 파일 | 검사 내용 |
| --- | --- |
| `app.test.ts` | 가짜 OpenAI로 SSE 변환, 연결이 끊기면 OpenAI 요청 취소, 오류 응답에 키가 없음, 요청 횟수 제한 |
| `demo/streamDemo.test.ts`, `demo/matchDemoQuestion.test.ts` | 데모 시나리오(길이 제한, 오래 생각), 질문 매칭, 맞는 답이 없을 때의 안내 |
| `openai/toChatEvents.test.ts` | OpenAI 스트림 이벤트를 우리 SSE 이벤트로 변환, 길이 제한·안전 정책·끊긴 스트림 처리 |
| `openai/provider.test.ts` | Responses API 요청 형태(시스템 프롬프트, 기록, 최대 토큰, 취소 신호) |
| `openai/mapError.test.ts`, `redact.test.ts` | 한국어 오류 안내, 로그의 키 가리기 |
| `thinkingHeartbeat.test.ts` | 첫 글자 없이 오래 걸리면 5초마다 "생각 중" 신호 |

### E2E

| 파일 | 검사 내용 |
| --- | --- |
| `a11y.spec.ts` | 화면 상태 8가지의 axe 검사(위반 0건), 예시 질문 → 연결된 답과 포커스 위치 |
| `forced-colors.spec.ts` | 고대비 모드에서 버튼 테두리, 눌린 토글, 비활성 버튼, 스트리밍 커서 색 |
| `layout.spec.ts` | 400% 확대에서 대화 영역 120px 이상, 페이지 스크롤 없음, 긴 URL이 넘치지 않음 |
| `theme.spec.ts` | 키보드로 테마 전환, 새로고침 후 유지, 첫 화면 깜빡임 없음, 400% 배치, 다크 axe 검사 |
| `syntax.spec.ts` | 첫 화면에서 강조 모듈을 받지 않음, 불러오기 실패 시 단색, 접근성 트리 동일, 원문 복사, 라이트·다크 axe, 고대비 모드 |

## 테스트가 실제로 버그를 잡는지 확인한 방법

테스트를 새로 쓰면 대상 코드를 일부러 망가뜨려 그 테스트가 실패하는지 확인하고 되돌렸습니다. 통과만 하는 테스트가 아니라 실제로 회귀를 잡는 테스트인지 보기 위해서입니다. 문법 강조 단계의 예는 다음과 같습니다.

| 일부러 넣은 버그 | 실패한 테스트 |
| --- | --- |
| 스트리밍 중에도 강조하도록 조건 제거 | 스트리밍 중 강조 금지, 닫힌 뒤 한 번만 강조 등 3개 |
| 불러오기 실패 시 예외를 다시 던짐 | 실패해도 예외 없이 단색 |
| 복사 문자열에 공백 추가 | 원문만 복사 |

테스트 기준을 바꿔야 할 때는 기준을 낮추지 않고, 바꾸는 이유를 먼저 정리해 승인을 받은 뒤 고쳤습니다.

## 실행

```bash
npm test                         # 클라이언트 + 서버 단위 테스트
npx playwright install chromium  # E2E 첫 실행 전 한 번
npm run test:e2e                 # E2E 전체
npm run test:e2e:report          # 마지막 E2E 결과 보고서 열기
npm run typecheck
npm run lint
```

E2E는 데모 모드 서버(8799)와 Vite(5199)를 전용 포트로 직접 띄웁니다. 개발 서버(8787, 5173)가 켜져 있어도 함께 실행할 수 있습니다.
