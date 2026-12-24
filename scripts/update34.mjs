import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const out=join(dir,'check')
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
 await snapshot('menu')
 await page.click('#invasion')
 await check('start',()=>{p.view.weather.set('clear',true);tick(16);return {...invState(),ok:i.active&&i.stats().links===6&&i.stats().giants===1}})
 await snapshot('breach')
 await check('shield',()=>{const t=i.towers[6];p.breakAt(point(t),12,down);return {ok:t.hp===t.maxHp}})
 await run(()=>{tick(10,.15)})
 await snapshot('first')
 await check('fleet',()=>{tick(62,.15);return {...invState(),ok:i.stats().giants===2&&i.stats().drops>0}})
 await snapshot('fleet')
 await check('contact',()=>{tick(30,.1);return {...invState(),ok:i.stats().contacts>0}})
 await run(()=>{jump(-50,346,175,.07,-.94)})
 await snapshot('overhead')
 await check('real beam',()=>{
   const t=i.towers[1],a=point(t)
   jump(a.x,a.y-1.3,a.z+31,0,0)
   document.querySelector('#game').dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true}))
   tick(9)
   dispatchEvent(new MouseEvent('mouseup',{button:2}))
   return {ok:t.hp<t.maxHp,hp:t.hp,max:t.maxHp}
 })
 await snapshot('beam')
 await check('relays',()=>{
   for(const t of i.towers.slice(0,6))for(let k=0;k<54&&t.hp>0;k++)p.breakAt(point(t),5.15,down)
   jump(-62,85,121,0,-.12)
   return {...invState(),ok:i.stats().phase==='core'}
 })
 await snapshot('core')
 await check('second shield',()=>{
   const t=i.towers[6]
   for(let k=0;k<100;k++)p.breakAt(point(t),5.15,down)
   jump(-62,104,320,0,.79);tick(10,.1)
   return {...invState(),ok:t.hp===660&&i.stats().links===3&&i.stats().inbound===3}
 })
 await snapshot('inbound')
 await run(()=>tick(56,.1))
 await check('new sites',()=>{
   const list=i.towers.slice(7)
   return {ok:i.stats().inbound===0&&list.length===3&&list.every(t=>t.hp>0)&&document.querySelector('.iv33-title b').textContent==='0 / 3'}
 })
 await snapshot('second')
 await run(()=>{
   for(const t of i.towers.slice(7))for(let k=0;k<54&&t.hp>0;k++)p.breakAt(point(t),5.15,down)
 })
 await check('closing',()=>{
   const t=i.towers[6]
   for(let k=0;k<100&&t.hp>0;k++)p.breakAt(point(t),5.15,down)
   jump(-62,102,190,0,.33);tick(8,.12);return {...invState(),ok:i.closing}
 })
 await snapshot('closing')
 await check('won',()=>{tick(36,.12);return {...invState(),ok:i.won&&!i.units.length}})
 await snapshot('won')
 await page.keyboard.press('r')
 await check('restart',()=>{tick(2);return {...invState(),ok:i.stats().links===6&&i.stats().giants===1}})
 await check('knockout',()=>{p.actions.hurt(125,down);tick();return {ok:p.actions.dead}})
 await page.click('#retry')
 await check('retry',()=>{tick(2);return {...invState(),ok:i.active&&!p.actions.dead&&i.stats().links===6}})
 await page.keyboard.press('p')
 await page.click('#hangar')
 await page.click('#start')
 await check('free flight',()=>{tick(3);return {ok:!i.active&&p.state().launchAssist}})
 await page.keyboard.down('w');await page.keyboard.down('Shift')
 await check('launch',()=>{tick(25);return {ok:p.state().flying&&p.vel.length()>5}})
 await page.keyboard.up('Shift');await page.keyboard.up('w')
 await run(()=>jump(-188,516,-60,.79,-.49))
 await snapshot('skyport')
 await page.keyboard.press('p')
 await snapshot('pause')
 await page.click('#meridian')
 await check('landing',()=>{tick(52);return {ok:d.active&&d.stats().enemies.length===5&&p.state().landed,foot:c.local(p.pos).toArray(),deck:d.stats()}})
 await snapshot('raid')
 await check('raid clear',()=>{
   for(let j=0;j<20&&d.active;j++)for(const a of d.stats().enemies)p.breakAt(vec(...a.aim),4,down)
   tick(2)
   return {ok:d.stats().cleared&&!d.active}
 })
 await page.keyboard.press('i');await run(()=>tick(2))
 await page.keyboard.press('7')
 await check('return',()=>{tick(6);return {ok:d.stats().cleared&&!d.active&&p.state().landed}})
 await page.keyboard.down('w')
 await check('deck walk',()=>{const x=p.pos.clone();tick(16);return {ok:p.state().landed&&p.pos.distanceTo(x)>1}})
 await page.keyboard.up('w')
 await page.keyboard.down('Space')
 await check('deck lift',()=>{tick(15);return {ok:p.state().flying&&c.local(p.pos).y>1}})
 await page.keyboard.up('Space')
 await page.keyboard.down('c')
 await check('deck touchdown',()=>{tick(42);return {ok:p.state().landed&&Math.abs(c.local(p.pos).y)<.08}})
 await page.keyboard.up('c')
 await check('roll',()=>{fan(0);tick(36);return {ok:c.stats().activeFans===3&&p.state().landed&&Math.abs(c.stats().roll)>.01,local:c.local(p.pos).toArray()}})
 await snapshot('roll')
 await check('diagonal',()=>{fan(3);tick(44);return {ok:c.stats().activeFans===2&&!c.falling&&p.state().landed,local:c.local(p.pos).toArray()}})
 await check('adjacent',()=>{c.reset();fan(0);fan(1);return {ok:c.falling}})
 await check('crash',()=>{jump(-174,188,-65,.78,-.31);tick(102,.16);const {crushed,wreckParts,resting,pendingHits,groundHits}=c.stats();return {ok:c.wrecked&&crushed>=8&&wreckParts>=6&&resting>=5&&groundHits>0&&!pendingHits,crushed,wreckParts,resting,groundHits,pendingHits,damage:p.state().hitCount}})
 await snapshot('crash')
 await page.keyboard.press('p');await page.click('#restart')
 await check('restore',()=>{tick(2);return {ok:c.stats().activeFans===4&&!d.stats().visited&&!i.active&&!p.state().hitCount}})
 for(const id of ['course','patrol','pier','invasion']){
   await run(()=>p.menu());await page.click('#'+id);await run(()=>tick(3))
   await page.keyboard.press('7')
   await check('deck in '+id,()=>{tick(10);return {ok:d.active&&p.state().landed}})
 }
 assert.deepEqual(errors,[])
 console.log('PASS update34',Object.keys(checks).length)
}finally{
 writeFileSync(join(out,'report.json'),JSON.stringify({sha:createHash('sha256').update(readFileSync(file)).digest('hex'),checks,errors},null,2))
 await browser.close()
}
