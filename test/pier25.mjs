// Visual and input integration via the diagnostic game.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out='artifacts/v25'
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
 await page.keyboard.down('w')
 const entry=await page.evaluate(()=>{
    let low=99,high=0
    for(let i=0;i<145;i++){
      pilot.step(1/60)
      low=Math.min(low,pilot.pos.y);high=Math.max(high,pilot.pos.y)
    }
    return {low,high,x:pilot.pos.x,z:pilot.pos.z}
 })
 await page.keyboard.up('w')
 console.log('Through arch',entry)
 assert.ok(entry.low>2.6&&entry.high<8.48&&entry.z< -1048)
 await page.keyboard.press('g');await step()
 const state=()=>page.evaluate(()=>({mode:pilot.state().mode,riding:pilot.pier.riding,hero:pilot.hero.root.visible,pos:pilot.pos.toArray(),up:pilot.view.camera.up.toArray(),tip:document.querySelector('#ride').innerText,renderer:pilot.state().render}))
 console.log(await state())
 assert.equal((await state()).mode,'play')
 await page.keyboard.press('Enter');await step()
 assert.equal((await state()).riding,'coaster')
 await snap('station')
 for(const [t,name] of [[31,'summit'],[37,'drop'],[43,'inversion']]){
   await page.evaluate(t=>{const c=pilot.pier.coaster;c.reset();c.update(t-.025,1,true)},t)
   await step();await snap(name)
 }
 assert.ok((await state()).up[1]<-.88)
 await page.keyboard.press('Enter');await step()
 assert.equal((await state()).riding,'')
 assert.equal((await state()).hero,true)
 assert.equal((await state()).up[1],1)
 await snap('return')
 const place=async(x,y,z,a,b,night=false)=>{
   await page.evaluate(([x,y,z,a,b,night])=>{
     const p=pilot;p.pos.set(x,y,z);p.vel.setScalar(0);p.look(a,b);p.setFly(true);p.view.sunset(night);p.view.shadow()
     p.step(.12);p.step(.12)
   },[x,y,z,a,b,night])
 }
 for(const [name,...args] of [
   ['gate',-208,1.15,-1007,0,.204],['overhead',-228,128,-966,-.10,-.546,true],
   ['fair',-117,48,-1034,.21,-.163],['avenue',-208,1.1,-1076,-.19,.25,true],
   ['chairs',-107,11,-1061,.46,.188,true],['carousel',-88,4,-1064,-.54,.18],
   ['queue',-318,.2,-1054,0,.175],['coast',-484,168,-1276,-2.14,-.38],
   ['wheel',-151,1.4,-1151,0,.36,true]
 ]){await place(...args);await snap(name)}
 await page.keyboard.press('Enter');await step()
 assert.equal((await state()).riding,'wheel')
 await page.evaluate(()=>pilot.pier.wheel.update(55,1,true))
 await step();await snap('cabin')
 await page.keyboard.press('p');await step()
 assert.equal((await state()).mode,'pause')
 assert.equal((await state()).riding,'')
 await page.keyboard.press('p');await step()
 await page.keyboard.press('i');await step()
 assert.equal(await page.evaluate(()=>pilot.state().launchAssist),true)
 await page.keyboard.press('g');await step()
 assert.equal((await state()).pos[0],-208)
 const damage=await page.evaluate(()=>{
   const p=pilot,d=p.pos.clone().set(0,0,-1)
   const hit=p.trace(p.pos.clone().set(-208,13.3,-1029),d,50)
   const gap=p.trace(p.pos.clone().set(-208,4,-1034),d,19)
   const q=p.pos.clone().set(-151,58,-1178)
   p.breakAt(q,18,d);p.step(.1)
   return {hit:hit?.pier,gap:gap?.pier,state:p.pier.wheel.state,offer:p.pier.offer(q.set(-151,3,-1151))}
 })
 console.log(damage);assert.equal(damage.hit,'gate');assert.ok(!damage.gap);assert.equal(damage.state,'falling');assert.equal(damage.offer,'')
 await page.keyboard.press('p');await page.click('#restart');await step()
 assert.equal(await page.evaluate(()=>pilot.pier.wheel.state),'intact')
 assert.deepEqual(errors,[])
 console.log('Northstar Pier OK, both rides, return, pause, tower, damage and restore')
}finally{console.log('Page errors',errors);await browser.close()}
