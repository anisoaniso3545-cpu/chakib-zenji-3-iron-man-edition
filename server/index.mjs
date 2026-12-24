// Chakib Zenji 3 game server: serves the built page and runs the lobbies.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { WebSocketServer } from 'ws'

const PORT = Number(process.env.PORT) || 4173
const page = readFileSync(new URL('../dist/AEGIS.html', import.meta.url))
const packed = gzipSync(page, { level: 9 })

const server = createServer((req, res) => {
  const path = req.url.split('?')[0]
  if (path === '/health') return res.writeHead(200).end('ok')
  if (path !== '/' || !['GET', 'HEAD'].includes(req.method)) return res.writeHead(404).end()
  const zip = /\bgzip\b/.test(req.headers['accept-encoding'] || '')
  const body = zip ? packed : page
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8', 'Content-Length': body.length,
    'Cache-Control': 'no-cache', 'Vary': 'Accept-Encoding', ...(zip && { 'Content-Encoding': 'gzip' })
  })
  res.end(req.method === 'HEAD' ? undefined : body)
})

const MAX = 4, RESPAWN = 3000, PROTECT = 2000, TICK = 50
const LIMIT = { tdm: 30, ffa: 20 }
const rooms = new Map()
let ids = 0

const num = (v, lo, hi, d = 0) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d
const vec = v => Array.isArray(v) ? [num(v[0], -900, 900), num(v[1], -20, 900), num(v[2], -1320, 900)] : null
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const clean = s => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) || 'Pilot'
const send = (p, m) => p.ws.readyState === 1 && p.ws.send(JSON.stringify(m))
const all = (r, m, except) => { for (const p of r.players.values()) if (p !== except) send(p, m) }
const roster = r => all(r, {
  t: 'room', code: r.code, mode: r.mode, host: r.host, phase: r.phase, score: r.score,
  players: [...r.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, kills: p.kills, deaths: p.deaths }))
})

function code() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let c
  do c = Array.from({ length: 5 }, () => abc[Math.random() * abc.length | 0]).join('')
  while (rooms.has(c))
  return c
}

function spawnPoint(r, p) {
  // High above the streets so nobody appears inside a building.
  const others = [...r.players.values()].filter(o => o !== p && o.hp > 0 && o.state)
  if (r.mode === 'coop') {
    const i = [...r.players.keys()].indexOf(p.id)
    return [(i - 1.5) * 9, 110, 320, 0]
  }
  let best, far = -1
  for (const [x, z] of [[-120, 330], [120, 330], [-120, 90], [120, 90], [0, 210], [0, 420]]) {
    const at = [x, 120, z]
    const near = Math.min(9999, ...others.map(o => dist(o.state.p, at)))
    if (near > far) { far = near; best = [x, 120, z, Math.atan2(x, z - 210)] }
  }
  return best
}

function revive(r, p) {
  p.hp = 100; p.safe = Date.now() + PROTECT; p.deadAt = 0
  send(p, { t: 'spawn', at: spawnPoint(r, p) })
}

function start(r) {
  r.phase = 'play'; r.score = [0, 0]; r.over = 0
  r.drones = new Map(); r.mission = null; r.wave = 0; r.rest = 3
  for (const p of r.players.values()) { p.kills = p.deaths = 0; p.state = null }
  all(r, { t: 'start' })
  roster(r)
}

function finish(r, winner) {
  r.phase = 'over'; r.over = Date.now() + 8000
  all(r, { t: 'over', winner })
  roster(r)
}

function hurt(r, p, amount, from) {
  if (p.hp <= 0 || Date.now() < p.safe || r.phase !== 'play') return
  p.hp = Math.max(0, p.hp - amount); p.hitAt = Date.now()
  send(p, { t: 'hp', hp: p.hp, from: from?.state?.p })
  if (p.hp > 0) return
  p.deaths++; p.deadAt = Date.now()
  if (from) {
    from.kills++
    if (r.mode === 'tdm') r.score[from.team]++
  }
  all(r, { t: 'kill', by: from?.name, who: p.name })
  if (from && r.mode === 'tdm' && r.score[from.team] >= LIMIT.tdm) return finish(r, from.team ? 'Red team' : 'Blue team')
  if (from && r.mode === 'ffa' && from.kills >= LIMIT.ffa) return finish(r, from.name)
  roster(r)
}

