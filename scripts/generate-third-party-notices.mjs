// 배포 결과물에 들어가는 런타임 의존성의 라이선스 고지(THIRD_PARTY_NOTICES.md)를 설치된 패키지 정보에서 만든다.
// 사용법: node scripts/generate-third-party-notices.mjs   (client, server에서 npm install을 마친 뒤)
//
// 대상
// - 클라이언트: 실제 production 빌드(vite build)에 들어간 모듈에서 패키지를 찾는다. 설치만 되고 번들에 안 들어간
//   패키지(@types 등)는 빠지고, 동적 import로 나중에 불러오는 조각(문법 강조)도 포함된다.
//   빌드 도구가 번들에 직접 넣는 코드(Vite·Rolldown 런타임 도우미, Tailwind가 만든 CSS)는 모듈 목록에 패키지로
//   나타나지 않아 BUILD_INJECTED에 적어 둔다. 라이선스 문구는 이들도 설치된 패키지에서 읽는다.
// - 서버: server/package-lock.json에서 개발용(dev)이 아닌 패키지 전체. 서버는 node_modules째 실행되기 때문이다.
// 개발용 의존성(테스트, 린트, 타입 등)은 배포 결과물에 없으므로 제외한다.
//
// 결과는 패키지 이름·버전 순으로 정렬하고 날짜를 넣지 않는다. 의존성이 그대로면 다시 만들어도 내용이 같다.
// 허용적 라이선스(PERMISSIVE)가 아니거나 라이선스 파일이 없는 패키지가 있으면 알리고 종료 코드 1로 끝난다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CLIENT = path.join(ROOT, 'client')
const SERVER = path.join(ROOT, 'server')
const OUTPUT = path.join(ROOT, 'THIRD_PARTY_NOTICES.md')

const BUILD_INJECTED = [
  { name: 'vite', reason: '모듈 미리 불러오기 도우미(동적 import용)' },
  { name: 'rolldown', reason: '번들 런타임 도우미' },
  { name: 'tailwindcss', reason: '생성된 CSS(preflight 등)' },
]

const PERMISSIVE = new Set([
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'CC0-1.0',
  'Unlicense',
  'BlueOak-1.0.0',
])
const LICENSE_FILE = /^(licen[cs]e|copying|notice)([.-].*)?$/i
// 빌드 도구의 LICENSE에는 그 도구가 자체 실행용으로 묶은 의존성의 라이선스도 들어 있다(Vite는 약 110KB).
// 우리 번들에 들어가는 것은 도구 자신의 런타임 도우미뿐이라, BUILD_INJECTED는 이 제목 앞의 자기 라이선스만 싣는다.
const BUNDLED_DEPENDENCIES_HEADING = /^#+ .*bundled dependencies/im

// ── 패키지 정보 읽기 ────────────────────────────────────────────────────────────

function readPackage(dir, { ownLicenseOnly = false } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
  const files = fs
    .readdirSync(dir)
    .filter((file) => LICENSE_FILE.test(file) && fs.statSync(path.join(dir, file)).isFile())
    .sort()
  return {
    name: pkg.name,
    version: pkg.version,
    license: licenseOf(pkg),
    repository: repositoryOf(pkg),
    texts: files.map((file) => {
      let text = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n?/g, '\n')
      if (ownLicenseOnly) text = text.split(BUNDLED_DEPENDENCIES_HEADING)[0]
      return { file, text: text.trim() }
    }),
  }
}

// 예전 형식({ type }, [{ type }])도 SPDX 식 문자열로 바꾼다.
function licenseOf(pkg) {
  if (typeof pkg.license === 'string') return pkg.license
  if (pkg.license?.type) return pkg.license.type
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => l.type ?? l).join(' OR ')
  return 'UNKNOWN'
}

function repositoryOf(pkg) {
  const url = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url
  if (!url) return pkg.homepage ?? null
  return url
    .replace(/^git\+/, '')
    .replace(/\.git$/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^github:/, 'https://github.com/')
    .replace(/^([\w.-]+\/[\w.-]+)$/, 'https://github.com/$1')
}

