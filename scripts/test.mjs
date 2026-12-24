import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const browser = process.argv.includes('--browser')
const tests = (browser
  ? 'release34 sites34 altitude36 credits'
  : 'stats harbor fleet17 defense35 tower20 invasion34 spires34 destruction-queue reflection-field rubble17 fracture29 collapse18 fleet33 contacts34 wreck34 carrier34 bridge-fall map23 architecture21 ruins settling interior panes facade32 gamepad32 vehicles21 attack34 gear32 fx32 deck33 carrier33 fracture motion32 airspace36 panels36').split(' ')

mkdirSync('artifacts', { recursive: true })
process.env.AEGIS_TEST_OUT ??= 'artifacts'
function run(...args) {
  console.log('Running', ...args)
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
if (browser) {
  run('scripts/build.mjs')
  run('scripts/build.mjs', '--test')
}
for (const test of tests) run('test/' + test + '.mjs')
run('test/kit.mjs', ...(browser ? ['--browser'] : []))
console.log(tests.length + 1, 'checks passed')
