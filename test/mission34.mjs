import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const out=join(dir,'mission')
mkdirSync(out,{recursive:true})
const file=resolve('test/diagnostics.html')
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[],checks={}
try{
 const page=await newGamePage(browser,{viewport:{width:1920,height:1080}})
 page.on('pageerror',e=>{errors.push(String(e));console.log('error',String(e).slice(0,200))})
 page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))errors.push(e.text().slice(0,2000))})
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
 await run(()=>{
   p.view.weather.set('clear',true)
   window.aimAt=(from,to)=>{
     const v=to.clone().sub(from)
     jump(...from.toArray(),Math.atan2(-v.x,-v.z),Math.atan2(v.y,Math.hypot(v.x,v.z)))
   }
   window.cap=()=>i.units.find(u=>u.kind==='capital')
   tick(12,.1)
 })
 await snapshot('entry')
 await run(()=>{tick(15,.1);const h=cap().pos.clone();aimAt(h.clone().add(vec(-48,12,49)),h)})
 await snapshot('hull')
 await run(()=>{tick(25,.1);const h=cap().pos.clone();aimAt(h.clone().add(vec(24,-7,44)),h)})
 await snapshot('drop')
 await run(()=>{tick(24,.1);const h=cap().pos.clone();aimAt(h.clone().add(vec(57,59,39)),h)})
 await snapshot('cruise')
 await run(()=>{tick(39,.1);const h=cap().pos.clone();aimAt(h.clone().add(vec(15,35,73)),h)})
 await snapshot('impact')
 await run(()=>{tick(2,.1);const h=cap().pos.clone();aimAt(h.clone().add(vec(55,38,-42)),h)})
 await snapshot('impact2')
 await run(()=>{const h=cap().hull.lobes[0].p.clone();aimAt(vec(-208,2,-110),h)})
 await snapshot('street')
 await run(()=>{
   const ship=i.units.find(u=>u.kind==='capital'&&u.side===1),head=()=>ship.hull.lobes[0].p.clone()
   for(let j=0;j<54;j++)p.breakAt(head(),10,down)
   tick(5,.1)
   const h=head(),a=ship.yaw
   aimAt(h.clone().add(vec(-Math.sin(a)*31+4,2,-Math.cos(a)*31+5)),h)
 })
 await snapshot('mask')
 await check('damaged face',()=>{const ship=i.units.find(u=>u.kind==='capital'&&u.side===1);return {ok:ship.damage>.63&&ship.hp>0,damage:ship.damage}})
 await run(()=>{
   const u=i.units.find(u=>u.ground&&!u.drop)
   if(u){const h=u.pos.clone().add(vec(0,1.3,0));aimAt(h.clone().add(vec(3,0,6)),h)}
 })
 await snapshot('soldier')
 await page.keyboard.press('r')
 await run(()=>tick(10))
 for(const n of [0,1,2,5,4,3,6,7,8,9,6]){
   const first=n===6&&!checks[6]
   await page.evaluate(n=>{
     const t=i.towers[n],goal=point(t)
     const delta=t.core?72:22
     aimAt(goal.clone().add(vec(0,-1.25,t.pos.z>0?-delta:delta)),goal.clone().add(vec(0,-1.25,0)))
   },n)
   await page.keyboard.press('5')
   await page.mouse.down({button:'right'})
   const at=await page.evaluate(n=>{
      const t=i.towers[n]
      for(let j=0;j<(n===6?300:252)&&t.hp>0&&!p.actions.dead;j++){
        if(n===6&&i.stats().links)break
        {
          const v=point(t).sub(p.pos)
          p.look(Math.atan2(-v.x,-v.z),Math.atan2(v.y-1.3,Math.hypot(v.x,v.z)))
          const stride=n===6?28:12
          if(j%stride===0){
            const left=j%(stride*2)===0
            dispatchEvent(new KeyboardEvent('keyup',{code:left?'KeyD':'KeyA'}))
            dispatchEvent(new KeyboardEvent('keydown',{code:left?'KeyA':'KeyD'}))
          }
        }
        tick(1,.067)
      }
      for(const code of ['KeyA','KeyD'])dispatchEvent(new KeyboardEvent('keyup',{code}))
      return {...invState(),hpTower:t.hp,ok:t.hp<=0||n===6&&i.stats().links===3&&t.hp===660}
   },n)
   await page.mouse.up({button:'right'})
   checks[first?n:n===6?'final':n]=at;console.log('beam',n,at.hpTower,at.hp,at.links,at.age)
   if(!at.ok)await snapshot('blocked-'+n)
   assert(at.ok&&(!first||at.hpTower===660),'beam '+n)
   if(first){
     await run(()=>{jump(-62,114,225,0,.49);tick(14,.1)})
     await snapshot('flight')
     await run(()=>tick(52,.1))
     await snapshot('renewed')
   }
 }
 await run(()=>{jump(-62,102,190,0,.33);tick(44,.1)})
 await check('victory by beam',()=>({...invState(),ok:i.won}))
 await snapshot('victory')
 assert.deepEqual(errors,[])
 console.log('PASS mission34')
}finally{
 writeFileSync(join(out,'report.json'),JSON.stringify({sha:createHash('sha256').update(readFileSync(file)).digest('hex'),checks,errors},null,2))
 await browser.close()
}
