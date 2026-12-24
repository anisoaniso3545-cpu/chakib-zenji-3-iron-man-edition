import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const out=join(dir,'altitude')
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

 await page.click('#start')
 await check('classic',()=>{
   p.view.weather.set('clear',true);tick(3)
   const heli=p.city.fleetStats.helicopters,a=c.stats().position[1]
   return {ok:heli.length===3&&heli.every(h=>h.visible&&h.health)&&a===400,heli:heli.map(h=>h.position),a}
 })
 await page.keyboard.down('c')
 for(const k of [0,1,2,3]){
   await page.evaluate(k=>{
     const at=vec(...c.stats().fans[k].point)
     jump(at.x+(k%2?14:0),c.root.position.y+9,at.z,0,-.8)
   },k)
   await check('fan'+k,()=>{
     tick(26)
     const h=c.local(p.pos).y,{flying,landed}=p.state()
     return {ok:flying&&!landed&&h>2&&h<4,h,flying,landed}
   })
 }
 await snapshot('hover')
 await page.keyboard.up('c')
 await run(()=>jump(-188,515,-60,.79,-.49))
 await snapshot('meridian')
 for(const k of [0,2]){
   await page.keyboard.down('c')
   await page.evaluate(k=>{
     const ship=()=>p.port.stats.fleet[k]
     window.boat=ship
     const {x,z,speed}=ship()
     p.setFly(true);p.pos.set(x+speed*.16,3,z);p.vel.set(0,-12,0);p.look(1.34,-.23)
   },k)
   await check('land'+k,()=>{
     tick(9)
     const {landed,flying}=p.state()
     return {ok:landed&&!flying,landed,flying,at:p.pos.toArray(),boat:boat()}
   })
   await page.keyboard.up('c')
   await check('ride'+k,()=>{
     const part=p.port.ray(p.pos.clone().add(vec(0,.49,0)),down,.19,.38).part
     const local=()=>p.pos.clone().applyMatrix4(part.inverse)
     const before=boat().x,offset=local(),start=p.stats.read().run
     let drift=0,air=0,peak=0,stride
     for(let j=0;j<110;j++){
       tick(1,.1)
       if(offset.distanceTo(local())>drift){peak=j;drift=offset.distanceTo(local())}
       if(j===60)stride=p.hero.stridePhase
       if(!p.state().landed)air++
     }
     const run=p.stats.read().run-start,steps=p.hero.stridePhase-stride
     return {ok:!air&&drift<.02&&Math.abs(boat().x-before)>78&&run<.05&&Math.abs(steps)<.01,drift,air,run,steps,peak,offset:offset.toArray(),end:local().toArray(),distance:boat().x-before,at:p.pos.toArray()}
   })
   await snapshot('ride'+k)
   await page.keyboard.down('Space')
   await check('release'+k,()=>{tick(18);return {ok:p.state().flying&&p.pos.y>4,at:p.pos.toArray()}})
   await page.keyboard.up('Space')
 }
 await run(()=>p.menu())
 await page.click('#invasion')
 await check('capital',()=>{
    tick(10,.1)
    const hp=i.units.find(u=>u.kind==='capital').hp
    return {ok:hp===2650&&i.towers[0].hp===780&&p.city.fleetStats.helicopters.length===2,hp}
 })
 await run(()=>jump(-42,468,216,.08,.28))
 await snapshot('gate')
 await page.keyboard.down('Space')
 await check('below',()=>{
    jump(-62,510,0,0,.7);tick(32)
    return {ok:p.pos.y<524&&p.pos.y>520&&p.state().flying,at:p.pos.toArray()}
 })
 await page.keyboard.up('Space')
 await page.keyboard.down('c')
 await check('above',()=>{
    jump(-62,557,0,0,-1);tick(32)
    return {ok:p.pos.y>544&&p.pos.y<548&&p.state().flying,at:p.pos.toArray()}
 })
 await page.keyboard.up('c')
 await page.keyboard.down('w')
 await check('edge',()=>{
    jump(-62,542,115,0,0);tick(35)
    return {ok:p.pos.z>98&&p.pos.z<100,at:p.pos.toArray()}
 })
 await page.keyboard.up('w')
 await run(()=>{
    window.nextStage=1;window.tower=i.towers[1]
    const t=tower.pos
    jump(t.x+42,t.y+26,t.z+68,.56,.12)
 })
 await snapshot('intact')
 for(const stage of [1,2]){
   await check('plate'+stage,()=>{
     const t=tower
     while(t.hp&&!(t.stage>=window.nextStage))i.damage(point(t),12,down,{unit:t})
     const hp=t.hp;tick(19)
     return {ok:hp>0&&t.stage===window.nextStage,hp,stage:t.stage}
   })
   await snapshot('peel'+stage)
   await run(()=>{tick(24,.1);window.nextStage++})
   await snapshot('stripped'+stage)
 }
 assert.deepEqual(errors,[])
 console.log('PASS altitude36',Object.keys(checks).length)
}finally{
 writeFileSync(join(out,'report.json'),JSON.stringify({sha:createHash('sha256').update(readFileSync(file)).digest('hex'),checks,errors},null,2))
 await browser.close()
}
