import {buildSync} from 'esbuild'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'

// Bundle the same sample import as the game when rendering with the virtual clock.
export function audioSource(path){
  const filename=path?resolve(path):fileURLToPath(new URL('../src/sound.js',import.meta.url))
  const contents=readFileSync(filename,'utf8')+'\nwindow.audio=audio;window.suits=suits;'
  return buildSync({stdin:{contents,resolveDir:dirname(filename)},bundle:true,format:'iife',target:'es2022',write:false}).outputFiles[0].text
}
