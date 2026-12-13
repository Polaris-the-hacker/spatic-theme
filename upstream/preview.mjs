import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
export function preview() {
  const home = read('home.html')
  const dark = home.replace('<html ', '<html class="dark" ')
    .replace('href="/dark"', 'href="/"').replace('>深色<', '>浅色<')
  const routes = new Map([
    ['/', ['text/html', home]], ['/dark', ['text/html', dark]],
    ['/spatic.css', ['text/css', read('spatic.css')]],
    ['/layout.css', ['text/css', read('layout.css')]],
    ['/logo.svg', ['image/svg+xml', read('logo.svg')]]
  ])
  return createServer((req, res) => {
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self'; img-src 'self' data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'")
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    if (req.headers.host !== `127.0.0.1:${req.socket.localPort}`) return res.writeHead(403).end()
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    const asset = routes.get(req.url)
    if (!asset) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': `${asset[0]}; charset=utf-8` }).end(asset[1])
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] ?? 4177)
  const server = preview().listen(port, '127.0.0.1', () => {
    console.log(`本机静态预览 http://127.0.0.1:${server.address().port}/  ·  Ctrl+C 停止`)
  })
}
