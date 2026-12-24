// Run from the game root: node test/beam22.mjs baseline|candidate|both [1-9] [--from22]
// Keep the GPU idle. This uses the game's real animation frame loop and controls.
// No simulated frame calls, speedup flags, forced readback or screenshot pauses.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
const [mode='both',repeats='1']=process.argv.slice(2)
assert(['both','baseline','candidate'].includes(mode)&&/^[1-9]$/.test(repeats))
const recent=process.argv.includes('--from22'),folder=recent?'test/v23':'test/v22'
const files={baseline:folder+'/previous/diagnostics.html',candidate:'test/diagnostics.html'}
const out=resolve(folder+'/bench'),viewport={width:1600,height:900}
mkdirSync(out,{recursive:true})
const executablePath=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x))
const args=['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']
const report={created:new Date().toISOString(),mode,repeats:+repeats,viewport,executablePath,args,runs:[],notes:[
 'Fresh browser per file and repeat. A fresh city per case via the regular reset. Weather set to clear. Seeded random stream. No shader cache flush within a run.',
 'Wall times measured at requestAnimationFrame callbacks following the game draw. Intervals include all game, GPU queue and browser costs. This is not a GPU fence or a display refresh measurement.',
 'Controls use the same fixed start and starting velocity. Flight uses A along a facade, boost uses W + Shift along an avenue. Targets and endpoints may differ as motion and wall times differ.',
 'Area is game-reported building damage (square metres), hits include scenery and props. Attack counters come from the game. Min speed is evaluated in the 0.4 to 1.4 second active window.',
 'Every frame includes a wall delta, game delta, speed, area, actual action and resolution. A lost frame makes game time lag wall time when dt is clamped. No fake time or forced GPU synchronization.',
 'Nearest rank p95 and peak use all frames, including shader warmup on first action. CPU region timings are inclusive for the named operations, and are not additive.'
]}
const cases=[['ground','control'],['ground','sweep'],['flight','control'],['flight','sweep'],['boost','control'],['boost','sweep'],['ground','beam'],['flight','beam'],['ground','flame'],['flight','flame']]
const scenarios=cases.map(([route,skill])=>({route,skill,name:route+'-'+skill}))
const rnd=n=>+n.toFixed(3)
const save=()=>writeFileSync(join(out,mode+'-report.json'),JSON.stringify(report,null,2))
const summarize=s=>{
 const f=s.frames,n=f.length
 const sorted=f.map(k=>k.ms).sort((a,b)=>a-b)
 const pick=q=>rnd(sorted[Math.ceil(n*q)-1])
 const wall=f.reduce((a,b)=>a+b.ms,0)
 const mid=f.filter(k=>k.t>=.4&&k.t<=1.4)
 assert(mid.length,'no active samples')
 return {case:s.name,n,fps:rnd(1000*n/wall),avgMs:rnd(wall/n),p50:pick(.5),p95:pick(.95),p99:pick(.99),peak:pick(1),over33:f.filter(k=>k.ms>1000/30).length,over66:f.filter(k=>k.ms>1000/15).length,
  ratio:rnd(s.gameSeconds*1000/wall),minSpeed:rnd(Math.min(...mid.map(k=>k.speed))),distance:rnd(s.start[2]-s.end[2]),hits:s.hits,area:s.area,cuts:s.combat.sweepCuts,
  damageMs:rnd(f.reduce((a,b)=>a+b.damageMs,0)),maxDamageMs:rnd(Math.max(...f.map(k=>k.damageMs))),updateMs:rnd(f.reduce((a,b)=>a+b.updateMs,0)),maxUpdateMs:rnd(Math.max(...f.map(k=>k.updateMs))),minWidth:Math.min(...f.map(k=>k.width))}
}
async function run(id,take){
 const file=files[id],sha256=createHash('sha256').update(readFileSync(file)).digest('hex')
 if(id==='baseline')assert.equal(sha256,recent?'d35f9c182d7aa9eec930f70f2696fd417bb4eb0a0ce1ac61fb1da48185a9a1ed':'e920e32c30a8454ef65ee5e88f82e0a677975bdf33509631110a56565458bc86')
 const browser=await chromium.launch({executablePath,headless:true,args})
 const record={id,take,file,sha256,browser:browser.version(),errors:[],scenes:[],summary:[]}
 report.runs.push(record)
 try{
  const page=await newGamePage(browser,{viewport})
  page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))record.errors.push(e.text().slice(0,256))})
  page.on('pageerror',e=>record.errors.push(e.message.slice(0,256)))
  page.on('request',req=>{if(/^https?:/.test(req.url()))record.errors.push(req.url())})
  await page.addInitScript(()=>{
    let seed=19221
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  })
  await page.goto(pathToFileURL(resolve(file)).href)
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
  record.gpu=await page.evaluate(()=>{
    const p=pilot,gl=p.view.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
    const result=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
    p.play(false,false,false,true)
    p.view.weather.set('clear',true)
    const cpu=window.benchCPU={damageMs:0,updateMs:0}
    for(const key of ['damage','update']){
      const orig=p.blocks[key]
      p.blocks[key]=function(...args){
        const t=performance.now()
        const res=orig.apply(this,args)
        cpu[key+'Ms']+=performance.now()-t
        return res
      }
    }
    return result
  })
  assert(record.gpu&&!/swiftshader|llvmpipe|basic render|software/i.test(record.gpu),'Hardware WebGL required')
  console.log(id,take,record.gpu)
  await page.waitForTimeout(1250)
  for(const scene of scenarios){
   const data=await page.evaluate(async({name,route,skill})=>{
    const p=pilot,gl=p.view.renderer.getContext(),cpu=window.benchCPU
    const frames=[],air=route!=='ground',boost=route==='boost'
    const next=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
    const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}))
    const mouse=down=>document.querySelector('#game').dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{button:2,buttons:down?2:0,bubbles:true}))
    p.play(false,true,false,true)
    p.view.weather.set('clear',true)
    const origin=air?[boost?0:6,18,374]:[6,.021,349]
    p.pos.set(...origin);p.look(boost?0:-Math.PI/2,air?0:.19)
    p.setFly(air)
    const settle=await next()
    while(await next()-settle<420){}
    const start=p.pos.toArray(),before=p.state()
    if(air!==before.flying||!air&&!before.landed||before.combat.action!=='idle'||before.mode!=='play'||before.suit!==0)throw Error('Incorrect start '+JSON.stringify(before))
    if(air){
      key(boost?'KeyW':'KeyA',true)
      if(boost)key('ShiftLeft',true)
      p.vel.set(0,0,boost?-102:-33.6)
    }
    const startTime=before.time
    const t0=performance.now()
    if(skill==='beam')mouse(true)
    if(skill==='sweep')key('Digit4',true)
    if(skill==='flame')key('Digit3',true)
    let last=t0,prior=startTime
    cpu.updateMs=cpu.damageMs=0
    do{
      const stamp=await next(),s=p.state()
      frames.push({t:s.time-startTime,ms:stamp-last,dt:s.time-prior,speed:s.speed,action:s.combat.action,air:s.flying,
        area:p.blocks.stats.area,hits:s.hitCount,cuts:s.combat.sweepCuts,flames:s.combat.flame,width:gl.drawingBufferWidth,...cpu})
      prior=s.time;last=stamp
      cpu.updateMs=cpu.damageMs=0
    }while((last-t0<2150||prior-startTime<1.75)&&last-t0<10000)
    const end=p.pos.toArray(),{combat,hitCount}=p.state()
    if(skill==='beam')mouse(false)
    if(skill==='sweep')key('Digit4',false)
    if(skill==='flame')key('Digit3',false)
    if(air)key(boost?'KeyW':'KeyA',false)
    if(boost)key('ShiftLeft',false)
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL failure')
    return {name,start,end,gameSeconds:prior-startTime,frames,combat,hits:hitCount,area:p.blocks.stats.area,collapses:p.blocks.stats.collapses}
   },scene)
   const row=summarize(data)
   record.scenes.push(data);record.summary.push(row)
   console.log(id,take,JSON.stringify(row));save()
  }
  console.table(record.summary)
  assert.deepEqual(record.errors,[])
  for(const s of record.scenes){
    const [route,skill]=s.name.split('-')
    assert(s.gameSeconds>=1.75,s.name+' incomplete time sample')
    assert(s.frames.every(f=>f.air===(route!=='ground')),s.name+' unexpectedly changed flight state')
    if(route!=='ground')assert(s.start[2]-s.end[2]>5,s.name+' did not move')
    if(id==='candidate'&&route!=='ground'){
      const reference=record.summary.find(r=>r.case===route+'-control'),current=record.summary.find(r=>r.case===s.name)
      assert(current.minSpeed>=reference.minSpeed*.98,s.name+' lost propulsion')
      assert(current.ratio>=.97,s.name+' lost wall time')
    }
    if(skill==='control'){assert(!s.hits&&!s.area,s.name+' unexpected damage');continue}
    assert(s.frames.some(k=>k.action===skill),s.name+' inactive')
    assert(s.hits>0&&s.area>0,s.name+' no real damage')
    if(skill==='sweep')assert(s.combat.sweep===1&&s.combat.sweepCuts>0,s.name+' no cuts')
    if(skill==='flame')assert(s.combat.flame>=10,s.name+' no repeated jets')
  }
 }finally{save();await browser.close()}
}
for(let t=0;t<+repeats;t++){
 const order=mode==='both'?Object.keys(files):[mode]
 if(t%2)order.reverse()
 for(const id of order)await run(id,t+1)
}
report.passed=true;save()
console.log('BEAM BENCH OK',mode,repeats)

