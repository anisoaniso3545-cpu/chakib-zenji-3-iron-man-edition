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
 await page.goto(pathToFileURL(file).href)
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:85000})
 const report={tag,sha:createHash('sha256').update(readFileSync(file)).digest('hex'),errors,scenes:{}}
 const warm=await page.evaluate(async()=>{
    const p=pilot,v=p.view
    const boot=performance.now()
    const st=p.state()
    await v.warm()
    const gl=v.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    return {boot,prepared:performance.now(),programs:v.renderer.info.programs.length,name:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),video:p.options.get().video,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight}
 })
 report.warm=warm;console.log(warm)
 for(const name of (process.env.AEGIS_PROBES||'invasion,restart,flight,crash').split(',')){
  const data=await page.evaluate(async name=>{
   const p=pilot,v=p.view,r=v.renderer,gl=r.getContext()
   const raf=()=>new Promise(requestAnimationFrame)
   const records=[],programs=new Set(r.info.programs)
   let rendered=0
   const orig=v.render
   v.render=(...args)=>{rendered++;return orig(...args)}
   const start=performance.now()
   let t=await raf()
   if(name==='restart')p.reset(true,false,true)
   else {p.menu();p.play(false,true,false,false,name==='invasion')}
   v.weather.set('clear',true)
   const button=(on,k)=>document.querySelector('#game').dispatchEvent(new MouseEvent(on?'mousedown':'mouseup',{button:k,bubbles:true}))
   const key=(on,code)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
   const fan=k=>p.breakAt(p.pos.clone().fromArray(p.carrier.stats().fans[k].point),36,p.pos.clone().set(0,-1,0))
   let age=0
   let stages=0
   for(let j=0;j<1750&&age<6.4;j++){
     if(j===2&&name==='crash'){
       p.pos.set(-174,188,-65);p.vel.setScalar(0);p.look(.78,-.31);p.setFly(true);fan(0);fan(1)
     }
     if(j===12&&name==='flight'){key(true,'KeyW');key(true,'ShiftLeft')}
     if(p.invasion.active&&j>5){
       p.look(.22+age*1.14,-.24+.19*Math.sin(age))
       if(age>1&&stages===0){button(true,2);stages++}
       if(age>2.2&&stages===1){button(false,2);button(true,0);stages++}
       if(age>3.6&&stages===2){button(false,0);stages++}
     }
     const next=await raf(),ms=next-t;t=next
     const extra=[]
     if(programs.size!==r.info.programs.length)for(const m of r.info.programs)if(!programs.has(m)){const objects=new Set()
       v.scene.traverseVisible(o=>{if(o.material&&r.properties.get(o.material).currentProgram===m)objects.add(o.name||o.parent?.name||o.geometry.type)})
       extra.push([m.name||m.type,[...objects].slice(0,4)]);programs.add(m)}
     records.push([+ms.toFixed(2),r.domElement.width,Math.round(performance.memory.usedJSHeapSize/1048576),extra])
     if(j>2)age+=ms/1000
   }
   button(false,0);button(false,2);key(false,'KeyW');key(false,'ShiftLeft')
   const series=records.map(a=>a[0]).slice(3),sorted=series.slice().sort((a,b)=>a-b),q=x=>sorted[Math.ceil(x*sorted.length)-1]
   v.render=orig
   return {rendered,frames:records.length,wall:Math.round(performance.now()-start),hp:p.state().combat.hp,first:records.slice(0,3),avg:+(series.length/age).toFixed(1),p95:q(.95),p99:q(.99),peak:q(1),long:series.filter(x=>x>33.34).length,minWidth:Math.min(...records.map(a=>a[1])),heap:Math.max(...records.map(a=>a[2])),damage:p.state().hitCount,records}
  },name)
  assert(data.rendered>=data.frames-2,'paused')
  report.scenes[name]=data
  console.log(name,JSON.stringify({...data,records:undefined}))
  writeFileSync(join(dir,tag+'.json'),JSON.stringify(report))
  assert.deepEqual(errors,[])
 }
 await page.close()
}
}finally{await browser.close()}
