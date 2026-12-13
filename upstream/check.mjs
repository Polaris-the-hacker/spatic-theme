import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { request } from 'node:http'
import { join } from 'node:path'
import { preview } from './preview.mjs'

const ref = 'e51db71ff7dceea1b343ad39bf48e84c0fb1ce95'
const css = readFileSync(new URL('spatic.css', import.meta.url), 'utf8')
const home = readFileSync(new URL('home.html', import.meta.url), 'utf8')
const mode = process.argv[2]
assert(!mode || ['--github', '--frontend'].includes(mode), '使用 --github 或 --frontend <目录>')
function source(file) {
  if (mode === '--frontend') return readFileSync(join(process.argv[3], 'src', file), 'utf8')
  return execFileSync('curl', ['-q', '-fsS', '--max-time', '20', '--retry', '3', '--retry-all-errors',
    '-H', 'Accept: application/vnd.github.raw+json',
    `https://api.github.com/repos/ranxi2001/sub2api/contents/frontend/src/${file}?ref=${ref}`], { encoding: 'utf8' })
}
const hooks = 'btn-primary btn-secondary input input-error card stat-card stat-value table-wrapper sidebar-link-active badge-success badge-warning badge-danger modal-content dialog-container tab-active switch-active'.split(' ')
function checkHooks(text) {
  for (const name of hooks) assert(new RegExp(`\\.${name}(?![\\w-])`).test(text), `缺失 .${name}`)
}
checkHooks(css)
assert.match(css, /:focus-visible/)
assert.doesNotMatch(css, /@import|url\s*\(/i)
assert.doesNotMatch(home, /<(script|iframe|form|base)\b|https?:|\son\w+=/i)
const stack = []
for (const c of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
  if ('{[('.includes(c)) stack.push(c)
  if ('}])'.includes(c)) assert.equal(stack.pop(), '{[('['}])'.indexOf(c)])
}
assert.equal(stack.length, 0)
for (const [, key] of css.matchAll(/var\(--sp-([\w-]+)/g)) assert(css.includes(`--sp-${key}:`), key)

function luminance(rgb) {
  return rgb.reduce((sum, value, i) => {
    const v = value / 255
    return sum + [0.2126, 0.7152, 0.0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  }, 0)
}
for (const selector of [':root', 'html.dark']) {
  const block = css.split(`${selector} {`)[1].split('}')[0]
  const colors = Object.fromEntries([...block.matchAll(/--sp-(\w+): #([a-f\d]{6});/gi)].map(([, key, hex]) =>
    [key, hex.match(/../g).map(v => parseInt(v, 16))]))
  const ratios = []
  for (const key of ['ink', 'muted', 'good', 'warn', 'bad', 'focus']) {
    const fg = colors[key]
    const backgrounds = [colors.paper, colors.panel, colors.wash]
    if (['good', 'warn', 'bad'].includes(key)) backgrounds.push(colors.panel.map((v, i) => .92 * v + .08 * fg[i]))
    for (const bg of backgrounds) {
      const a = luminance(fg) + .05, b = luminance(bg) + .05
      const ratio = Math.max(a / b, b / a)
      assert(ratio >= (key === 'focus' ? 3 : 4.5), `${selector} ${key} ${ratio}`)
      if (key !== 'focus') ratios.push(ratio)
    }
  }
  console.log(`${selector} 受测文字最低对比度 ${Math.min(...ratios).toFixed(2)}:1`)
}

const server = preview().listen(0, '127.0.0.1')
await once(server, 'listening')
function probe(path, method = 'GET', headers = {}) {
  return new Promise((resolve, reject) => {
    request({ hostname: '127.0.0.1', port: server.address().port, path, method, headers }, res => {
      let body = ''
      res.setEncoding('utf8').on('data', chunk => { body += chunk })
      res.on('end', () => resolve({ body, status: res.statusCode, policy: res.headers['content-security-policy'] }))
    }).on('error', reject).end()
  })
}
try {
  assert.equal((await probe('/')).body, home)
  const dark = await probe('/dark')
  assert.match(dark.body, /<html class="dark"/)
  assert.match(dark.body, /href="\/"/)
  for (const rule of ['default-src', 'connect-src', 'form-action']) assert(dark.policy.includes(`${rule} 'none'`))
  assert.equal((await probe('/spatic.css')).body, css)
  for (const path of ['/layout.css', '/logo.svg']) assert.equal((await probe(path)).status, 200)
  for (const path of ['/login', '/api', '/../check.mjs', '/?token=x']) assert.equal((await probe(path)).status, 404)
  assert.equal((await probe('/', 'POST')).status, 405)
  assert.equal((await probe('/', 'GET', { Host: 'invalid.example' })).status, 403)
  console.log('静态资源、明暗入口、请求隔离通过')
} finally { server.close() }

if (mode) {
  checkHooks(source('style.css'))
  const main = source('main.ts')
  assert(main.includes('./style.css') && /documentElement\.classList\.toggle\(['"]dark['"]/.test(main))
  const view = source('views/HomeView.vue')
  for (const marker of ['data-testid="compact-home"', 'bg-primary-600', 'bg-gray-900', 'AI API Gateway Platform']) {
    assert(view.includes(marker) && home.includes(marker), marker)
  }
  assert(source('components/common/DataTable.vue').includes('class="table-wrapper"'))
  assert(source('components/layout/AppLayout.vue').includes('bg-mesh-gradient'))
  console.log(`上游 5 个文件、${hooks.length} 个类名与模板关键标记通过`, mode === '--github' ? ref : process.argv[3])
} else console.log('离线检查通过。加 --github 可核对固定提交。')