// Co-op missions, run in turn: hunt drones, hold a zone, destroy a commander.
const SITES = [[0, 70, 180], [140, 75, 40], [-150, 80, 260], [60, 90, -160], [-90, 70, 20]]
function drone(r, at, boss) {
  const id = 'e' + (++ids)
  const hp = boss ? 500 + 350 * r.players.size : 70
  r.drones.set(id, {
    id, p: [at[0] + (Math.random() - .5) * 90, at[1] + 10 + Math.random() * 20, at[2] + (Math.random() - .5) * 90],
    hp, max: hp, boss, cool: 1 + Math.random() * 2, angle: Math.random() * 6.28
  })
}
function nextMission(r) {
  const n = r.wave++, kind = ['hunt', 'hold', 'boss'][n % 3], at = SITES[n % SITES.length]
  const level = Math.floor(n / 3)
  r.mission = { n: n + 1, kind, at, progress: 0, goal: kind === 'hunt' ? 4 + r.players.size * 2 + level * 2 : kind === 'hold' ? 25 : 1, left: 0, timer: 0 }
  if (kind === 'hunt') r.mission.left = r.mission.goal
  if (kind === 'boss') {
    drone(r, at, true)
    for (let i = 0; i < 2 + level; i++) drone(r, at, false)
  }
}
function coop(r, dt) {
  const living = [...r.players.values()].filter(p => p.hp > 0 && p.state)
  if (!living.length) return
  if (!r.mission) {
    r.rest = (r.rest ?? 3) - dt
    if (r.rest > 0) return
    r.rest = 6
    nextMission(r)
  }
  const m = r.mission, cap = 3 + r.players.size
  m.timer -= dt
  if (m.kind === 'hunt' && m.left > 0 && r.drones.size < cap && m.timer <= 0) { drone(r, m.at, false); m.left--; m.timer = .8 }
  if (m.kind === 'hold') {
    const inside = living.some(p => dist(p.state.p, m.at) < 35)
    if (inside) {
      m.progress = Math.min(m.goal, m.progress + dt)
      if (r.drones.size < cap && m.timer <= 0) { drone(r, m.at, false); m.timer = 3 }
    }
  }
  for (const d of r.drones.values()) {
    let goal, best = 1e9
    for (const p of living) { const k = dist(p.state.p, d.p); if (k < best) { best = k; goal = p } }
    if (!goal) continue
    const target = best < 160 ? goal.state.p : m.at
    d.angle += dt * .45
    const ring = d.boss ? 30 : 18
    const want = [target[0] + Math.cos(d.angle) * ring, Math.max(12, target[1] + (d.boss ? 10 : 5)), target[2] + Math.sin(d.angle) * ring]
    const away = dist(d.p, want), step = Math.min(away, (d.boss ? 16 : 24) * dt)
    if (away > .01) d.p = d.p.map((v, i) => v + (want[i] - v) / away * step)
    d.cool -= dt
    if (d.cool <= 0 && best < 70) {
      d.cool = d.boss ? .9 : 2.2 + Math.random() * 1.5
      goal.shot = { damage: d.boss ? 11 : 7, at: Date.now() }
      all(r, { t: 'bolt', from: d.p, to: goal.id })
    }
  }
  if (m.kind === 'hold' ? m.progress >= m.goal : m.left <= 0 && !r.drones.size) {
    all(r, { t: 'note', text: 'Mission ' + m.n + ' complete' })
    r.drones.clear(); r.mission = null
    for (const p of living) { p.hp = 100; send(p, { t: 'hp', hp: 100 }) }
  }
}

function hit(r, p, m) {
  if (r.phase !== 'play' || p.hp <= 0 || !p.state) return
  const now = Date.now()
  const amount = num(m.dmg, 1, 60)
  if (now - (p.rate.get(m.id) || 0) < 80) return
  p.rate.set(m.id, now)
  if (now - p.window > 1000) { p.window = now; p.dealt = 0 }
  if (p.dealt > 220) return
  p.dealt += amount
  if (r.mode === 'coop') {
    const d = r.drones.get(m.id)
    if (!d || dist(d.p, p.state.p) > 720) return
    d.hp -= amount
    if (d.hp > 0) return
    r.drones.delete(d.id); p.kills++
    if (r.mission?.kind === 'hunt') r.mission.progress++
    all(r, { t: 'boom', p: d.p, big: d.boss })
    return roster(r)
  }
  const target = r.players.get(m.id)
  if (!target?.state || target === p || r.mode === 'tdm' && target.team === p.team) return
  if (dist(target.state.p, p.state.p) > 720) return
  hurt(r, target, amount, p)
}

function leave(p) {
  const r = p.room
  if (!r) return
  p.room = null; r.players.delete(p.id)
  if (!r.players.size) return rooms.delete(r.code)
  if (r.host === p.id) r.host = r.players.keys().next().value
  all(r, { t: 'note', text: p.name + ' left' })
  roster(r)
}

function enter(p, r, name) {
  leave(p)
  const teams = [...r.players.values()].reduce((n, o) => (n[o.team]++, n), [0, 0])
  Object.assign(p, { room: r, name: clean(name), team: teams[0] <= teams[1] ? 0 : 1, hp: 100, kills: 0, deaths: 0, state: null, safe: 0, deadAt: 0, hitAt: 0, shot: null, rate: new Map(), window: 0, dealt: 0 })
  r.players.set(p.id, p)
  send(p, { t: 'joined', id: p.id })
  roster(r)
  if (r.phase === 'play') send(p, { t: 'start' })
}

