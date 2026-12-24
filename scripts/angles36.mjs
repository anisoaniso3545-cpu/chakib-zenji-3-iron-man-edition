import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const out=join(dir,'views')
mkdirSync(out,{recursive:true})
const file=resolve('test/diagnostics.html')
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[],checks={}
try{
 const page=await newGamePage(browser,{viewport:{width:1600,height:900}})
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

 await page.click('#invasion')
 await run(()=>{p.view.weather.set('clear',true);tick(12)})
 for(const [k,xyz] of [[-35,153,262,.22,.52],[-35,162,362,.18,.38],[-35,180,422,.17,.27],[-35,198,386,.18,.27]].entries()){
   await page.evaluate(a=>jump(...a),xyz)
   await snapshot('entry'+k)
 }
}finally{await browser.close()}