// SPDX 식: OR는 하나만 허용적이면, AND는 모두 허용적이어야 통과로 본다.
function isPermissive(expression) {
  const clean = expression.replace(/[()]/g, ' ').trim()
  if (/\sOR\s/.test(clean)) return clean.split(/\s+OR\s+/).some(isPermissive)
  if (/\sAND\s/.test(clean)) return clean.split(/\s+AND\s+/).every(isPermissive)
  return PERMISSIVE.has(clean)
}

// "C:/…/node_modules/a/node_modules/@scope/b/lib/x.js" → "C:/…/node_modules/a/node_modules/@scope/b"
function packageDirOf(moduleId) {
  const normalized = moduleId.replaceAll('\\', '/').replace(/\?.*$/, '')
  return /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)/.exec(normalized)?.[1] ?? null
}

const injectedDirOf = (name) => path.join(CLIENT, 'node_modules', name).replaceAll('\\', '/')

// ── 대상별 패키지 목록 ──────────────────────────────────────────────────────────

async function clientPackageDirs() {
  const vitePath = path.join(CLIENT, 'node_modules', 'vite', 'dist', 'node', 'index.js')
  if (!fs.existsSync(vitePath)) throw new Error('client/node_modules가 없습니다. client에서 npm install을 먼저 실행하세요.')
  const { build } = await import(pathToFileURL(vitePath).href)

  const moduleIds = new Set()
  // 파일은 쓰지 않고(write: false) 번들에 들어간 모듈 목록만 모은다. client/vite.config.ts를 그대로 쓴다.
  await build({
    root: CLIENT,
    mode: 'production',
    logLevel: 'warn',
    build: { write: false },
    plugins: [
      {
        name: 'collect-bundled-modules',
        generateBundle(_options, bundle) {
          for (const chunk of Object.values(bundle)) for (const id of chunk.moduleIds ?? []) moduleIds.add(id)
        },
      },
    ],
  })

  const dirs = new Set([...moduleIds].map(packageDirOf).filter(Boolean))
  for (const { name } of BUILD_INJECTED) dirs.add(injectedDirOf(name))
  return dirs
}

function serverPackageDirs() {
  const lock = JSON.parse(fs.readFileSync(path.join(SERVER, 'package-lock.json'), 'utf8'))
  const dirs = new Set()
  for (const [key, entry] of Object.entries(lock.packages)) {
    if (!key || entry.dev || entry.link) continue
    const dir = path.join(SERVER, key)
    if (!fs.existsSync(dir)) {
      if (entry.optional) continue // 다른 운영체제용 선택 패키지
      throw new Error(`${key}가 설치되어 있지 않습니다. server에서 npm install을 먼저 실행하세요.`)
    }
    dirs.add(dir.replaceAll('\\', '/'))
  }
  return dirs
}

// ── 문서 만들기 ─────────────────────────────────────────────────────────────────

// 같은 이름·버전은 한 번만 싣고, 어느 대상에 들어가는지 함께 적는다.
function collect(targets) {
  const injectedDirs = new Set(BUILD_INJECTED.map(({ name }) => injectedDirOf(name)))
  const byKey = new Map()
  for (const [target, dirs] of targets) {
    for (const dir of dirs) {
      const info = readPackage(dir, { ownLicenseOnly: injectedDirs.has(dir) })
      const key = `${info.name}@${info.version}`
      const entry = byKey.get(key) ?? { ...info, targets: new Set() }
      entry.targets.add(target)
      byKey.set(key, entry)
    }
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name, 'en') || a.version.localeCompare(b.version, 'en'))
}

// 라이선스 본문에 ```가 있어도 깨지지 않게, 본문보다 긴 펜스를 쓴다.
function fenced(text) {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(longest + 1)
  return `${fence}text\n${text}\n${fence}`
}

