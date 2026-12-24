import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method) ||
      !['/', '/index.html'].includes(req.url.split('?')[0])) return res.writeHead(404).end()
  try {
    const html = await readFile('dist/index.html')
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8', 'Content-Length': html.length, 'Cache-Control': 'no-store'
    })
    res.end(req.method === 'HEAD' ? undefined : html)
  } catch {
    res.writeHead(503).end('Run npm run build first.')
  }
}).listen(4174, '127.0.0.1', () => console.log('Sky Relay http://127.0.0.1:4174/'))
