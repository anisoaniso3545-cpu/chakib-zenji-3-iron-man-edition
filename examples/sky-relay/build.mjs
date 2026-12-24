import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { embed19 } from './scripts/embed19.mjs'

const read = file => readFileSync(file, 'utf8')
const models = Object.keys(JSON.parse(read('models/manifest.json'))).map(file => file.split('/').pop().slice(0, -4))
const assets = embed19(models, true)
const embedded = JSON.parse(assets.__ASSETS19__)
for (const key of models) {
  if (!embedded[key]) throw Error('Missing GLB for ' + key)
}
const result = await build({
  entryPoints: ['game.js'], bundle: true, minify: true, write: false,
  format: 'iife', target: 'es2022', legalComments: 'inline',
  define: {...assets, DEBUG: 'false'}
})
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const sky = 'data:image/jpeg;base64,' + readFileSync('src/textures/clouds.jpg').toString('base64')
const notices = [read('LICENSE'), read('node_modules/three/LICENSE'),
  'Sky Relay adapts the AEGIS pilot and animations for a gate race.',
  'Sky • Kloofendal 48d Partly Cloudy Pure Sky, Poly Haven, CC0',
  'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky'].join('\n')
const page = read('index.html').replace('SKY_TEXTURE', () => sky)
  .replace('/*STYLE*/', () => read('style.css')).replace('//!GAME', () => js)
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', page + '\n<!--\n' + notices.replaceAll('--', '—') + '\n-->\n')
console.log('Open dist/index.html offline or run npm start.')
