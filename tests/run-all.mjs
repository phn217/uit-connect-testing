// Chạy toàn bộ test bằng một lệnh:  npm test
//   1. unit         tests/unit         không cần gì thêm
//   2. integration  tests/integration  tự bật PostgreSQL + PostgREST bằng Docker, xong tự xóa
//   3. e2e          tests/e2e          tự build web (chế độ dữ liệu mẫu) rồi mở trình duyệt thật
// Chạy riêng một phần: npm run test:unit | test:integration | test:e2e
// Chạy đủ cả ba thì log được lưu vào docs/test-results.txt, và cột Kết quả thực tế / Trạng thái
// của docs/TEST_CASES.md được điền theo đúng lần chạy đó.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PG = 'uitc-b5-pg'
const REST = 'uitc-b5-rest'
const NET = 'uitc-b5'
const DB = 'uitc_b5'
const REST_PORT = 3017
const JWT_SECRET = 'uitc-local-test-secret-at-least-32-characters'
const SECRETS = { TEST_JWT_SECRET: JWT_SECRET, TEST_POSTGREST_URL: `http://127.0.0.1:${REST_PORT}` }

let log = ''
const print = (text) => {
  process.stdout.write(text)
  log += text
}
const title = (text) => print(`\n===== ${text} =====\n`)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Chạy một lệnh Node, vừa in ra màn hình vừa ghi vào log; trả về mã thoát */
function runNode(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { env: { ...process.env, FORCE_COLOR: '0', ...env } })
    child.stdout.on('data', (data) => print(data.toString('utf8')))
    child.stderr.on('data', (data) => print(data.toString('utf8')))
    child.on('close', (code) => resolve(code ?? 1))
  })
}

function runTestFiles(folder, env) {
  const files = readdirSync(folder).filter((f) => f.endsWith('.test.ts')).sort().map((f) => `${folder}/${f}`)
  return runNode(['node_modules/tsx/dist/cli.mjs', '--require', './tests/backend/server-only-stub.cjs',
    '--test', '--test-reporter=spec', ...files], env)
}

// ---------------------------------------------------------------- database tạm cho integration test
function command(program, args, options = {}) {
  const result = spawnSync(program, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options })
  if (result.status !== 0) throw new Error(`${program} ${args.slice(0, 3).join(' ')}: ${result.stderr || result.error?.message || 'lỗi không rõ'}`)
  return result.stdout
}
const docker = (...args) => command('docker', args)
const quietly = (action) => { try { action() } catch { /* chưa có gì để xóa */ } }

/** Các file SQL dựng database giống Supabase, đúng thứ tự như tests/backend/run.sh */
const sqlFiles = () => [
  'supabase/tests/local/00_supabase_stub.sql',
  ...readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort().map((f) => `supabase/migrations/${f}`),
  'supabase/tests/local/10_test_accounts.sql',
  'tests/integration/setup.sql',
]
function loadDatabase(psql) {
  for (const file of sqlFiles()) {
    try {
      psql(DB, readFileSync(file, 'utf8').replaceAll('\r\n', '\n'))
    } catch (error) {
      throw new Error(`Không nạp được ${file}\n${error.message}`)
    }
  }
}
const PSQL = ['-v', 'ON_ERROR_STOP=1', '-q', '--single-transaction', '-f', '-']
const QUIET = '-c client_min_messages=warning'

