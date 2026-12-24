import { readFileSync } from 'node:fs'
import { embedFonts, fontLicense } from '../scripts/fonts.mjs'

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')

export function trailerPage() {
  const page = read('trailer.html')
    .replace('/*STYLE*/', () => embedFonts(read('trailer.css')))
    .replace('//!PLAYER', () => read('trailer.js'))
  const notices = ['oxanium', 'barlow-condensed'].map(fontLicense).join('\n')
  return page + '<!--\n' + notices + '\n-->\n'
}
