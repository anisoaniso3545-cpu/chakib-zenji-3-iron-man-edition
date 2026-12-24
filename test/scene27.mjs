// Visual and input integration via the diagnostic game.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out='artifacts/v27'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
 args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
try{
 const page=await newGamePage(browser,{viewport:{width:1600,height:900}})
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(m.text()))errors.push(m.text().slice(0,320))})
 page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
 await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
 const base=process.argv.includes('--before'),file=resolve(base?'test/v27/previous/diagnostics.html':'test/diagnostics.html')
 console.log('Diagnostic SHA',createHash('sha256').update(readFileSync(file)).digest('hex'))
 await page.goto(pathToFileURL(file).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
 const snap=async name=>{await page.screenshot({path:join(out,name+'.jpg'),quality:96})}
 const step=async(t=.025)=>page.evaluate(t=>{pilot.step(t)},t)
 await step()
 const tag=base?'before':'after'
 await page.evaluate(()=>{
   const p=pilot;p.play(false,true);p.view.weather.set('clear',true)
   const h=p.city.lots.find(l=>l.x===32&&l.z===248)
   const o=p.pos.clone().set(h.x-.7,17.4,h.z+h.d/2+6),d=p.vel.clone().set(0,0,-1)
   const first=p.blocks.ray(o,d,18)
   if(first.id!==h.id)throw Error('wrong facade')
   p.blocks.damage(first.point,4.7,d)
   p.pos.copy(first.point).addScaledVector(d,1.4)
   p.pos.y=16.025;p.vel.setScalar(0);p.look(-.18,-.045);p.setFly(false)
   for(let j=0;j<20;j++)p.step(.035)
 })
 for(const [name,yaw,pitch] of [['room',-.18,-.045],['side',.67,-.14],['floor',-.46,-.52]]){
   console.log(name,await page.evaluate(([a,b])=>{
     const p=pilot;p.look(a,b)
     for(let j=0;j<9;j++)p.step(.03)
     return [p.pos.toArray(),p.view.camera.position.toArray()]
   },[yaw,pitch]))
   await snap(tag+'-'+name)
 }
 const traffic=await page.evaluate(()=>{
   const p=pilot
   p.city.reset()
   const c=p.city.trafficStats.find(c=>c.moving&&c.z===302&&c.x===-4)
   if(!c)throw Error('crossing')
   p.pos.set(c.x+12,.021,c.z);p.vel.setScalar(0);p.look(Math.PI/2,-.12);p.setFly(false)
   const stops=[]
   for(let j=0;j<90;j++){
     p.step(1/30)
     if(j%10===9){
       const car=p.city.trafficStats.find(t=>t.id===c.id)
       stops.push([car.x,car.speed,p.pos.x])
     }
   }
   return stops
 })
 console.log('Car',traffic)
 await snap(tag+'-traffic')
 if(!base)assert.equal(traffic.at(-1)[1],0)
 const ride=await page.evaluate(()=>{
   const p=pilot,c=p.pier.coaster
   p.pier.reset()
   const start=c.pose().position
   p.pos.copy(start);p.pos.x-=317;p.pos.z-=1137;p.pos.y-=.9
   p.look(-1.3,-.25);p.vel.setScalar(0);p.setFly(true)
   const from=p.pos.toArray()
   for(let j=0;j<9;j++)p.step(.02)
   return {from,to:p.pos.toArray(),distance:p.pos.distanceTo(start.set(...from))}
 })
 console.log('Train',ride)
 await snap(tag+'-train')
 if(!base)assert(ride.distance>.7)
 const moving=await page.evaluate(()=>{
   const p=pilot,c=p.pier.coaster
   p.pier.reset();p.pier.update(3.2,p.pos,0)
   p.pos.copy(c.pose().position);p.pos.x-=317;p.pos.z-=1137;p.pos.y-=.59
   p.pier.reset();p.pier.update(2.4,p.pos,0)
   p.look(-1.3,-.17);p.vel.setScalar(0);p.setFly(true)
   const start=p.pos.clone()
   let peak=0
   for(let j=0;j<33;j++){
     const last=p.pos.clone()
     p.step(1/30)
     peak=Math.max(peak,last.distanceTo(p.pos))
   }
   return {distance:p.pos.distanceTo(start),peak}
 })
 console.log('Oncoming',moving)
 await snap(tag+'-moving')
 if(!base)assert(moving.distance>1&&moving.peak<1.2)
 assert.deepEqual(errors,[])
 console.log('SCENES OK')
}finally{console.log('Page errors',errors);await browser.close()}
