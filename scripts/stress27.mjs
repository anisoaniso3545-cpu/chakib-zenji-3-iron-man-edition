// Headless Chrome, realtime native requestAnimationFrame. Run without other browser tasks.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out=process.env.AEGIS_TEST_OUT||'artifacts/v27'
mkdirSync(out,{recursive:true})
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
// Sample every frame including transitions. No screenshots while timing.
const file=resolve('test/diagnostics.html')
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
try{
  const page=await newGamePage(browser,{viewport:{width:1920,height:1080}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))errors.push(e.text().slice(-230))})
  await page.goto(pathToFileURL(file).href)
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
  const report=await page.evaluate(async()=>{
    const p=pilot,frames=[],transitions=[],counts={},spots=[]
    const key=(code,up=false)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code}))
    const raf=()=>new Promise(requestAnimationFrame)
    p.play()
    p.view.weather.set('clear',true)
    let before=await raf()
    while(performance.now()-before<1500)await raf()
    key('KeyG')
    const stamp=performance.now()
    const first=await raf()
    const entry=performance.now()-stamp
    before=first
    let current=''
    key('KeyW')
    const width=document.getElementById('game').width
    for(;;){
      const now=await raf(),t=(now-first)/1000
      const tag=t<3?'fly':t<6?'swings':t<9?'orbit':t<12?'coaster':t<15?'wheel':'exit'
      if(tag!==current){
        if(p.pier.riding)key('Enter')
        if(tag!=='fly'){
          key('KeyW',true)
          key('KeyG')
          const i=['coaster','swings','orbit','wheel'].indexOf(tag)
          for(let j=0;j<i;j++)key('KeyY')
          if(i>=0)key('Enter')
          transitions.push([tag,p.pier.riding,p.pos.toArray()])
        }
        current=tag
      }
      if(tag==='fly')p.look(-.1*Math.min(1,t/3),.028)
      if(p.pier.riding)p.pier.look(4*Math.sin(t*4),1.3*Math.cos(t*2))
      const ms=now-before
      counts[tag]=(counts[tag]||0)+1
      frames.push(ms)
      if(ms>16.68)spots.push({t,ms,tag})
      before=now
      if(t>=16.3)break
    }
    const sorted=frames.toSorted((a,b)=>a-b),n=frames.length
    return {entry,n,fps:1000*n/(before-first),p95:sorted[Math.ceil(n*.95)-1],p99:sorted[Math.ceil(n*.99)-1],
      peak:sorted[n-1],width,exitWidth:document.getElementById('game').width,transitions,counts,spots}
  })
  report.sha=createHash('sha256').update(readFileSync(file)).digest('hex')
  writeFileSync(join(out,'stress.json'),JSON.stringify(report,null,2))
  console.log('Stress',report.n,report.fps,report.p95,report.p99,report.peak,report.spots.length,report.width,report.exitWidth)
  assert.equal(report.width,1920)
  assert.deepEqual(report.transitions.map(a=>a[1]),['swings','orbit','coaster','wheel',''])
  assert(report.fps>55&&report.p95<21)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