async function startWithDocker() {
  stopWithDocker()
  docker('network', 'create', NET)
  docker('run', '-d', '--name', PG, '--network', NET, '-e', 'POSTGRES_PASSWORD=postgres', 'postgres:17-alpine')
  // -h 127.0.0.1: lúc khởi tạo, PostgreSQL chỉ nghe socket nội bộ; nghe được TCP nghĩa là đã sẵn sàng thật
  for (let i = 0; ; i++) {
    if (spawnSync('docker', ['exec', PG, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).status === 0) break
    if (i === 60) throw new Error('PostgreSQL không khởi động được sau 60 giây')
    await sleep(1000)
  }
  docker('exec', PG, 'createdb', '-U', 'postgres', DB)
  loadDatabase((db, input) => command('docker',
    ['exec', '-i', '-e', `PGOPTIONS=${QUIET}`, PG, 'psql', '-U', 'postgres', '-d', db, ...PSQL], { input }))
  docker('run', '-d', '--name', REST, '--network', NET, '-p', `127.0.0.1:${REST_PORT}:${REST_PORT}`,
    '-e', `PGRST_DB_URI=postgres://authenticator:authenticator@${PG}:5432/${DB}`, '-e', 'PGRST_DB_SCHEMAS=public',
    '-e', 'PGRST_DB_ANON_ROLE=anon', '-e', `PGRST_JWT_SECRET=${JWT_SECRET}`, '-e', `PGRST_SERVER_PORT=${REST_PORT}`,
    'postgrest/postgrest:v12.2.12')
  return stopWithDocker
}
function stopWithDocker() {
  quietly(() => docker('rm', '-f', REST))
  quietly(() => docker('rm', '-f', PG))
  quietly(() => docker('network', 'rm', NET))
}

/** Không dùng Docker: máy có sẵn psql và PostgREST, đặt TEST_PGURL và POSTGREST_BIN */
async function startNative() {
  const server = process.env.TEST_PGURL
  const dbUrl = (db) => server.replace(/\/[^/]*$/, `/${db}`)
  command('psql', [server, '-q', '-c', `drop database if exists ${DB} with (force)`, '-c', `create database ${DB}`])
  loadDatabase((db, input) => command('psql', [dbUrl(db), ...PSQL], { input, env: { ...process.env, PGOPTIONS: QUIET } }))
  const uri = new URL(dbUrl(DB))
  uri.username = uri.password = 'authenticator'
  const rest = spawn(process.env.POSTGREST_BIN, [], { stdio: 'ignore', env: { ...process.env,
    PGRST_DB_URI: uri.href, PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: JWT_SECRET,
    PGRST_SERVER_PORT: String(REST_PORT), PGRST_SERVER_HOST: '127.0.0.1' } })
  return () => {
    rest.kill()
    quietly(() => command('psql', [server, '-q', '-c', `drop database if exists ${DB} with (force)`]))
  }
}

// ---------------------------------------------------------------- ba phần test
const steps = {
  unit: { name: 'UNIT TEST', run: () => runTestFiles('tests/unit') },

  integration: {
    name: 'INTEGRATION TEST',
    async run() {
      const native = process.env.TEST_PGURL && process.env.POSTGREST_BIN
      if (!native && spawnSync('docker', ['info']).status !== 0) {
        print('Chưa chạy được: máy chưa cài Docker hoặc Docker Desktop chưa mở.\n')
        return 'skipped'
      }
      print('Đang dựng database tạm (lần đầu phải tải PostgreSQL và PostgREST nên hơi lâu)...\n')
      let stop = native ? () => {} : stopWithDocker
      try {
        stop = native ? await startNative() : await startWithDocker()
        for (let i = 0; ; i++) {
          if (await fetch(SECRETS.TEST_POSTGREST_URL).then((r) => r.ok, () => false)) break
          if (i === 60) throw new Error('PostgREST không khởi động được sau 60 giây')
          await sleep(1000)
        }
        return await runTestFiles('tests/integration', SECRETS)
      } catch (error) {
        print(`Không dựng được database tạm: ${error.message}\n`)
        return 1
      } finally {
        stop()
      }
    },
  },

  e2e: {
    name: 'E2E TEST',
    run() {
      print('Đang build web, mất khoảng một phút...\n')
      return runNode(['node_modules/@playwright/test/cli.js', 'test'])
    },
  },
}

/** Điền hai cột cuối của bảng test case theo dấu xanh / đỏ trong log của lần chạy này */
function fillTestCases() {
  const file = 'docs/TEST_CASES.md'
  const table = readFileSync(file, 'utf8').replace(/^\| (TC-\d+) \|.*$/gm, (row, id) => {
    // trên Windows, Playwright in "ok" và "x" thay cho ✓ và ✘
    const mark = log.match(new RegExp(`^\\s*([✔✓✖✘]|ok|x) .*${id} `, 'm'))?.[1]
    const [actual, status] = !mark ? ['Chưa chạy', 'Chưa chạy']
      : ['✔', '✓', 'ok'].includes(mark) ? ['Đúng như mong đợi', 'Pass'] : ['Khác mong đợi, xem BUGS.md và test-results.txt', 'Fail']
    return [...row.split(' | ').slice(0, 8), actual, status].join(' | ') + ' |'
  })
  writeFileSync(file, table)
}

process.on('SIGINT', () => {
  stopWithDocker()
  process.exit(130)
})

const wanted = process.argv.slice(2)
const selected = wanted.length ? wanted : Object.keys(steps)
if (!existsSync('node_modules')) {
  console.error('Chưa cài thư viện, hãy chạy: npm install')
  process.exit(1)
}

const git = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout?.trim() || 'không rõ'
print(`Kết quả kiểm thử UIT Connect\nThời gian: ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}\n`)
print(`Máy: ${os.type()} ${os.release()}, Node ${process.version}\nCommit: ${git}\n`)

const results = []
for (const key of selected) {
  title(steps[key].name)
  results.push([steps[key].name, await steps[key].run()])
}

title('TỔNG KẾT')
for (const [name, code] of results) {
  const text = code === 'skipped' ? 'CHƯA CHẠY (cần Docker)' : code === 0 ? 'đạt hết' : 'có test đỏ, xem chi tiết ở trên'
  print(`${name.padEnd(17)} ${text}\n`)
}
if (!wanted.length) {
  writeFileSync('docs/test-results.txt', log)
  fillTestCases()
  console.log('\nĐã lưu log vào docs/test-results.txt và điền kết quả vào docs/TEST_CASES.md')
}
process.exit(results.every(([, code]) => code === 0) ? 0 : 1)
