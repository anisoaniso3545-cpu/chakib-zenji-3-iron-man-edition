// Run from the project root after changing clouds.jpg, hangarLights or three.
// Default prints the byte counts. --write also replaces lighting.js.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {DataUtils,ColorManagement,REVISION} from 'three'
import {strict as assert} from 'node:assert'
const source=readFileSync('src/textures/clouds.jpg')
const shader=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {hangarLights} from './src/hangar.js'
window.filterProbes=async input=>{
 const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
 const gl=renderer.getContext()
 const pmrem=new T.PMREMGenerator(renderer)
 const img=new Image()
 img.src='data:image/jpeg;base64,'+input
 await img.decode()
 const can=document.createElement('canvas')
 can.width=1024;can.height=512
 const ctx=can.getContext('2d',{alpha:false})
 ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,can.width,can.height)
 const road=new T.CanvasTexture(can)
 road.colorSpace=T.SRGBColorSpace
 road.mapping=T.EquirectangularReflectionMapping
 function bake(env){
   const target=pmrem.fromEquirectangular(env),{width:w,height:h}=target
   const pixels=new Uint16Array(w*h*4)
   renderer.readRenderTargetPixels(target,0,0,w,h,pixels)
   if(gl.getError()!==gl.NO_ERROR)throw Error('Half-float readback unavailable on this device')
   const bytes=new Uint8Array(pixels.buffer)
   let b64=''
   for(let i=0;i<bytes.length;i+=24576)b64+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)))
   target.dispose();env.dispose()
   return {w,h,b64}
 }
 const city=bake(road),hangar=bake(hangarLights())
 pmrem.dispose();renderer.dispose()
 return {city,hangar}
}`},bundle:true,format:'iife',platform:'browser',target:'es2022',write:false})
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
let data
try{
 const page=await browser.newPage()
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await page.addScriptTag({content:shader.outputFiles[0].text})
 data=await page.evaluate(bytes=>window.filterProbes(bytes),source.toString('base64'))
}finally{await browser.close()}
function compress({w,h,b64},hdr){
 const input=Buffer.from(b64,'base64'),n=w*h
 assert.equal(input.length,n*8)
 const pack=Buffer.alloc(n*(hdr?6:3))
 let max=0
 for(let c=0;c<3;c++){
   let prev=0
   for(let i=0;i<n;i++){
     const bits=input.readUInt16LE(i*8+2*c)
     const linear=DataUtils.fromHalfFloat(bits)
     max=Math.max(max,linear)
     const value=hdr?bits:Math.round(Math.min(1,linear<=.0031308?linear*12.92:1.055*Math.pow(linear,1/2.4)-.055)*255)
     const d=value-prev
     pack[c*n+i]=d
     if(hdr)pack[(3+c)*n+i]=d>>8
     prev=value
   }
 }
 assert(max>.3&&Number.isFinite(max))
 const bytes=gzipSync(pack,{level:9}).toString('base64')
 console.log({w,h,hdr,max,source:input.length,encoded:bytes.length})
 return [w,h,hdr,bytes]
}
const probes=[compress(data.city,false),compress(data.hangar,true)]
const sig=createHash('sha256').update(source).digest('hex')
const module=`// Lighting probes for three r${REVISION}, generated with node test/bake-lighting.mjs --write.
// Sky SHA256 ${sig}. Keep the visible 4K source separate.
// [width, height, HDR, gzip of delta-coded RGB planes, base64]
export const lightProbes=${JSON.stringify(probes)}\n`
if(process.argv.includes('--write'))writeFileSync('src/lighting.js',module)
