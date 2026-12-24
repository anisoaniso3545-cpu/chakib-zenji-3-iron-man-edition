// Visual and input integration via the diagnostic game.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out='artifacts/v29'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
 args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
try{
 const page=await newGamePage(browser,{viewport:{width:1280,height:720}})
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(m.text()))errors.push(m.text().slice(0,320))})
 page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
 await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
 const file=resolve('test/diagnostics.html')
 console.log('Diagnostic SHA',createHash('sha256').update(readFileSync(file)).digest('hex'))
 await page.goto(pathToFileURL(file).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
 await page.evaluate(()=>{
   const p=pilot;p.play(false,true);p.view.weather.set('clear',true)
   p.pos.set(14,.03,313);p.look(0,0);p.setFly(false);p.vel.setScalar(0)
   p.city.reset();p.land.reset();p.crowd.reset()
   p.step(.03)
 })
 const dir=join(out,'streets')
 mkdirSync(dir,{recursive:true})
 let seq=0
 for(const [name,count] of [['turn',114],['walk',108],['merge',175],['pavement',83],['sundial',132],['tower',90],['hotel',120]]){
   for(let i=0;i<count;i++){
     const bytes=await page.evaluate(([name,i,count])=>{
       const p=pilot,v=p.view,c=v.camera,t=i/count
       const at=(...a)=>p.pos.clone().set(...a)
       const aim=at(0,0,-1)
       let eye,target,fov=55
       if(name==='turn'){
         if(!i){p.city.reset();p.crowd.reset();p.pos.set(14,.03,313)}
         eye=[9.4-5*t,6.37-t*3,319];target=[0,1.3,302];fov=62
       }
       if(name==='walk'){
         if(!i)for(let k=0;k<554;k++){
           p.city.update(.05,0,p.land.ground,p.pos,p.vel)
           p.crowd.update(.05,p.pos,p.land.ground)
         }
         eye=[10,1.76+t*1.35,319-t];target=[2-t*4,1.04,311];fov=58
       }
       if(name==='merge'){
         if(!i){
           p.city.reset();p.land.reset();p.crowd.reset()
           const car=p.city.trafficStats.find(c=>c.id===-3905)
           window.follow=car
           p.pos.set(car.x+19,4,car.z+10);p.setFly(true)
           p.land.damage(at(car.x+19,0,car.z),2)
         }
         const car=window.follow
         const x=car.x+Math.min(33,t*42),z=car.z
         eye=[x-6,11.4,z+9.34];target=[x+5,.1,z+1.55];fov=62
       }
       if(name==='pavement'){
         if(!i){p.city.reset();p.land.reset();p.crowd.reset()}
         if(!i){p.pos.set(14,3,308);p.setFly(true)}
         if(i===17)p.breakAt(at(0,0,300),10,at(0,-1,0))
         if(i===32)p.breakAt(at(0,-6,300),5,at(0,-1,0))
         eye=[10-6*t,12+5*t,320-6*t];target=[0,-3*t,300];fov=64
       }
       if(name==='sundial'){
         if(!i)p.pos.set(-151,21,-1115)
         if(i===19)p.breakAt(at(-151,109,-1178),14,aim)
         eye=[-90-34*t,66-18*t,-1051];target=[-151,59,-1178];fov=52
       }
       if(name==='tower'){
         if(!i)p.pos.set(-156,248,184)
         if(i===15)p.breakAt(at(-156,246,144),13,aim)
         eye=[-114-23*t,244-4*t,188];target=[-156,232,144];fov=57
       }
       if(name==='hotel'){
         if(!i)p.pos.set(30,24,307)
         if(i===12)p.blocks.damage(at(32,13,248),35,aim)
         eye=[78-24*t,38+14*t,321];target=[32,14-t*8,248];fov=61
       }
       p.step(1/30)
       c.position.set(...eye);c.lookAt(...target);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld()
       p.crowd.update(0,p.pos,p.land.ground);p.pier.drawGuests(p.pos,c)
       v.render(p.state().time,p.pos,.03,0)
       return document.querySelector('#game').toDataURL('image/jpeg',.951).split(',')[1]
     },[name,i,count])
     writeFileSync(join(dir,String(seq++).padStart(4,'0')+'.jpg'),Buffer.from(bytes,'base64'))
   }
   console.log(name,seq)
 }
 assert.deepEqual(errors,[])
} finally{console.log('Page errors',errors);await browser.close()}
