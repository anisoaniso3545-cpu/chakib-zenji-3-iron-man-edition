import { gzipSync } from 'node:zlib'
import { readFileSync, existsSync } from 'node:fs'
export function embed19(keys=['titan','astoria','street','tower','wardrobe','district20','architecture21','vehicles21','people21','rig23'],compressed=false) {
  const output={}
  for (const key of keys) {
    const url=new URL('../models/glb/'+key+'.glb',import.meta.url)
    if(existsSync(url)){
      const bytes=readFileSync(url)
      output[key]=compressed?'gz:'+gzipSync(bytes,{level:9}).toString('base64'):bytes.toString('base64')
    }
  }
  return {__ASSETS19__:JSON.stringify(output)}
}
