import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { course } from './course.js'
import { suits } from './src/suits.js'
import { model19 } from './src/assets19.js'

assert(Number.isInteger(course.suit) && suits[course.suit], 'Unknown suit')
for (const value of [course.speed, course.radius]) assert(Number.isFinite(value) && value > 0)
assert(course.gates.length > 0)
let last = 0
for (const gate of course.gates) {
  assert(gate.length === 3 && gate.every(Number.isFinite) && gate[2] > last, 'Gates must advance along the course')
  last = gate[2]
}
for (const [file, data] of Object.entries(JSON.parse(readFileSync('models/manifest.json', 'utf8')))) {
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), data.sha256, file)
}
assert(model19('titan').some(part => part), 'Titan geometry did not load')
const html = readFileSync('dist/index.html', 'utf8')
for (const text of [readFileSync('LICENSE', 'utf8').trim(), 'https://github.com/Mnilax/aegis',
                    'https://x.com/mnilax', 'data:image/jpeg;base64,', 'gz:', 'three.js authors']) {
  assert(html.toLowerCase().includes(text.toLowerCase()), 'Missing asset or notice: ' + text.slice(0, 40))
}
assert(!/SKY_TEXTURE|\/\/!GAME|\/\*STYLE\*\//.test(html))
console.log('Passed course, pilot, model hashes and offline package checks.')
