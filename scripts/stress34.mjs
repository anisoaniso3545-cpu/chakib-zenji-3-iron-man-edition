import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
// Reproducible, native-resolution Ultra. Wait for actual GPU completion in
// each phase. Record contiguous RAF frames rather than timing only JS calls.
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding','--enable-precise-memory-info']})
try{
for(const tag of process.argv.slice(2)){
 const page=await newGamePage(browser,{viewport:{width:2560,height:1440}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,320))})
 await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
 const file=tag.startsWith('base')?join(dir,'base/diagnostics.html'):resolve('test/diagnostics.html')
 await page.goto(pathToFileURL(file).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:85000})
 const report={tag,sha:createHash('sha256').update(readFileSync(file)).digest('hex'),errors,scenes:{}}
 report.gpu=await page.evaluate(()=>{
   const p=pilot,v=p.view,r=v.renderer,gl=r.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
   p.options.preset('ultra');p.play(false,true,false,false,true);v.weather.set('clear',true)
   const top=new Map()

   window.calls={}
   for(const [obj,key,label] of [[p.blocks,'damage','damage'],[p.blocks,'update','buildings'],[p.invasion,'update','invasion'],[p.view,'render','draw'],[p.city,'update','city'],[p.crowd,'update','crowd']]){
     const f=obj[key].bind(obj)
     obj[key]=(...args)=>{const a=performance.now(),b=f(...args);calls[label]=(calls[label]||0)+performance.now()-a;return b}
   }
   window.audit=()=>{
     p.view.scene.traverseVisible(m=>{
       if(!m.geometry||!m.material)return
       const n=(m.geometry.index?.count||m.geometry.attributes.position?.count||0)*(m.count??1)/3
       const title=m.name||m.parent?.name||m.material.name||m.geometry.type
       top.set(title,(top.get(title)||0)+n)
     })
     const data=[...top].sort((a,b)=>b[1]-a[1]).slice(0,12);top.clear();return data
   }
   const pixel=new Uint8Array(4)
   window.finish=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
   for(let j=0;j<20;j++)p.step(1/30)
   finish()
   return {name:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),video:p.options.get().video,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight}
 })
 console.log(tag,report.gpu.name,report.gpu.width,report.gpu.height)
 for(const name of (process.env.AEGIS_PROBES||'turn,fire,impact,turn2').split(',')){
  const s=await page.evaluate(async name=>{
   const p=pilot,frames=[],cpu=[],peaks=[],mem=[],maxima={},key=(code,v)=>dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{code}))
   const raf=()=>new Promise(requestAnimationFrame)
   const mouse=(button,active)=>document.querySelector('#game').dispatchEvent(new MouseEvent(active?'mousedown':'mouseup',{button,bubbles:true}))
   const hit=name==='impact',attack=name==='fire'
   if(p.state().combat.hp<=0)p.reset(true,false,true)
   let maxTris=0,maxDraws=0
   p.pos.set(-75,143,162);p.setFly(true);p.vel.setScalar(0)
   if(attack){p.pos.set(104,95,297);p.look(-.57,-.09);mouse(2,true)}

   let prev=await raf()
   for(let i=0;i<320;i++){
     window.calls={}
     const now=performance.now()
     if(!attack)p.look(i*Math.PI/95,-.29+Math.sin(i*.04)*.35)
     if(hit&&i>23&&i<247&&i%23===0){
        const j=(i/23|0)-1
        p.breakAt(p.pos.clone().set([52,156,-52,-156][j%4],17+j%3*13,144+104*(j%4>=2?1:0)),32,p.pos.clone().set(0,-.2,-1).normalize())
     }
     p.step(1/60)
     cpu.push(+(performance.now()-now).toFixed(2))
     const f=p.state().render
     maxTris=Math.max(maxTris,f.triangles);maxDraws=Math.max(maxDraws,f.calls)
     if(i%40===0)mem.push([i,Math.round(performance.memory.usedJSHeapSize/1048576),p.state().mem,p.view.renderer.info.programs.length])
     for(const [k,v] of Object.entries(calls))maxima[k]=Math.max(v,maxima[k]||0)
     if(i===319)finish()
     const end=await raf(),ms=+(end-prev).toFixed(2);prev=end
     if(ms>25||cpu.at(-1)>14)peaks.push({i,ms,cpu:cpu.at(-1),calls:{...calls},f})
     frames.push(ms)
   }
   if(attack)mouse(2,false)
   const pct=(a,r)=>a.slice().sort((a,b)=>a-b)[Math.ceil(r*a.length)-1]
   const times=frames.slice(12)
   return {fps:+(1000*times.length/times.reduce((a,b)=>a+b)).toFixed(1),p95:pct(times,.95),p99:pct(times,.99),cpu95:pct(cpu,.95),peak:Math.max(...times),over33:times.filter(t=>t>33.34).length,maxTris,maxDraws,mem,maxima,peaks,frames,cpu,visible:audit(),hp:p.state().combat.hp}
  },name)
  report.scenes[name]=s
  console.log(name,s.fps,s.p95,s.p99,s.peak,s.over33,JSON.stringify(s.maxima),s.hp)
  writeFileSync(join(dir,tag+'.json'),JSON.stringify(report,null,2))
  assert.deepEqual(errors,[])
 }
 await page.close()
}
}finally{await browser.close()}
