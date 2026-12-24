// Release checks. Never print the contents of a potential credential.
import { readFileSync as read, existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { trailerPage } from '../cloudflare/player.mjs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const hash = data => createHash('sha256').update(data).digest('hex')
const license = read('LICENSE', 'utf8').trim()
const credits = ['https://github.com/Mnilax/aegis', 'https://x.com/mnilax']
for (const file of ['dist/AEGIS.html','dist/Motion Lab.html']) {
  const page = read(file, 'utf8')
  assert(page.includes(license), file + ' missing license')
  for (const url of credits) assert(page.includes('href="' + url + '"'), file + ' missing credit link')
  assert(!/window\.pilot|\/\/!(?:GAME|LAB)|SKY_TEXTURE|ASPHALT_TEXTURES|\/\*STYLE\*\/|DISPLAY_FONT|UI_FONT/.test(page), file)
  console.log(file, hash(page))
}
// The trailer and lab templates pull their styles and fonts in at build time.
const trailer = trailerPage()
for (const name of ['Oxanium', 'Barlow']) assert(trailer.includes('The ' + name + ' Project Authors'))
assert.equal(trailer.match(/data:font\/woff2;base64,/g)?.length, 2)
assert(trailer.includes("getElementById('watch')"))
assert(!/\/\*STYLE\*\/|\/\/!PLAYER|DISPLAY_FONT|UI_FONT/.test(trailer))

const inventory = JSON.parse(read('models/manifest.json', 'utf8'))
for (const [file, expected] of Object.entries(inventory)) {
  const data = read(file)
  assert.equal(hash(data), expected.sha256, file + ' differs from the model manifest')
  if (file.endsWith('.blend')) {
    assert(data.includes(Buffer.from('AEGIS Credits')), file)
    assert(data.subarray(0,7).equals(Buffer.from('BLENDER')), file)
  } else {
    assert.equal(data.subarray(0,4).toString(), 'glTF', file)
    assert.equal(data.readUInt32LE(8), data.length, file)
  }
}
for (const pkg of Object.values(JSON.parse(read('package-lock.json','utf8')).packages)) {
  if (!pkg.resolved) continue
  assert(pkg.resolved.startsWith('https://registry.npmjs.org/') && pkg.integrity?.startsWith('sha512-'))
}
if (existsSync('.git')) {
  const tracked = execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean)
  const forbidden = /(^|\/)(?:\.env(?:\..*)?|\.dev\.vars.*|\.wrangler|\.npmrc|\.netrc|node_modules|dist|artifacts|id_rsa|id_ed25519|wrangler\.toml|credentials\.json)(?:\/|$)|\.(?:key|pem|pfx|p12|zip|har|mp4|blend\d+)$/i
  const suspicious = /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|(?:gh[pousr]_|github_pat_)[a-zA-Z0-9_]{30,}|https?:\/\/[^/\s:@]+:[^/\s@]+@|[a-z]:[\\/](?:Users|Documents and Settings)[\\/]|\/Users\/[^/\s]+\/|\/home\/[^/\s]+\//i
  for (const file of tracked) {
    if (/\.(?:blend|glb)$/i.test(file)) {
      assert(file.startsWith('models/') && Object.hasOwn(inventory, file), 'Unlisted model ' + file)
    }
    assert(!forbidden.test(file), 'Private or generated path ' + file)
    assert(statSync(file).size < 50 * 1024 * 1024, 'Oversized file ' + file)
    const raw = read(file, 'latin1')
    assert(!suspicious.test(raw) && !/AKIA[A-Z0-9]{16}/.test(raw), 'Review possible sensitive data in ' + file)
  }
  console.log(tracked.length, 'tracked files checked')
}
console.log(Object.keys(inventory).length, 'model hashes checked')
