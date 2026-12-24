// Visual and input integration via the diagnostic game.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out='artifacts/v26'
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
 const file=resolve('test/diagnostics.html')
 console.log('Diagnostic SHA',createHash('sha256').update(readFileSync(file)).digest('hex'))
 await page.goto(pathToFileURL(file).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
 const snap=async name=>{await page.screenshot({path:join(out,name+'.jpg'),quality:93})}
 const step=async(t=.025)=>page.evaluate(t=>{pilot.step(t)},t)
 await step()
 await snap('hangar')
 await page.click('#pier')
 await step()
 await step()
 await snap('arrive')
 const status=async()=>page.evaluate(()=>{
   const p=pilot,c=p.view.camera
   return {mode:p.state().mode,pos:p.pos.toArray(),ride:p.pier.riding,name:document.querySelector('#ride').innerText,up:c.up.toArray(),camera:c.quaternion.toArray(),s:p.pier.stats()}
 })
 const skip=async sec=>page.evaluate(t=>{pilot.pier.update(t,pilot.pos,+pilot.view.dusk);pilot.step(.02)},sec)
 const press=async key=>{await page.keyboard.press(key);await step()}
 console.log(await status())
 for(const [key,n] of [['swings',1],['orbit',2],['wheel',3],['coaster',0]]){
   await press('g')
   for(let i=0;i<n;i++)await press('y')
   await press('Enter')
   let s=await status()
   assert.equal(s.ride,key)
   const start=s.pos
   await snap('entry-'+key)
   if(key==='swings'||key==='orbit'){
     const phase=await page.evaluate(key=>pilot.pier.round[key].phaseTime,key)
     const period=key==='swings'?37:40
     await skip((period+18-phase)%period)
   }else await skip(key==='wheel'?49:34)
   s=await status()
   assert(Math.hypot(...s.pos.map((v,i)=>v-start[i]))>2)
   assert(s.s.riding>15)
   assert(s.s.line>8)
   await snap('pov-'+key)
   await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:248,movementY:-23})))
   await step()
   assert.notDeepEqual((await status()).camera,s.camera)
   console.log(key,s.s)
   await press('Enter')
   assert.equal((await status()).ride,'')
   await snap('off-'+key)
 }
 const place=async(x,y,z,a,b,night=false)=>{
   await page.evaluate(([x,y,z,a,b,night])=>{
     const p=pilot;p.pos.set(x,y,z);p.vel.setScalar(0);p.look(a,b);p.setFly(true);p.view.sunset(night);p.view.shadow()
     p.step(.12);p.step(.12)
   },[x,y,z,a,b,night])
 }
 for(const [name,...args] of [
   ['view',-110,47,-1026,-.1,-.28,true],['sky',-152,1.9,-1059,0,.309,true],
   ['orbit',-63,2.1,-1058,0,.221],['riders',-77,3.8,-1070,-.52,.012],
   ['ticket',-72,.35,-1064.7,-.43,.134],['queue',-165,4,-1061,-.58,.034],
   ['wheel',-151,1.25,-1148,0,.16],['pod',-156,5.3,-1167,-.42,.09],
   ['platform',-315,1.3,-1052,.09,.157,true],['train',-316,4.87,-1075.6,-.29,.025],
   ['chain',-165,15,-1067,-.41,.054],['park',-202,32,-1049,-.51,-.08,true]
 ]){await place(...args);await snap(name)}
 for(const [key,x,z] of [['orbit',-64,-1066],['swings',-151,-1067]]){
   await place(x,1.65,z,0,.12)
   await press('Enter')
   assert.equal((await status()).ride,key)
   await press('p');assert.equal((await status()).mode,'pause')
   await press('p');assert.equal((await status()).ride,'')
   await press('Enter');assert.equal((await status()).ride,key)
   await page.evaluate(()=>{for(let i=0;i<380&&pilot.pier.riding;i++)pilot.step(.197)})
   assert.equal((await status()).ride,'')
   assert.deepEqual((await status()).up,[0,1,0])
   const available=await page.evaluate(([key,x])=>{
     const p=pilot,at=p.pos.clone().set(x,7,-1095)
     p.breakAt(at,15,p.pos.clone().set(0,-1,0));p.step(.1)
     return p.pier.offer(p.pos)
   },[key,x])
   assert.notEqual(available,key)
   await press('p');await page.click('#restart');await step()
   await place(x,1.65,z,0,.12)
   assert.equal(await page.evaluate(()=>pilot.pier.offer(pilot.pos)),key)
 }
 assert.deepEqual(errors,[])
 console.log('FOUR RIDES OK')
}finally{console.log('Page errors',errors);await browser.close()}