const anchorOf = (pkg) => `${pkg.name}-${pkg.version}`.replace(/[^\w-]/g, '-').toLowerCase()

function render(packages, counts) {
  const injected = new Map(BUILD_INJECTED.map((item) => [item.name, item.reason]))
  const lines = [
    '# Third-Party Notices',
    '',
    '<!-- 이 파일은 scripts/generate-third-party-notices.mjs가 만든다. 직접 고치지 말고 스크립트를 다시 실행한다. -->',
    '',
    '이 프로젝트의 배포 결과물에 포함되는 오픈소스 패키지와 그 라이선스 고지입니다. 개발용 의존성(테스트, 린트, 타입 등)은 배포 결과물에 없으므로 제외했습니다.',
    '',
    `- **클라이언트 번들**: production 빌드에 실제로 들어간 패키지 ${counts.client}개 (빌드 도구가 넣는 코드 포함)`,
    `- **서버**: \`server/package-lock.json\`의 런타임 의존성 ${counts.server}개`,
    '',
    '라이선스 본문은 각 패키지에 들어 있는 LICENSE·NOTICE 파일을 그대로 옮겼습니다.',
    '',
    '## 목록',
    '',
    '| 패키지 | 버전 | 라이선스 | 포함 위치 |',
    '| --- | --- | --- | --- |',
  ]
  for (const pkg of packages) {
    const where = [...pkg.targets].sort().join(', ')
    const note = injected.has(pkg.name) && pkg.targets.has('클라이언트') ? ` (${injected.get(pkg.name)})` : ''
    lines.push(`| [${pkg.name}](#${anchorOf(pkg)}) | ${pkg.version} | ${pkg.license} | ${where}${note} |`)
  }
  lines.push('', '## 라이선스 본문', '')
  for (const pkg of packages) {
    lines.push(`<a id="${anchorOf(pkg)}"></a>`, '', `### ${pkg.name} ${pkg.version}`, '')
    lines.push(`- 라이선스: ${pkg.license}`)
    if (pkg.repository) lines.push(`- 저장소: ${pkg.repository}`)
    lines.push('')
    if (pkg.texts.length === 0) {
      lines.push(`패키지에 라이선스 파일이 없습니다. package.json의 license 필드: ${pkg.license}`, '')
    }
    for (const { file, text } of pkg.texts) {
      if (pkg.texts.length > 1) lines.push(`**${file}**`, '')
      lines.push(fenced(text), '')
    }
  }
  return `${lines.join('\n').trimEnd()}\n`
}

// ── 실행 ────────────────────────────────────────────────────────────────────────

const clientDirs = await clientPackageDirs()
const serverDirs = serverPackageDirs()
const packages = collect([
  ['클라이언트', clientDirs],
  ['서버', serverDirs],
])
fs.writeFileSync(OUTPUT, render(packages, { client: clientDirs.size, server: serverDirs.size }))

const nonPermissive = packages.filter((pkg) => !isPermissive(pkg.license))
const withoutFile = packages.filter((pkg) => pkg.texts.length === 0)
const byLicense = Object.entries(Object.groupBy(packages, (pkg) => pkg.license))
  .map(([license, list]) => `${license} ${list.length}`)
  .join(', ')

console.log(`${path.relative(ROOT, OUTPUT)}: 패키지 ${packages.length}개 (클라이언트 ${clientDirs.size}, 서버 ${serverDirs.size})`)
console.log(`라이선스: ${byLicense}`)
if (withoutFile.length) console.warn(`라이선스 파일 없음: ${withoutFile.map((p) => `${p.name}@${p.version}`).join(', ')}`)
if (nonPermissive.length) {
  console.warn('허용적 라이선스가 아닌 패키지 (검토 필요):')
  for (const pkg of nonPermissive) console.warn(`  ${pkg.name}@${pkg.version}: ${pkg.license} [${[...pkg.targets].join(', ')}]`)
}
if (nonPermissive.length || withoutFile.length) process.exitCode = 1
