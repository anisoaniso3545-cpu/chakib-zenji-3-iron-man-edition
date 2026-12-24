// Visual and input integration via the diagnostic game.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out='artifacts/v31'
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
 const film=process.argv.includes('--film')
 const folder=join(out,'streets-final')
 if(film)mkdirSync(folder,{recursive:true})
 let seq=0
 await page.evaluate(()=>{
   const p=pilot;p.play(false,true);p.view.weather.set('clear',true)
   p.pos.set(13,.081,325);p.look(0,0);p.setFly(false);p.vel.set(0,-1,0);p.crowd.reset()
   for(let i=0;i<5;i++)p.step(1/30)
   if(p.crowd.stats().alerted)throw Error('soft landing set off panic')
 })
 for(const [name,count] of [['walk',129],['landing',78],['queue',99],['crater',99]]){
   await page.evaluate(name=>{
     const p=pilot
     p.crowd.reset();p.vel.setScalar(0);p.setFly(false)
     if(name==='walk'){
       const focus=p.pos.clone().set(13,0,328)
       const actor=p.crowd.nearby(focus,1)[0]
       p.pos.set(13,.021,328-actor.dir*2.7);p.look(-1.5,0)
     }else if(name==='landing'){
       p.pos.set(13,10,322);p.vel.y=-18;p.look(-1.5,0)
     }else if(name==='queue'){
       p.pier.reset();p.pos.set(-155,10,-1071);p.vel.y=-17;p.look(.3,-.08)
     }else{
       p.pos.set(13,2,308);p.setFly(true);p.look(.33,-.28)
       p.city.reset();p.land.reset()
     }
     window.samples={gap:100,run:0,peak:0,queue:0,before:0,after:0}
   },name)
   for(let i=0;i<count;i++){
     const snap=i===0||i===count-1||i===Math.floor(count*.51)
     const bytes=await page.evaluate(([name,i,save])=>{
       const p=pilot,u=window.samples
       if(name==='crater'&&i===9)p.breakAt(p.pos.clone().set(12,0,302),7,p.vel.clone().set(0,-1,0))
       p.step(1/30)
       const stats=p.crowd.stats()
       u.peak=Math.max(u.peak,stats.alerted)
       u.run=Math.max(u.run,stats.running)
       u.queue=Math.max(u.queue,p.pier.guests.stats().flee)
       if(name==='walk'){
         const a=p.crowd.nearby(p.pos,3)
         for(const c of a)u.gap=Math.min(u.gap,Math.hypot(c.x-p.pos.x,c.z-p.pos.z))
       }
       if(name==='crater'&&(i===1||i===95)){
         const c=p.city.trafficStats.find(c=>c.id===u.car||!u.car&&c.moving&&c.z===302&&Math.abs(c.x+4)<1)
         u.car=c.id
         if(i===1)u.before=c.speed
         else {u.after=c.speed;u.carX=c.x;u.depth=p.land.ground(12,302)}
       }
       if(!save)return null
       const v=p.view,c=v.camera
       const z=p.pos.z
       if(name==='walk'){c.position.set(6.6,2.4,z+3.1);c.lookAt(13,1.08,z)}
       if(name==='landing'){c.position.set(5,2.69,326);c.lookAt(13,1.55,322)}
       if(name==='queue'){c.position.set(-159,4,-1061);c.lookAt(-159,1.08,-1072)}
       if(name==='crater'){c.position.set(5,6.6,316);c.lookAt(5,.25,302)}
       c.fov=name==='walk'?42:58;c.updateProjectionMatrix();c.updateMatrixWorld()
       p.crowd.update(0,p.pos,p.land.ground);p.pier.drawGuests(p.pos,c)
       v.render(p.state().time,p.pos,.03,0)
       return document.querySelector('#game').toDataURL('image/jpeg',.942).split(',')[1]
     },[name,i,film||snap])
     if(bytes){
       const data=Buffer.from(bytes,'base64')
       if(film)writeFileSync(join(folder,String(seq++).padStart(4,'0')+'.jpg'),data)
       if(snap)writeFileSync(join(out,name+'-'+i+'.jpg'),data)
     }
   }
   const a=await page.evaluate(()=>window.samples)
   console.log(name,a)
   if(name==='walk')assert(a.gap>=.73&&a.gap<1.1)
   if(name==='landing')assert(a.run>2)
   if(name==='queue')assert(a.queue>2)
   if(name==='crater')assert(a.depth< -1&&a.before===10&&a.after===0&&a.carX<5&&a.peak>0)
 }
 assert.deepEqual(errors,[])
 console.log('CITY REPLAY OK',seq)
}finally{console.log('Page errors',errors);await browser.close()}