function handle(p, m) {
  const r = p.room
  if (m.t === 'ping') return send(p, { t: 'pong', at: m.at })
  if (m.t === 'create') {
    if (rooms.size >= 200) return send(p, { t: 'error', text: 'Server is full' })
    const room = { code: code(), mode: ['coop', 'tdm', 'ffa'].includes(m.mode) ? m.mode : 'coop', host: p.id, phase: 'lobby', players: new Map(), score: [0, 0], drones: new Map() }
    rooms.set(room.code, room)
    return enter(p, room, m.name)
  }
  if (m.t === 'join') {
    const room = rooms.get(String(m.code).toUpperCase())
    if (!room) return send(p, { t: 'error', text: 'Lobby not found' })
    if (room !== r && room.players.size >= MAX) return send(p, { t: 'error', text: 'Lobby is full (4 players)' })
    if (room !== r) enter(p, room, m.name)
    return
  }
  if (!r) return
  if (m.t === 'leave') return leave(p)
  if (m.t === 'team' && r.phase === 'lobby') { p.team ^= 1; return roster(r) }
  if (p.id === r.host && m.t === 'mode' && r.phase === 'lobby' && ['coop', 'tdm', 'ffa'].includes(m.mode)) { r.mode = m.mode; return roster(r) }
  if (p.id === r.host && m.t === 'start' && r.phase === 'lobby') return start(r)
  if (r.phase !== 'play') return
  if (m.t === 'enter') { if (!p.state) revive(r, p); return }
  if (m.t === 'state') {
    const at = vec(m.p)
    if (!at) return
    const a = Array.isArray(m.a) ? m.a.slice(0, 12).map(v => num(v, -500, 500)) : []
    p.state = { p: at, a, action: String(m.action).slice(0, 12) }
    return
  }
  if (m.t === 'hit') return hit(r, p, m)
  if (m.t === 'took') {
    // A drone bolt that reached this pilot, or damage from the carrier guards.
    if (r.mode !== 'coop') return
    if (m.bolt) { if (p.shot && Date.now() - p.shot.at < 1500) { hurt(r, p, p.shot.damage); p.shot = null } }
    else hurt(r, p, num(m.dmg, 1, 40))
    return
  }
  const now = Date.now()
  if (m.t === 'wreck' && now - (p.wreck || 0) > 40) {
    const at = vec(m.p), d = vec(m.d)
    p.wreck = now
    if (at && d) all(r, { t: 'wreck', p: at, r: num(m.r, 0, 20), d, c: !!m.c }, p)
  }
  if (m.t === 'shot' && now - (p.tracer || 0) > 60) {
    const at = vec(m.p)
    p.tracer = now
    if (at) all(r, { t: 'shot', id: p.id, p: at }, p)
  }
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048, perMessageDeflate: false })
wss.on('connection', ws => {
  const p = { id: 'p' + (++ids), ws, room: null, budget: 0, since: Date.now() }
  ws.alive = true
  ws._socket.setNoDelay(true)
  ws.on('pong', () => ws.alive = true)
  ws.on('message', raw => {
    if (Date.now() - p.since > 1000) { p.since = Date.now(); p.budget = 0 }
    if (++p.budget > 150) return
    try {
      const m = JSON.parse(raw)
      if (m && typeof m === 'object') handle(p, m)
    } catch (error) { console.error('Bad message:', error.message) }
  })
  ws.on('close', () => leave(p))
  ws.on('error', () => ws.terminate())
})
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue }
    ws.alive = false; ws.ping()
  }
}, 15000).unref()

let last = Date.now(), beat = 0
setInterval(() => {
  const now = Date.now(), dt = Math.min(.25, (now - last) / 1000)
  last = now; beat++
  for (const r of rooms.values()) {
    if (r.phase === 'over' && now >= r.over) { r.phase = 'lobby'; all(r, { t: 'lobby' }); roster(r) }
    if (r.phase !== 'play') continue
    for (const p of r.players.values()) {
      if (p.hp <= 0 && now - p.deadAt >= RESPAWN) revive(r, p)
      else if (p.hp > 0 && p.hp < 100 && now - p.hitAt > 5000) {
        p.hp = Math.min(100, p.hp + 5 * dt)
        if (beat % 10 === 0) send(p, { t: 'hp', hp: p.hp })
      }
    }
    if (r.mode === 'coop') coop(r, dt)
    const m = r.mission
    all(r, {
      t: 'snap', now,
      players: [...r.players.values()].filter(p => p.state).map(p => ({ id: p.id, hp: p.hp, ...p.state })),
      drones: [...r.drones.values()].map(d => ({ id: d.id, p: d.p.map(v => Math.round(v * 100) / 100), hp: d.hp / d.max, boss: d.boss })),
      mission: m && { n: m.n, kind: m.kind, at: m.at, progress: Math.floor(m.progress), goal: m.goal }
    })
  }
}, TICK)

server.listen(PORT, '0.0.0.0', () => console.log('Chakib Zenji 3 on port ' + PORT))
