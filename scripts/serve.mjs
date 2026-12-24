import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const pages = new Map([
  ['/', 'AEGIS.html'],
  ['/AEGIS.html', 'AEGIS.html'],
  ['/lab', 'Motion Lab.html'],
  ['/Motion%20Lab.html', 'Motion Lab.html']
])
const server = createServer(async (req, res) => {
  const name = pages.get(req.url.split('?')[0])
  if (!name || !['GET','HEAD'].includes(req.method)) return res.writeHead(404).end()
  try {
    const data = await readFile(new URL('../dist/' + name, import.meta.url))
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': data.length,
      'Cache-Control': 'no-store'
    })
    res.end(req.method === 'HEAD' ? undefined : data)
  } catch {
    res.writeHead(503).end('Build the game first with npm run build.')
  }
})
server.listen(4173, '127.0.0.1', () => console.log('AEGIS http://127.0.0.1:4173/   Motion Lab /lab'))
