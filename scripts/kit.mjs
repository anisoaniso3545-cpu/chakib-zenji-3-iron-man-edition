// Bootstrap with Node built-ins only. Use an explicit allowlist so local config,
// Blender backups and changes outside the starter never follow a new game.
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const skill = '.agents/skills/aegis-dev'
const read = file => readFileSync(join(root, file))
const json = file => JSON.parse(read(file))
const encode = value => JSON.stringify(value, null, 2) + '\n'

function skillFiles() {
  return new Map(['SKILL.md', 'agents/openai.yaml'].map(file => [file, read(skill + '/' + file)]))
}

function starterFiles() {
  const files = new Map()
  for (const [file, data] of skillFiles()) files.set(skill + '/' + file, data)
  for (const file of ['index.html', 'style.css', 'game.js', 'course.js', 'README.md',
                       'build.mjs', 'serve.mjs', 'test.mjs', 'browser.mjs']) {
    files.set(file, read('examples/sky-relay/' + file))
  }
  files.set('AGENTS.md', read('examples/sky-relay/agent-notes.md'))
  files.set('.gitignore', 'node_modules/\ndist/\nartifacts/\n.env*\n.npmrc\n*.log\n')
  for (const file of ['LICENSE', 'scripts/embed19.mjs', 'src/textures/clouds.jpg']) {
    files.set(file, read(file))
  }
  for (const name of ['hero', 'assets19', 'assembly', 'suits', 'motion', 'motion32', 'aero',
                      'thrust32', 'gear30', 'wardrobe20', 'titan19-map', 'titan19', 'armor25']) {
    const file = 'src/' + name + '.js'
    files.set(file, read(file))
  }
  for (const name of ['thrust32-data', 'gear32-data', 'assets30-data', 'motion32-clips']) {
    const file = 'models/generated/' + name + '.js'
    files.set(file, read(file))
  }
  const inventory = json('models/manifest.json')
  const manifest = {}
  for (const name of ['titan', 'wardrobe', 'rig23']) {
    const file = 'models/glb/' + name + '.glb'
    if (!inventory[file]) throw Error('Missing model manifest entry for ' + file)
    manifest[file] = inventory[file]
    files.set(file, read(file))
  }
  files.set('models/manifest.json', encode(manifest))

  // Reuse pinned versions, integrity data and all native esbuild targets.
  const source = json('package.json')
  const lock = json('package-lock.json')
  const pkg = {
    name: 'sky-relay', version: '0.1.0', private: true, type: 'module',
    license: source.license,
    scripts: {
      setup: 'npm ci --ignore-scripts --include=dev --no-audit --no-fund && npm run build && npm test',
      build: 'node build.mjs', start: 'node serve.mjs', test: 'node test.mjs',
      'test:browser': 'npm run build && node browser.mjs'
    },
    dependencies: { three: source.dependencies.three },
    devDependencies: { esbuild: source.devDependencies.esbuild, 'playwright-core': source.devDependencies['playwright-core'] }
  }
  const {name, version, license, dependencies, devDependencies} = pkg
  const packages = { '': {name, version, license, dependencies, devDependencies} }
  for (const [id, info] of Object.entries(lock.packages)) {
    if (id === 'node_modules/three' || id === 'node_modules/esbuild' || id === 'node_modules/playwright-core' ||
        id.startsWith('node_modules/@esbuild/')) packages[id] = info
  }
  files.set('package.json', encode(pkg))
  files.set('package-lock.json', encode({name, version, lockfileVersion: lock.lockfileVersion, requires: true, packages}))
  return files
}

function writeNew(base, files) {
  // Reserve the leaf exclusively, even if an empty directory or symlink exists.
  mkdirSync(dirname(base), {recursive: true})
  try {
    mkdirSync(base)
  } catch (error) {
    if (error.code === 'EEXIST') throw Error('Refusing to overwrite ' + base)
    throw error
  }
  for (const [file, data] of files) {
    const target = join(base, file)
    mkdirSync(dirname(target), {recursive: true})
    writeFileSync(target, data, {flag: 'wx'})
  }
  console.log('Created', base)
}

function main([command, dest, ...extra]) {
  if (!['create-game', 'install-skill'].includes(command) || !dest || dest.startsWith('-') || extra.length) {
    throw Error('Usage: npm run create-game -- ../new-game  OR  npm run install-skill -- ../existing-project')
  }
  const target = resolve(dest)
  if (command === 'install-skill') {
    if (!statSync(target).isDirectory()) throw Error('Choose an existing project directory')
    const files = skillFiles()
    files.set('LICENSE', read('LICENSE'))
    writeNew(join(target, skill), files)
    console.log('Open the target project and request $aegis-dev.')
  } else {
    writeNew(target, starterFiles())
    console.log('In the new directory, run npm run setup, then npm start.')
  }
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
