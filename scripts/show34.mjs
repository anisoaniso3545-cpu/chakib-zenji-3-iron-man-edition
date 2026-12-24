import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const out=join(dir,'show')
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

 const preview=!!process.env.AEGIS_PREVIEW
 const frames=join(out,preview?'proof':'frames');mkdirSync(frames,{recursive:true})
 await run(()=>{
   p.options.preset('ultra')
   const render=p.view.render
   p.view.render=(...args)=>{if(!window.skipView)render(...args)}
   Object.assign(window,{
     resetShot:(invasion=true)=>{
       p.menu();p.setSuit(0);p.play(false,true,false,false,invasion)
       p.view.weather.set('clear',true);p.setFly(true);p.vel.setScalar(0)
     },
     mouse:(button,on)=>document.querySelector('#game').dispatchEvent(new MouseEvent(on?'mousedown':'mouseup',{button,bubbles:true})),
     face:(to)=>{const a=to.clone().sub(p.pos);p.look(Math.atan2(-a.x,-a.z),Math.atan2(a.y-1.28,Math.hypot(a.x,a.z)))},
     cameraShot:(from,to,fov=54)=>{
       const v=p.view,cam=v.camera
       p.hero.root.visible=false;cam.position.copy(from);cam.fov=fov;cam.updateProjectionMatrix();cam.lookAt(to)
       v.render(p.state().time,p.pos,0,0,p.vel)
     },
     paint:(s,j,N)=>{
       const t=j/30,x=j/N,k=i.towers[6]
       const cam=p.view.camera
       if(s===0){
          tick()
          cameraShot(vec(60-45*x,116+15*x,219-13*x),vec(-62,167+18*x,0),61)
       }else if(s===1){
          if(j===0){
             p.pos.set(-62,76,88);face(point(k));tick(7);mouse(0,true)
          }
          if(j===33){mouse(0,false);mouse(2,true)}
          if(j===N-1)mouse(2,false)
          face(point(k));tick()
       }else if(s===2){
          const a=i.towers[1]
          if(!j){p.pos.set(-248,51,297);face(point(a));tick(7);mouse(2,true)}
          if(j===55)mouse(2,false)
          if(j===56)for(let b=0;b<16&&a.hp;b++)i.damage(point(a),12,vec(.72,0,-.55))
          face(a.pos.clone().add(vec(0,55-39*Math.min(1,Math.max(0,(t-1.9)/2.3)),0)));tick()
          if(j>=56){
            const u=(j-56)/(N-56)
            cameraShot(vec(-232-17*u,68+4*u,308-41*u),vec(-248+12*u,39-35*Math.min(1,u*1.6),234-12*u),66-29*u)
          }
       }else if(s===3){
          if(!j){
            resetShot()
            p.pos.set(-285,136,-246);tick(91,.1)
            window.giant=i.units.find(u=>u.kind==='capital')
          }
          if(j>=12&&j%12===0&&giant.hp){
             const hit=giant.hull.lobes[0].p
             p.fx.shot(p.pos,hit,true);p.fx.hit(hit,vec(.54,.42,-.57),1.25)
             for(let n=0;n<6&&giant.hp;n++)i.damage(giant.hull.lobes[0].p,14,vec(-1,0,0))
          }
          tick()
          if(giant.hp||!window.fallPoint){
            window.fallPoint=giant.pos.clone()
          }
          if(!giant.hp){
             const meshes=p.view.scene.getObjectByName('Rift / Host').children
             for(const m of meshes)if(m.name.startsWith('capital')&&m.visible){
               for(let row=0;row<m.count;row++)if(m.geometry.attributes.riftState.getZ(row)<0){
                 const center=vec(0,0,0).fromArray(m.instanceMatrix.array,row*16+12)
                 fallPoint.lerp(center,.26)
               }
             }
          }
          const look=fallPoint.clone()
          const f=Math.min(1,Math.max(0,(t-1.7)/2.3))
          const angle=f*f*(3-2*f)
          cameraShot(look.clone().add(vec(39-34*angle,31+48*angle,70-38*angle)),look,57)
       }else if(s===4){
          if(!j){resetShot(false);p.pos.set(-175,270,-64);tick(4)}
          if(j===19||j===44){
            const id=j===19?0:1,hit=vec(...c.stats().fans[id].point)
            p.fx.shot(p.pos,hit,true);p.fx.hit(hit,vec(0,1,0),2)
            fan(id)
          }
          tick()
          const target=vec(-364,Math.max(16,Math.min(250,c.root.position.y)), -242)
          if(c.wrecked)target.y=16
          cameraShot(vec(-215-121*x,408-144*x,-7-113*x),target,58)
       }else if(s===5){
          if(!j){
            resetShot();tick(9)
            p.pos.set(-66,96,185)
            for(const a of i.towers)for(let b=0;b<40&&a.hp;b++)i.damage(point(a),16,vec(.1,0,-.9))
          }
          tick()
          cameraShot(vec(6-70*x,105+59*x,196-26*x),vec(-62,144+28*x,0),62)
       }
     }
   })
   resetShot()
 })
 let n=0
 for(const [scene,N] of [92,85,191,194,249,129].entries()){
   const start=n
   for(let j=0;j<N;j++){
     const data=await page.evaluate(([scene,j,N,skip])=>{
       window.skipView=skip;paint(scene,j,N)
       return skip?'':document.querySelector('#game').toDataURL('image/jpeg',.946).split(',')[1]
     },[scene,j,N,preview&&j!==0&&j!==Math.floor(N*.35)&&j!==Math.floor(N*.65)&&j!==N-1])
     if(data)writeFileSync(join(frames,String(n).padStart(5,'0')+'.jpg'),Buffer.from(data,'base64'))
     n++
   }
   const result=await run(()=>({phase:i.stats().phase,hp:p.state().combat.hp,wreck:i.stats().wrecks,stats:[c.stats().crushed,c.stats().resting],hitCount:p.state().hitCount}))
   console.log(scene,start,n-1,JSON.stringify(result));checks[scene]=result
   assert.deepEqual(errors,[])
 }
 assert.equal(checks[3].wreck.kills,1)
 assert.equal(checks[3].wreck.crashes,1)
 assert(checks[4].stats[0]>=8)
 assert.equal(checks[5].phase,'won')
 console.log(n,'frames')
}finally{
 writeFileSync(join(out,'report.json'),JSON.stringify({sha:createHash('sha256').update(readFileSync(file)).digest('hex'),checks,errors},null,2))
 await browser.close()
}
