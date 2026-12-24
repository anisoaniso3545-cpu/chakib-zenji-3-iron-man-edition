// From project root: node test/bench20.mjs both 3
// Run serially on an idle machine. No build, network service or publication.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'

const [mode='both',repeats='2']=process.argv.slice(2)
assert(['both','candidate','baseline'].includes(mode)&&/^[1-9]$/.test(repeats),'Use (baseline|candidate|both) [1-9]')
const out=resolve('test/v21/bench'),viewport={width:1600,height:900}
mkdirSync(out,{recursive:true})
const files={
  baseline:{release:'test/v21/previous/AEGIS.html',capture:'test/v21/previous/diagnostics.html'},
  candidate:{release:'dist/AEGIS.html',capture:'test/diagnostics.html'}
}
const variants=mode==='both'?Object.keys(files):[mode]
const executablePath=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x))
const args=['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']
const digest=file=>{
  const data=readFileSync(file)
  return {file,bytes:data.length,MB:data.length/1e6,sha256:createHash('sha256').update(data).digest('hex')}
}
const report={created:new Date().toISOString(),mode,repeats:+repeats,viewport,executablePath,args,files:{},runs:[],notes:[
  'Fresh headless browser per file and repeat. Local HTML, OS file caches retained. Order reversed on alternate repeats.',
  'Release: navigation to enabled menu, immediate start via DOM, first completed game render with 1px GPU readback, then steady requestAnimationFrame callbacks without readback. The game can change its resolution here.',
  'Capture: seeded randomness, real engine and WebGL, fixed 1/60 simulation ticks, fixed 1600x900. Wall time includes input, updates, draw and synchronous 1px GPU readback. Not display FPS.',
  'Main counts are geometry submitted by the primary game camera after culling, excluding shadows. Not pixel visibility. All counts include shadow, reflection and post passes.',
  'MiB snapshots: V8 heap used, backing stores separately. Isolated Chrome working set may count shared pages more than once. Private committed memory need not be resident. No VRAM measurement.',
  'Live: diagnostic game with normal animation loop at the hotel, boost and collapse. No readPixels. Each interval includes a callback and elapsed wall time. Adaptive resolution is logged. Route end can drift with wall timing.',
  'Median and p95 use nearest rank. Per-scene summaries pool measured frames across trials. fpsFromMedian is reciprocal median. wallFps uses measured count divided by whole elapsed time.'
]}
for(const id of variants){
  const pair=files[id]
  report.files[id]={release:digest(pair.release),capture:digest(pair.capture)}
}
if(report.files.baseline){
  assert.equal(report.files.baseline.capture.sha256,'4c5a35a10fbf6c6699143556842799eb4a2493aa0fcc6dda921dd34b744657d8')
  assert.equal(report.files.baseline.release.sha256,'70fd58845cfc79d99b6606f5b955628a0db37984255dcc9e1edf1d486f7b693d')
}
const round=x=>+x.toFixed(3)
const distribution=values=>{
  const s=values.slice().sort((x,y)=>x-y)
  assert(s.length>0&&s.every(Number.isFinite))
  const at=f=>round(s[Math.ceil(s.length*f)-1])
  return {median:at(.5),p95:at(.95),peak:at(1)}
}
const timing=(frames,elapsed)=>{
  const ms=distribution(frames)
  return {n:frames.length,elapsedMs:round(elapsed),ms,fpsFromMedian:round(1000/ms.median),wallFps:round(frames.length*1000/elapsed)}
}
const mib=x=>round(x/1048576)
async function getMemory(browser,pageCDP){
  const h=await pageCDP.send('Runtime.getHeapUsage')
  const result={heapMiB:mib(h.usedSize),backingMiB:h.backingStorageSize==null?null:mib(h.backingStorageSize)}
  if(process.platform!=='win32')return result
  const browserCDP=await browser.newBrowserCDPSession()
  try{
    const {processInfo}=await browserCDP.send('SystemInfo.getProcessInfo')
    const ids=[...new Set(processInfo.map(p=>p.id).filter(n=>Number.isSafeInteger(n)&&n>0))]
    assert(ids.length>0)
    const cmd='Get-Process -Id '+ids.join(',')+' -ErrorAction SilentlyContinue | Select-Object Id,PrivateMemorySize64,WorkingSet64 | ConvertTo-Json -Compress'
    const procs=[].concat(JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',cmd],{windowsHide:true,encoding:'utf8',timeout:12000})))
    result.processCount=procs.length
    result.requestedCount=ids.length
    result.workingSetMiB=mib(procs.reduce((s,p)=>s+p.WorkingSet64,0))
    result.privateCommitMiB=mib(procs.reduce((s,p)=>s+p.PrivateMemorySize64,0))
  }catch(e){result.processError=String(e.message).slice(0,200)}
  finally{await browserCDP.detach()}
  return result
}
async function runFile(id,key,fn){
  const browser=await chromium.launch({executablePath,args,headless:true})
  const file=files[id][key],url=pathToFileURL(resolve(file)).href,errors=[]
  try{
    const page=await newGamePage(browser,{viewport,deviceScaleFactor:1})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('pageerror',e=>errors.push(e.message))
    const pageCDP=await page.context().newCDPSession(page)
    const result=await fn({page,browser,pageCDP,url})
    assert.deepEqual(errors,[])
    assert.equal(digest(file).sha256,report.files[id][key].sha256,'HTML changed during benchmark')
    return {chrome:browser.version(),...result}
  }finally{await browser.close()}
}

// Use the release file's own animation loop. The app registers its callback at
// boot, so wait one complete callback cycle after click before the first read.
async function release({page,browser,pageCDP,url}){
  await page.addInitScript(()=>{
    window.benchResult=new Promise((resolve,reject)=>{
      const wait=()=>{
        const start=document.getElementById('start')
        if(!start||start.disabled||document.body.dataset.mode!=='home')return requestAnimationFrame(wait)
        const readyMs=performance.now()
        const canvas=document.getElementById('game'),gl=canvas.getContext('webgl2')
        const pixel=new Uint8Array(4)
        const clickMs=performance.now()
        start.click()
        if(document.body.dataset.mode!=='play')return reject(Error('Start failed'))
        const playMs=performance.now()
        requestAnimationFrame(()=>{
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
          const renderedMs=performance.now()
          const times=[],resolutions=[]
          let warm=30
          function measure(){
            if(warm--<=0){
              times.push(performance.now())
              const size=canvas.width+'x'+canvas.height
              if(size!==resolutions.at(-1)?.size)resolutions.push({n:times.length-1,size})
            }
            if(times.length<121)return requestAnimationFrame(measure)
            if(document.body.dataset.mode!=='play'||gl.isContextLost())return reject(Error('Game interrupted'))
            resolve({readyMs,clickMs,playMs,renderedMs,times,resolutions})
          }
          requestAnimationFrame(measure)
        })
      }
      requestAnimationFrame(wait)
    })
  })
  await page.goto(url,{timeout:90000})
  const data=await page.evaluate(()=>Promise.race([window.benchResult,new Promise((_,reject)=>setTimeout(()=>reject(Error('Release timeout')),120000))]))
  const {times,...rest}=data
  const ms=times.slice(1).map((t,n)=>t-times[n])
  const memory=await getMemory(browser,pageCDP)
  return {...rest,ms,memory,raf:timing(ms,times.at(-1)-times[0])}
}


// Warmups, impacts and camera movement all render via the game's own frame().
const specs=[
  {name:'titan',warm:30,n:72}, {name:'hangar',warm:65,n:72},
  {name:'street',warm:32,n:96}, {name:'flight',warm:14,n:88},
  {name:'collapse',warm:34,n:228}
]
function installCounters(){
  const p=window.pilot,r=p.view.renderer,gl=r.getContext()
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  if(document.getElementById('suitName').textContent.toLowerCase()!=='titan')throw Error('Expected Titan')
  const stats=r.info.render
  r.info.autoReset=false
  const counters=window.benchCounters={mainCalls:0,mainTriangles:0}
  let shadowCalls=0,shadowTriangles=0
  const shadow=r.shadowMap.render
  r.shadowMap.render=function(...args){
    const c=stats.calls,t=stats.triangles
    const result=shadow.apply(this,args)
    shadowCalls+=stats.calls-c
    shadowTriangles+=stats.triangles-t
    return result
  }
  const render=r.render
  r.render=function(scene,camera,...args){
    if(camera!==p.view.camera||(scene!==p.view.scene&&scene!==p.bay.scene))return render.call(this,scene,camera,...args)
    const c=stats.calls-shadowCalls,t=stats.triangles-shadowTriangles
    const result=render.call(this,scene,camera,...args)
    counters.mainCalls=stats.calls-shadowCalls-c
    counters.mainTriangles=stats.triangles-shadowTriangles-t
    return result
  }
  return {
    vendor:gl.getParameter(ext?.UNMASKED_VENDOR_WEBGL??gl.VENDOR),
    renderer:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
    version:gl.getParameter(gl.VERSION)
  }
}
function measureScene({name,warm,n,capture}){
  const p=pilot,v=p.view,r=v.renderer,gl=r.getContext(),counts=window.benchCounters
  const pixel=new Uint8Array(4)
  const read=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  const shot=()=>r.domElement.toDataURL('image/jpeg',.945).split(',')[1]
  const point=p.pos.clone(),aim=point.clone().set(-1,-.2,0)
  const setFlight=(x,y,z,yaw,pitch)=>{
    p.reset(false)
    p.pos.set(x,y,z);p.vel.setScalar(0);p.setFly(true);p.look(yaw,pitch)
  }
  const state=()=>({
    pos:p.pos.toArray(),camera:v.camera.position.toArray(),speed:p.vel.length(),
    quaternion:v.camera.quaternion.toArray(),area:p.blocks.stats.area,
    mode:p.state().mode,suit:p.state().suit
  })
  if(name==='hangar')document.getElementById('gallery').click()
  if(name==='street')p.play()
  if(name==='flight'){
    setFlight(-18,94,392,-.355,-.225)
    p.keys.add('KeyW');p.keys.add('ShiftLeft')
  }
  if(name==='collapse'){
    p.keys.clear()
    setFlight(0,26,303,-.53,-.13)
  }
  const frames=[],effects=[],photos={}
  for(let i=0;i<warm;i++)p.step(1/60)
  read()
  const start=state()
  if(name==='collapse'){
    const original=v.scene.userData.onCollapse
    v.scene.userData.onCollapse=(a,w,phase,...args)=>{
      effects.push({n:frames.length,phase})
      return original?.(a,w,phase,...args)
    }
  }
  if(name==='hangar'&&!p.bay.isOverview)throw Error('Gallery not open')
  if(capture&&name==='collapse')photos['before-impact']=shot()
  const t0=performance.now()
  for(let i=0;i<n;i++){
    counts.mainCalls=counts.mainTriangles=0
    r.info.reset()
    const before=performance.now()
    let hit=0
    if(name==='collapse'){
      if(i===0||i===41||i===80||i===105)hit=p.breakAt(point.set(32,12+i*.25,248),i===0?35:18,aim)
      p.trace(p.pos,aim,450,0,true)
    }
    p.step(1/60)
    read()
    const ms=performance.now()-before
    const {calls,triangles}=r.info.render
    frames.push({ms,hit,...counts,calls,triangles})
    if(capture&&name==='collapse'&&[42,78,132].includes(i+1))photos[name+'-'+(i+1)]=shot()
    if(capture&&name==='flight'&&i===43)photos['flight-44']=shot()
  }
  const elapsed=performance.now()-t0,end=state()
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL failure')
  if(gl.drawingBufferWidth!==1600||gl.drawingBufferHeight!==900)throw Error('Unexpected framebuffer size')
  if(capture)photos[name]=shot()
  return {frames,elapsed,start,end,photos,effects,resources:{...r.info.memory}}
}

// Same diagnostic HTML in real time, without #capture, GPU stalls or
// screenshots. Drive the game with the ordinary animation loop and measure
// the callback intervals. Engine counters above use separate fixed ticks.
async function liveRoute(){
  const p=pilot,v=p.view,canvas=v.renderer.domElement
  const next=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  async function record(duration,events=[]){
    const start=await next(),ms=[],resolutions=[]
    let prev=start
    do{
      const time=prev-start
      while(events.length&&events[0][0]<=time)events.shift()[1]()
      const stamp=await next()
      ms.push(stamp-prev)
      prev=stamp
      const size=canvas.width+'x'+canvas.height
      if(resolutions.at(-1)!==size)resolutions.push(size)
    }while(prev-start<duration)
    return {ms,resolutions,elapsedMs:prev-start,pos:p.pos.toArray(),speed:p.vel.length(),area:p.blocks.stats.area,collapses:p.blocks.stats.collapses}
  }
  const set=(x,y,z,yaw,pitch)=>{
    p.keys.clear();p.reset(false);p.pos.set(x,y,z);p.vel.setScalar(0);p.setFly(true);p.look(yaw,pitch)
  }
  p.play()
  await pause(450)
  set(1,5,306,-.71,-.05)
  await pause(400)
  const corner=await record(1500)
  set(-18,94,392,-.355,-.225)
  await pause(250)
  p.keys.add('KeyW');p.keys.add('ShiftLeft')
  const flight=await record(1700)
  set(0,26,303,-.53,-.13)
  await pause(520)
  const aim=p.pos.clone().set(-1,-.2,0),point=p.pos.clone()
  const strikes=[0,41,80,105].map(i=>[i*1000/60,()=>p.breakAt(point.set(32,12+i*.25,248),i===0?35:18,aim)])
  const collapse=await record(3800,strikes)
  if(!collapse.area||!collapse.collapses||flight.pos[2]>362||flight.speed<20)throw Error('Missing live route '+JSON.stringify([flight.pos,flight.speed,collapse.area,collapse.collapses]))
  return {corner,flight,collapse}
}

function summarizeScene(list){
  const frames=list.flatMap(s=>s.frames)
  const time=timing(frames.map(f=>f.ms),list.reduce((a,s)=>a+s.elapsed,0))
  const counts=Object.fromEntries(['mainCalls','mainTriangles','calls','triangles'].map(key=>[key,distribution(frames.map(f=>f[key]))]))
  return {...time,...counts}
}
async function diagnostics({page,browser,pageCDP,url},id,take){
  await page.addInitScript(()=>{
    let seed=19018
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  })
  await page.goto(url+'#capture',{timeout:90000})
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
  const gpu=await page.evaluate(installCounters),scenes={}
  console.log(id,gpu.renderer)
  for(const spec of specs){
    const {name}=spec
    const s=await page.evaluate(measureScene,{...spec,capture:false})
    assert(s.frames.every(f=>f.mainCalls>0&&f.mainTriangles>0&&f.calls>=f.mainCalls&&f.triangles>=f.mainTriangles),name+' missing render')
    assert.equal(s.end.suit,0)
    if(name==='collapse')assert(s.frames[0].hit>0&&s.end.area>0&&s.effects.length>0,'Missing collapse')
    if(name==='flight')assert(s.end.speed>20&&s.end.pos[2]<s.start.pos[2]-30,'Missing flyover')
    if(name==='street')assert(Math.abs(s.end.pos[2]-320)<.5,'Wrong spawn')
    s.summary=summarizeScene([s])
    s.memory=await getMemory(browser,pageCDP)
    scenes[name]=s
    console.log(id,name,JSON.stringify(s.summary),s.end.pos)
  }
  // Do not put JPEG encoding, base64 buffers or extra readbacks inside measured
  // trials. Replay the same route from a fresh page for QA images only.
  if(take===0){
    await page.reload({timeout:90000})
    await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
    await page.evaluate(installCounters)
    for(const spec of specs){
      const {photos,end}=await page.evaluate(measureScene,{...spec,capture:true})
      assert(end.pos.every((v,i)=>Math.abs(v-scenes[spec.name].end.pos[i])<1e-4),'Camera route changed in replay')
      for(const [k,base64] of Object.entries(photos))writeFileSync(join(out,id+'-'+k+'.jpg'),Buffer.from(base64,'base64'))
    }
  }
  await page.goto(url+'?live=1',{timeout:90000})
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
  const live=await page.evaluate(liveRoute)
  return {gpu,scenes,live}
}

function summarize(runs){
  const startup={}
  for(const key of ['readyMs','playMs','renderedMs'])startup[key]=distribution(runs.map(r=>r.release[key]))
  const raf=timing(runs.flatMap(r=>r.release.ms),runs.reduce((sum,r)=>sum+r.release.raf.elapsedMs,0))
  const mem=list=>Object.fromEntries(['heapMiB','backingMiB','workingSetMiB','privateCommitMiB'].flatMap(k=>list.every(x=>Number.isFinite(x[k]))?[[k,distribution(list.map(x=>x[k]))]]:[]))
  const releaseMemory=mem(runs.map(r=>r.release.memory)),scenes={}
  for(const {name} of specs){
    const list=runs.map(r=>r.capture.scenes[name])
    scenes[name]={...summarizeScene(list),memory:mem(list.map(s=>s.memory))}
  }
  const live={}
  for(const name of ['corner','flight','collapse']){
    const list=runs.map(r=>r.capture.live[name])
    live[name]={...timing(list.flatMap(s=>s.ms),list.reduce((a,s)=>a+s.elapsedMs,0)),resolutions:[...new Set(list.flatMap(s=>s.resolutions))]}
  }
  return {startup,raf,releaseMemory,scenes,live}
}
const target=join(out,mode+'-report.json')
for(let take=0;take<Number(repeats);take++){
  for(const id of take%2?[...variants].reverse():variants){
    const prod=await runFile(id,'release',release)
    console.log(id,'take',take+1,'play',round(prod.playMs),'rendered',round(prod.renderedMs),'rAF',prod.raf.wallFps,prod.memory)
    const capture=await runFile(id,'capture',opts=>diagnostics(opts,id,take))
    const prev=report.runs.at(-1)
    if(prev){
      assert.deepEqual(prev.capture.gpu,capture.gpu,'GPU changed')
      assert.equal(prev.release.chrome,prod.chrome,'Chrome changed')
    }
    report.runs.push({id,take:take+1,release:prod,capture})
    writeFileSync(target,JSON.stringify(report))
  }
}
report.summary=Object.fromEntries(variants.map(id=>[id,summarize(report.runs.filter(r=>r.id===id))]))
if(mode==='both'){
  const {baseline:a,candidate:b}=report.summary
  const delta=(x,y)=>round(100*(y/x-1))
  const compare=(x,y)=>({median:delta(x.ms.median,y.ms.median),p95:delta(x.ms.p95,y.ms.p95),peak:delta(x.ms.peak,y.ms.peak),wallFps:delta(x.wallFps,y.wallFps)})
  report.cameraDifferencesMeters={}
  report.deltaPercent={
    bytes:delta(report.files.baseline.release.bytes,report.files.candidate.release.bytes),
    playMs:delta(a.startup.playMs.median,b.startup.playMs.median),
    renderedMs:delta(a.startup.renderedMs.median,b.startup.renderedMs.median),
    raf:compare(a.raf,b.raf),scenes:{}
  }
  for(const {name} of specs){
    const x=a.scenes[name],y=b.scenes[name]
    const path=report.runs.map(r=>r.capture.scenes[name])
    const maxCameraDelta=Math.max(...path.flatMap(s=>['start','end'].map(point=>Math.hypot(...s[point].camera.map((v,i)=>v-path[0][point].camera[i])))))
    report.cameraDifferencesMeters[name]=round(maxCameraDelta)
    report.deltaPercent.scenes[name]={...compare(x,y),calls:delta(x.calls.median,y.calls.median),triangles:delta(x.triangles.median,y.triangles.median)}
  }
  console.log(report.deltaPercent)
}
report.finished=new Date().toISOString()
writeFileSync(target,JSON.stringify(report,null,2))
console.log(target)

