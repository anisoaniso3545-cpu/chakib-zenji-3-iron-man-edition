import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const base=process.argv.includes('--base')
const out=join(dir,base?'baseLoad':'load')
mkdirSync(out,{recursive:true})
const file=base?join(dir,'base/diagnostics.html'):resolve('test/diagnostics.html')
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[],checks={}
try{
 const page=await newGamePage(browser,{viewport:{width:1920,height:1080}})
 page.on('pageerror',e=>{errors.push(String(e));console.log('error',String(e).slice(0,200))})
 page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))errors.push(e.text().slice(-180))})
 await page.goto(pathToFileURL(file).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
 const run=fn=>page.evaluate(fn)
 const snapshot=async name=>{
   await page.screenshot({path:join(out,name+'.jpg'),quality:95})
   assert.deepEqual(errors,[])
 }
 const check=async (name,fn)=>{
   const result=await run(fn);console.log(name,JSON.stringify(result).slice(0,280))
   checks[name]=result
   assert.equal(result.ok,true,name)
 }
 await run(()=>{
   const p=pilot,i=p.invasion,c=p.carrier
   Object.assign(window,{p,i,c,d:p.deckFight,down:p.pos.clone().set(0,-1,0),
    tick:(count=1,t=1/30)=>{for(let k=0;k<count;k++)p.step(t)},
    vec:(...a)=>p.pos.clone().set(...a),
    point:t=>t.pos.clone().add(vec(0,t.height*.72,0)),
    jump:(x,y,z,yaw,pitch)=>{p.setFly(true);p.pos.set(x,y,z);p.vel.setScalar(0);p.look(yaw,pitch);tick(3)},
    fan:k=>p.breakAt(vec(...c.stats().fans[k].point),36,down),
    invState:()=>({hp:p.state().combat.hp,phase:i.stats().phase,giants:i.stats().giants,units:i.stats().units,links:i.stats().links,drops:i.stats().drops,contacts:i.stats().contacts,age:i.stats().age})})
   tick(8)
 })

 // Same renderer and city for all cycles. Holding position far from fire
 // allows long wave generation without overriding the player's health.
 const memory=await page.context().newCDPSession(page)
 for(let cycle=0;cycle<4;cycle++){
   const sample=await page.evaluate(async cycle=>{
     p.menu();document.querySelector('#invasion').click()
     p.view.weather.set('clear',true)
     p.pos.set(-38,475,240);p.vel.setScalar(0);p.look(.05,-.91)
     const times=[],raf=()=>new Promise(requestAnimationFrame)
     let t=await raf(),maxUnits=0,maxCalls=0,maxTriangles=0
     for(let k=0;k<415;k++){
       p.step(.1)
       const end=await raf()
       if(k>=85)times.push(end-t)
       t=end
       if(k%5===0){
         const state=p.state()
         maxUnits=Math.max(maxUnits,i.units.length)
         maxCalls=Math.max(maxCalls,state.render.calls)
         maxTriangles=Math.max(maxTriangles,state.render.triangles)
       }
     }
     const cnt=times.length,mean=times.reduce((a,b)=>a+b)/cnt
     times.sort((a,b)=>a-b)
     const invasion=i.stats(),mem=p.state().mem
     const roots=p.view.scene.children.length,nodes=document.querySelectorAll('#iv33').length
     p.menu();tick(2)
     return {cycle,avg:+(1000/mean).toFixed(1),p95:times[Math.floor(cnt*.95)],max:times.at(-1),maxUnits,maxCalls,maxTriangles,mem,roots,nodes,phase:invasion.phase,giants:invasion.giants,spawns:invasion.spawned,drops:invasion.drops,waves:invasion.wave,contacts:invasion.contacts,reset:!i.active&&!i.units.length&&document.querySelector('#iv33').hidden}
   },cycle)
   await memory.send('HeapProfiler.collectGarbage')
   const usage=await memory.send('Runtime.getHeapUsage')
   sample.afterReset={heapMiB:+(usage.usedSize/1048576).toFixed(1),buffersMiB:+(usage.backingStorageSize/1048576).toFixed(1)}
   checks[cycle]=sample
   console.log('cycle',JSON.stringify(sample))
   assert(sample.reset&&sample.giants===2&&sample.nodes===1)
   if(!base)assert(sample.maxUnits<=30&&sample.waves>=11&&sample.spawns>30)
 }
 assert.deepEqual(errors,[])
 assert(checks[3].mem.textures<=checks[1].mem.textures+4)
 assert(checks[3].mem.geometries<=checks[1].mem.geometries+35)
 console.log('PASS load34')
}finally{
 writeFileSync(join(out,'report.json'),JSON.stringify({sha:createHash('sha256').update(readFileSync(file)).digest('hex'),checks,errors},null,2))
 await browser.close()
}
