import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const out=join(dir,'hullFixed')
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
       if(s===3){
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
       }
     }
   })
   resetShot()
 })
 await run(()=>{
   for(let j=0;j<72;j++){
     window.skipView=j<69
     paint(3,j,194)
   }
 })
 for(const idx of [0,1,5]){
   const snapshot=await page.evaluate(idx=>{
     const v=p.view,r=v.renderer
     if(idx===1)paint(3,72,194)
     if(idx===5)for(let k=73;k<147;k++){window.skipView=k!==146;paint(3,k,194)}
     v.render(p.state().time,p.pos,0,0,p.vel)
     const rows=[]
     for(const m of v.scene.getObjectByName('Rift / Host').children)if(m.visible&&/^(capital|Rift armor)/.test(m.name)){
       const bones=r.properties.get(m.material)?.uniforms?.riftBones?.value?.image?.data
       for(let j=0;j<m.count;j++){
          rows.push({name:m.name,row:j,m:[...m.instanceMatrix.array.slice(j*16+12,j*16+15)],state:[...m.geometry.attributes.riftState.array.slice(3*j,3*j+3)],drawn:r.properties.get(m.material)?.currentProgram?.name,radius:m.boundingSphere.radius,b:!bones?null:[...bones.slice(j*240+36,j*240+48)],live:!!bones&&bones.every(Number.isFinite)})
       }
     }
     return {img:document.querySelector('#game').toDataURL('image/jpeg',.91).split(',')[1],rows,view:v.camera.position.toArray(),u:giant.pos.toArray(),stat:i.stats().wrecks}
   },idx)
   writeFileSync(join(out,'debug'+idx+'.jpg'),Buffer.from(snapshot.img,'base64'))
   delete snapshot.img
   assert(snapshot.rows.every(x=>Number.isFinite(x.radius)&&(!x.drawn||x.live)&&x.m.every(Number.isFinite)))
   if(idx>0)assert(snapshot.rows.some(x=>x.name.startsWith('capital')&&x.state[2]===-1&&x.live&&x.drawn))
   checks[idx]=snapshot
   console.log(idx,snapshot.stat, snapshot.rows.map(x=>[x.name,x.radius,x.drawn]))
 }
}finally{
 writeFileSync(join(out,'report.json'),JSON.stringify({sha:createHash('sha256').update(readFileSync(file)).digest('hex'),checks,errors},null,2))
 await browser.close()
}
