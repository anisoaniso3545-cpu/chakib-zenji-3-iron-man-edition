import { trailerPage } from './player.mjs'
// Stage only the standalone release, trailer player and compressed public media.
import {readFileSync as read, writeFileSync, mkdirSync, readdirSync, lstatSync} from "node:fs"
import {fileURLToPath} from "node:url"
import {createHash} from "node:crypto"
import {strict as assert} from "node:assert"
import {resolve,join} from "node:path"
const base=fileURLToPath(new URL("./public/",import.meta.url))
const film=resolve(process.argv[2]||fileURLToPath(new URL("./web-media/",import.meta.url)))
const source=read(new URL("../dist/AEGIS.html",import.meta.url),"utf8")
const trailer=trailerPage()
assert(source.includes("<title>AEGIS</title>") && !/window\.pilot|\/\/!GAME|<!--WORDMARK-->|SKY_TEXTURE|ASPHALT_TEXTURES/.test(source))
const slot='<div class="tools">'
assert.equal(source.split(slot).length,2)
const link=`<a id="openTrailer" href="/trailer" aria-label="Watch release trailer" title="Watch release trailer"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M10 7.7V16.3L16.8 12Z" stroke="none" fill="currentColor"/></svg><span>Trailer</span></a>`
const web=`<meta property="og:image" content="/poster-ignition.jpg">
<meta property="og:title" content="AEGIS">
<meta property="og:description" content="Fly through a destructible city in powered armor. Hunt down the shield relays and close the rift in your browser.">
<style>
#openTrailer{height:var(--edge);display:flex;align-items:center;justify-content:center;gap:8px;pointer-events:auto;color:#ffcc74;background:linear-gradient(145deg,#3a3023ed,#161c29ed);box-shadow:var(--shine);border:1px solid #ffc36888;border-radius:12px;padding:0 14px;text-decoration:none;text-transform:uppercase;letter-spacing:.11em;font-size:clamp(10px,.78vw,14px)}
#openTrailer:is(:hover,:focus-visible){background:#543e20;color:#fff4db;border-color:#ffc358}
#openTrailer svg{width:21px;height:21px}
body:not([data-mode="home"]) #openTrailer,body.overview #openTrailer{display:none}
@media(max-width:1090px){#openTrailer{padding:0 10px}}
@media(max-width:850px) and (min-width:601px){#openTrailer{padding:0;width:var(--edge)}#openTrailer span{display:none}}
@media(max-width:600px){#openTrailer{padding:0 9px;height:31px;gap:6px;border-radius:9px}#openTrailer svg{width:17px;height:17px}}
@media(max-width:360px){#openTrailer{padding:0 5px;letter-spacing:.05em}}
.touch33 #menu .tools #openTrailer{width:var(--edge);height:var(--edge);padding:0}
.touch33 #openTrailer span{display:none}
@media(max-width:390px){.touch33 #menu .tools{gap:3px}}
</style></head>`
const html=source.replace('</head>',web).replace(slot,slot+link)
assert.equal(html.replace(web,'</head>').replace(link,''),source)
const headers=`/*
  Cache-Control: public, max-age=0, must-revalidate, no-transform
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
`
const uploads=new Map([['index.html',Buffer.from(html)],['trailer.html',Buffer.from(trailer)],['_headers',Buffer.from(headers)]])
const sizes={}
const stride=16*1024*1024
for(const name of ['aegis-ignition.mp4','aegis-ignition-av1.mp4','poster-ignition.jpg']){
  const path=join(film,name)
  assert(trailer.includes('/'+name) && lstatSync(path).isFile(),name)
  const data=read(path)
  if(name.endsWith('.mp4')){
    assert(data.length>1e6&&data.length<=stride*24)
    assert.equal(data.toString('ascii',4,8),'ftyp')
    assert(data.indexOf('moov')>0&&data.indexOf('moov')<data.indexOf('mdat'))
    const sha256=createHash('sha256').update(data).digest('hex')
    const parts=[]
    for(let off=0;off<data.length;off+=stride){
      const file=name.slice(0,-4)+'-'+parts.length+'.bin'
      uploads.set(file,data.subarray(off,off+stride))
      parts.push('/'+file)
    }
    sizes['/'+name]={length:data.length,stride,sha256,parts}
  }else{
    assert(data.length>30000&&data.length<25*1024*1024)
    assert.equal(data.readUInt16BE(),0xffd8)
    uploads.set(name,data)
  }
}
// Media can be cached for a day. Give each encode its own playback URL
// while keeping the public video paths and the range-serving worker stable.
const player=trailer.replaceAll(/\/aegis-ignition(?:-av1)?\.mp4/g,
  path=>path+'?v='+sizes[path].sha256.slice(0,12))
uploads.set('trailer.html',Buffer.from(player))
writeFileSync(new URL('./media.json',import.meta.url),JSON.stringify(sizes,null,2)+'\n')
mkdirSync(base,{recursive:true})
assert(lstatSync(base).isDirectory())
for(const entry of readdirSync(base,{withFileTypes:true}))assert(entry.isFile()&&uploads.has(entry.name),'Unexpected deploy entry '+entry.name)
for(const [name,data] of uploads){
 writeFileSync(join(base,name),data)
 console.log(name,data.length,createHash('sha256').update(data).digest('hex'))
}
