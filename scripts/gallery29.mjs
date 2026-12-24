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
 for(const name of ['street','cross','pit','pitfloor','wheel','crack','rim','kiosk','corner','spire','metal','cut','scatter']){
   const {data,details}=await page.evaluate(name=>{
     const p=pilot,v=p.view,c=v.camera
     const V=(...a)=>p.pos.clone().set(...a)
     const forward=V(0,0,-1),down=V(0,-1,0)
     let eye,aim,fov=53
     const cam=(a,b,f=53)=>{eye=a;aim=b;fov=f}
     function tick(n){for(let i=0;i<n;i++)p.step(1/30)}
     if(name==='street')cam([14.5,1.34,309.89],[6.4,.69,308.06],65)
     if(name==='cross'){
       for(let i=0;i<706;i++){
         p.city.update(.05,0,p.land.ground,p.pos,p.vel)
         p.crowd.update(.05,p.pos,p.land.ground)
       }
       cam([9,4,319],[-2,1.25,310],62)
     }
     if(name==='pit'||name==='pitfloor'){
       if(name==='pit'){
         p.land.damage(V(0,0,300),11)
         p.land.damage(V(0,-7,300),4)
         p.pos.set(13,2,311);p.setFly(true);tick(5)
         cam([9,15,316],[0,-3.3,300],65)
       }else{
         p.pos.set(0,p.land.ground(0,300)+.021,300);p.setFly(false);tick(5)
         cam([.6,-4,304],[0,-5,290],67)
       }
     }
     if(['wheel','crack','rim'].includes(name)){
       p.pos.set(-151,21,-1115);p.setFly(true)
       if(name==='crack')p.breakAt(V(-151,109,-1178),14,forward)
       tick(name==='crack'?57:name==='rim'?150:2)
       cam([-100,49,-1051],[-151,56,-1178],51)
     }
     if(name==='kiosk'||name==='corner'){
       p.pos.set(-238,1,-1033)
       if(name==='corner')p.breakAt(V(-238,3,-1043),11,forward)
       tick(name==='corner'?16:3)
       cam([-224,7,-1028],[-238,2,-1043],55)
     }
     if(name==='spire'||name==='metal'){
       p.pos.set(-156,248,184)
       if(name==='metal')p.breakAt(V(-156,246,144),13,forward)
       tick(name==='metal'?39:4)
       cam([-132,237,196],[-156,228,144],63)
     }
     if(name==='cut'||name==='scatter'){
       const t=p.city.lots.find(a=>a.x===32&&a.z===248)
       p.pos.set(30,24,307)
       if(name==='cut')p.blocks.damage(V(t.x,13,t.z),35,forward)
       tick(name==='cut'?31:45)
       cam([84,40,325],[32,13,248],62)
     }
     const details={wheel:p.pier.wheel.state,missing:p.pier.wheel.missing.size,hardware:p.blocks.hardware(),kiosk:p.pier.fragments(),stats:p.city.streets29.stats(),depth:p.land.ground(0,300),pos:p.pos.toArray(),buildings:p.blocks.stats}
     c.position.set(...eye);c.lookAt(...aim);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld()
     p.crowd.update(0,p.pos,p.land.ground);p.pier.drawGuests(p.pos,c)
     v.shadow();v.render(p.state().time,p.pos,.03,0)
     return {data:document.querySelector('#game').toDataURL('image/jpeg',.955).split(',')[1],details}
   },name)
   writeFileSync(join(out,name+'.jpg'),Buffer.from(data,'base64'))
   console.log(name,JSON.stringify(details))
   if(name==='pitfloor')assert(details.pos[1]<-8.8)
   if(name==='rim')assert(details.missing>=3&&details.wheel==='partial')
   if(name==='corner')assert(details.kiosk.released>1)
   if(name==='metal')assert(details.hardware.released>1)
   if(name==='scatter')assert(details.buildings.collapses>0)
 }
 assert.deepEqual(errors,[])
} finally{console.log('Page errors',errors);await browser.close()}
