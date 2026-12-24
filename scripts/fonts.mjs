import { readFileSync } from 'node:fs'

const fontRoot = new URL('../node_modules/@fontsource/', import.meta.url)

export function embedFonts(css) {
  function font(name, weight) {
    const file = new URL(name + '/files/' + name + '-latin-' + weight + '-normal.woff2', fontRoot)
    return 'data:font/woff2;base64,' + readFileSync(file).toString('base64')
  }
  return css.replace('UI_FONT', font('oxanium', 600))
            .replace('DISPLAY_FONT', font('barlow-condensed', 800))
}

export function fontLicense(name) {
  return readFileSync(new URL(name + '/LICENSE', fontRoot), 'utf8').replaceAll('--', '—')
}
