import {chromium} from 'playwright-core'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out='test/v17/flight'
mkdirSync(out,{recursive:true})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})

try{
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:16000})
 const shot=async n=>page.screenshot({path:out+'/'+n+'.jpg',quality:94})
 const step=async n=>page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30)},n)
 await step(18)
 await page.locator('#stats').click()
 assert(await page.locator('#statistics').isVisible());await shot('log')
 await page.keyboard.press('Escape')
 await page.waitForFunction(()=>!document.getElementById('statistics').open)
 await page.evaluate(()=>pilot.play(false,false,false,true)) // Open space for vertical takeoff.
 await step(13)
 await page.keyboard.down('w');await step(19)
 await page.keyboard.down('Space');await step(7);await shot('lift')
 await step(5)
 let s=await page.evaluate(()=>pilot.state());assert(s.flying&&s.position[1]>2)
 await page.keyboard.up('Space');await page.keyboard.up('w')
 await step(8);await page.keyboard.down('c');await step(19);await page.keyboard.up('c')
 await step(3);await shot('land')
 await step(12)
 const log=await page.evaluate(()=>pilot.stats.read('session'))
 assert(log.flight>7&&log.run>1)
 await page.keyboard.press('p');await page.locator('#stats').click()
 await shot('paused');await page.keyboard.press('Escape')
 await page.waitForFunction(()=>!document.getElementById('statistics').open)
 assert.equal(await page.evaluate(()=>pilot.state().mode),'pause')
 await page.keyboard.press('p')
 const reset=async()=>page.evaluate(()=>{
   const p=pilot;p.keys.clear();p.acro.reset();p.aero.reset()
   p.pos.set(-64,232,0);p.vel.setScalar(0);p.look(Math.PI/2,0);p.setFly(true);p.stats.anchor()
   for(let f=0;f<18;f++)p.step(1/30)
 })
 for(const [key,mode,dir] of [['u','Vertical loop',0],['a','Corkscrew',-1],['d','Corkscrew',1]]){
   await reset()
   await page.keyboard.down('w')
   await step(22)
   const start=await page.evaluate(()=>pilot.state().position)
   await page.keyboard.down(key)
   if(dir)await page.keyboard.press('v')
   await page.keyboard.up(key)
   const r=await page.evaluate(dir=>{
      const p=pilot,frames=[],shots=[]
      for(let f=0;f<(dir?31:75);f++){
        p.step(1/30)
        const s=p.state()
        frames.push({pos:s.position,act:s.maneuver,tilt:p.hero.pivot.rotation.x,vis:p.hero.root.visible})
        if((dir?[4,9,15,20,24,28]:[6,15,23,34,41,52,61,72]).includes(f))shots.push(document.getElementById('game').toDataURL('image/jpeg',.93).split(',')[1])
      }
      return {frames,shots}
   },dir)
   const f=r.frames,dy=Math.max(...f.map(q=>q.pos[1]))-start[1],dz=f.at(-2).pos[2]-start[2]
   console.log(mode,dir,dy,dz,f.at(-2).pos[1],f[1].act)
   assert(f.every(q=>q.vis));assert.equal(f[2].act,mode)
   assert(dir?dy>3.9&&-dz*dir>9:dy>20&&Math.abs(f.at(-2).pos[1]-start[1])<.17)
   for(const [i,v] of r.shots.entries())writeFileSync(out+'/'+key+i+'.jpg',Buffer.from(v,'base64'))
   await page.keyboard.up('w')
   await step(4)
 }
 for(const k of ['w','a','s','d']){
   await reset();await page.keyboard.down(k);await step(27)
   const tilt=await page.evaluate(()=>{
     const p=pilot,h=p.hero,at=n=>n.getWorldPosition(p.pos.clone()),d=at(h.head).sub(at(h.hip)).normalize()
     return [d.y,d.dot(p.vel.clone().normalize()),p.vel.length()]
   })
   console.log(k,tilt)
   await page.keyboard.up(k)
   assert(Math.abs(tilt[0])<.33&&tilt[1]>.8)
 }
 assert.deepEqual(errors,[])
 console.log('LOOP AND STATS OK')
}finally{await browser.close()}
