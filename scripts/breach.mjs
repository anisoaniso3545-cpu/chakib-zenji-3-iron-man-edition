// End-to-end contact with Astoria on a clean copy of the playable scene.
// Only the starting pose is supplied. All motion and all damage happen in-game.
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
const cases=[
  {name:'cruise',suit:0,fps:30,y:20,boost:false},
  {name:'titan',suit:0,fps:30,y:20,boost:true,capture:true},
  {name:'vector',suit:1,fps:30,y:20,boost:true,capture:true},
  {name:'kestrel',suit:7,fps:60,y:19.1,boost:true},
  {name:'flux',suit:14,fps:20,y:14.2,boost:true},
  {name:'slant',suit:0,fps:30,y:20,boost:true,yaw:-.235},
  {name:'up',suit:0,fps:30,y:8,boost:true,pitch:.39,capture:true},
  {name:'down',suit:1,fps:60,y:48,boost:true,pitch:-.355},
  {name:'diagonal',suit:7,fps:30,y:38,boost:true,pitch:-.27,yaw:.218},
  {name:'atlas',suit:12,fps:30,y:12.45,boost:true}
]
try{
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:16000})
 const results=[]
 for(const config of cases){
  if(process.env.STEEL_CASE&&!process.env.STEEL_CASE.split(',').includes(config.name))continue
  const init=await page.evaluate(({suit,y,yaw=0,pitch=0})=>{
   const p=pilot
   if(p.state().mode!=='home'){p.pause();p.menu()}
   p.setSuit(suit)
   p.play(false,true)
   const hotel=p.city.lots.find(l=>l.x===32&&l.z===248)
   const front=hotel.z+hotel.d/2,back=hotel.z-hotel.d/2
   p.pos.set(hotel.x+(front+34-hotel.z)*Math.tan(yaw),y,front+34)
   p.vel.setScalar(0);p.look(yaw,pitch);p.setFly(true)
   for(let i=0;i<11;i++)p.step(1/30)
   const dir=p.pos.clone().set(-Math.sin(yaw),Math.tan(pitch),-Math.cos(yaw)).normalize()
   return {id:hotel.id,hit:p.blocks.ray(p.pos,dir,44)?.id,front,back}
  },config)
  assert.equal(init.hit,init.id,'invalid flight path')
  await page.keyboard.down('w')
  if(config.boost)await page.keyboard.down('Shift')
  const before=await page.evaluate(({fps,front})=>{
    const p=pilot
    let min=1e5,hidden=0,hit=-1
    for(let i=0;i<fps*2.7;i++){
      p.step(1/fps)
      min=Math.min(min,p.pos.z-front)
      if(!p.hero.root.visible)hidden++
      if(p.acro.near){hit=i;break}
    }
    const at=p.pos.toArray()
    for(let i=0;i<fps*.08;i++)p.step(1/fps)
    return {hit,min,hidden,z:p.pos.z,at,damage:p.state().hitCount,area:p.blocks.damagedArea}
  },{...config,...init})
  if(config.capture)await page.screenshot({path:out+'/wall-'+config.name+'.jpg'})
  assert(before.hit>=0&&before.min>.15,JSON.stringify([config.name,init,before]))
  assert.equal(before.damage,0)
  assert.equal(before.area,0)
  assert.equal(before.hidden,0)
  await page.keyboard.press('Space')
  const after=await page.evaluate(fps=>{
    const p=pilot;let title='',maxZ=-1
    for(let i=0;i<fps*.39;i++){
      p.step(1/fps);if(p.acro.name)title=p.acro.name
      maxZ=Math.max(maxZ,p.pos.z)
    }
    return {z:maxZ,damage:p.state().hitCount,title,area:p.blocks.damagedArea}
  },config.fps)
  if(config.capture)await page.screenshot({path:out+'/kick-'+config.name+'.jpg'})
  await page.keyboard.up('w')
  if(config.boost)await page.keyboard.up('Shift')
  console.log(config.name,before.min,after.z-before.z,after.title)
  assert.equal(after.damage,0)
  assert.equal(after.area,0)
  assert.equal(after.title,'Wall kick')
  assert(after.z-before.z>4)
  results.push(before.min)
 }
 assert(results.length>0)
 assert.deepEqual(errors,[])
 console.log('FACADE OK',results.length)
}finally{await browser.close()}
