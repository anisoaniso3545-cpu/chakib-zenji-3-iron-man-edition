// Usage: node test/perf14.mjs [diagnostics.html] [label] [repeats]
// Headless Chrome. Timed sections end with a single-pixel readback so the
// driver cannot hide queued work. ArrayBuffer bytes are backing stores, not
// process RSS. Target memory excludes driver padding and transient resolves.
import {chromium} from 'playwright-core'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const out=resolve('test/v14/perf')
mkdirSync(out,{recursive:true})
const [src='test/diagnostics.html',label='target',rounds='1']=process.argv.slice(2)
const html=readFileSync(src,'utf8').replace(/^(  (?:async )?function (?:makeView|createCity|createHero|createBuildings|hangar|makeRain|createCrowd|statues|harbor|terrain|effects|pilotActions)\(.*?\) \{)$/gm,(m)=>m+' performance.mark("'+m.split('function ')[1].split('(')[0]+'");').replace('    view.showcase(bay.scene);','    performance.mark("showcase");view.showcase(bay.scene);performance.mark("ready");')
const path=resolve(out,label+'-meter.html')
writeFileSync(path,html)
const samples=[]
for(let round=0;round<Number(rounds);round++){
 const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader','--no-first-run','--disable-background-timer-throttling']})
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 const cdp=await page.context().newCDPSession(page),errors=[]
 const mem=async()=>{await cdp.send('HeapProfiler.collectGarbage');const m=await cdp.send('Runtime.getHeapUsage');return {v8MiB:+(m.usedSize/1048576).toFixed(1),arrayMiB:+(m.backingStorageSize/1048576).toFixed(1)}}
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('pageerror',e=>errors.push(e.message))
 try{
   await page.goto(pathToFileURL(path).href+'#capture')
   await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:40000})
   const startup=await page.evaluate(()=>{
     const gl=pilot.view.renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info')
     const hardware=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'unknown'
     const pixel=new Uint8Array(4)
     window.finishFrame=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
     finishFrame()
     const full=Math.round(performance.now())
     const marks=Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,+e.startTime.toFixed(1)]))
     const inventory=(scene)=>{
       const used=new Set(),size={}
       function note(name,a){
         if(!a||used.has(a.buffer))return
         used.add(a.buffer)
         size[name]=(size[name]||0)+a.byteLength
       }
       scene.traverse(m=>{
         if(!m.geometry)return
         const key=m.geometry.getAttribute('skinUVW')?'facades':m.geometry.getAttribute('plateIndex')?'armor':m.isInstancedMesh?'instances':'other'
         for(const a of Object.values(m.geometry.attributes))note(key,a.array)
         note(key,m.geometry.index?.array)
         note(key,m.instanceMatrix?.array)
         note(key,m.instanceColor?.array)
       })
       return Object.fromEntries(Object.entries(size).map(([k,a])=>[k,+(a/1048576).toFixed(2)]))
     }
     const env=pilot.view.scene.environment.image
     return {hardware,full,marks,city:inventory(pilot.view.scene),bay:inventory(pilot.bay.scene),iblMiB:env.width*env.height*(env.data?.BYTES_PER_ELEMENT??2)*4/1048576}
   })
   const home=await mem()
   if(process.argv.includes('--warm'))startup.warmMs=await page.evaluate(async()=>{
     const start=performance.now()
     await pilot.view.warm?.(pilot.hero.root,()=>true)
     return Math.round(performance.now()-start)
   })
   const timings={}
   for(const stage of ['hangar','street','sky','river','collapse']){
     const m=await page.evaluate(({stage,capture})=>{
       const p=pilot,v=p.view,r=v.renderer
       if(stage==='street')p.play()
       if(stage==='sky'||stage==='river'){
         p.pos.set(0,stage==='sky'?101:12,stage==='sky'?320:35);p.setFly(true);p.look(-.24,-.05)
       }
       if(stage==='collapse'){
         p.reset();p.breakAt(p.pos.clone().set(32,12,248),35,p.vel.clone().set(0,0,-1))
       }
       const frame=()=>p.step(1/60)
       const t=performance.now()
       frame();finishFrame()
       const cold=performance.now()-t
       for(let i=0;i<8;i++)frame()
       finishFrame()
       const start=performance.now(),d=[]
       for(let j=0;j<12;j++){
         const a=performance.now()
         for(let i=0;i<6;i++)frame()
         finishFrame();d.push((performance.now()-a)/6)
       }
       const elapsed=performance.now()-start
       d.sort((a,b)=>a-b)
       r.info.autoReset=false;r.info.reset();frame()
       const {calls,triangles}=r.info.render
       r.info.autoReset=true
       const image=capture?document.getElementById('game').toDataURL('image/jpeg',.98).split(',')[1]:''
       return {image,firstMs:Math.round(cold),fps:Math.round(72000/elapsed),medianMs:+d[6].toFixed(2),slowBatchMs:+d[11].toFixed(2),calls,triangles}
     },{stage,capture:!round})
     const {image,...stats}=m
     if(image)writeFileSync(resolve(out,label+'-'+stage+'.jpg'),Buffer.from(image,'base64'))
     timings[stage]=stats
   }
   const data={label,round,startup,home,after:await mem(),timings}
   samples.push(data)
   console.log(JSON.stringify(data))
   assert.deepEqual(errors,[])
   writeFileSync(resolve(out,label+'.json'),JSON.stringify(samples,null,2))
 }finally{await browser.close()}
}
