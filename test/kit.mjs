// Build outside the checkout with only the starter's declared dependencies.
import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const tmp = mkdtempSync(join(tmpdir(), 'aegis-kit-'))
const game = join(tmp, 'my game')
const skill = '.agents/skills/aegis-dev'
const script = join(root, 'scripts/kit.mjs')
const read = file => readFileSync(file, 'utf8')
function run(cwd, args, refuse = false) {
  const result = spawnSync(process.execPath, args, {cwd, encoding: 'utf8', timeout: 120000})
  if (result.error) throw result.error
  if (refuse) {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Refusing to overwrite/)
  } else {
    assert.equal(result.status, 0, result.stdout + result.stderr)
    if (args[0] === 'browser.mjs') console.log(result.stdout.trim())
  }
}

try {
  run(root, [script, 'install-skill', tmp])
  for (const file of ['SKILL.md', 'agents/openai.yaml']) {
    assert.equal(read(join(tmp, skill, file)), read(join(root, skill, file)))
  }
  writeFileSync(join(tmp, skill, 'SKILL.md'), 'custom skill')
  run(root, [script, 'install-skill', tmp], true)
  assert.equal(read(join(tmp, skill, 'SKILL.md')), 'custom skill')

  run(root, [script, 'create-game', game])
  assert.equal(read(join(game, 'LICENSE')), read(join(root, 'LICENSE')))
  assert.equal(read(join(game, skill, 'SKILL.md')), read(join(root, skill, 'SKILL.md')))
  assert.equal(read(join(game, 'AGENTS.md')), read(join(root, 'examples/sky-relay/agent-notes.md')))
  assert(!readdirSync(game).some(f => /^\.(?:git$|npmrc|env)|^node_modules$/.test(f)))

  // Mirror the installed, locked packages without using npm's network or cache.
  const packages = JSON.parse(read(join(game, 'package-lock.json'))).packages
  for (const [id, info] of Object.entries(packages)) {
    if (!id) continue
    const from = join(root, id)
    if (info.optional && !existsSync(from)) continue
    assert.equal(JSON.parse(read(join(from, 'package.json'))).version, info.version)
    cpSync(from, join(game, id), { recursive: true })
  }
  run(game, ['build.mjs'])
  run(game, ['test.mjs'])
  if (process.argv.includes('--browser')) {
    process.env.AEGIS_TEST_OUT = resolve(process.env.AEGIS_TEST_OUT ?? 'artifacts')
    run(game, ['browser.mjs'])
  }

  const source = join(game, 'course.js')
  const modified = read(source) + '\ncourse.gates.reverse()\n'
  writeFileSync(source, modified)
  run(root, [script, 'create-game', game], true)
  assert.equal(read(source), modified)
  const bad = spawnSync(process.execPath, ['test.mjs'], {cwd:game, encoding:'utf8'})
  assert.equal(bad.status, 1)
  assert.match(bad.stderr, /Gates must advance/)
  console.log('Passed kit generation, independent build, skill installation and overwrite guards.')
} finally {
  rmSync(tmp, {recursive:true, force:true})
}
