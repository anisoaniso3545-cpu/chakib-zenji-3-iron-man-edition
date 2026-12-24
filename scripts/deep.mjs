import {chromium} from 'playwright-core'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const out='test/shots'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
try{
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined)
 const stats=await page.evaluate(()=>{
  const p=pilot,{city,land,blocks,course}=p
  const v=(x,y,z)=>p.pos.clone().set(x,y,z),down=v(0,-1,0)
  for(const code of ['KeyG','Digit2','Enter'])dispatchEvent(new KeyboardEvent('keydown',{code}))
  p.play()
  const a=v(0,0,320)
  const ground=[land.ground(0,320), land.damage(a,9),land.ground(0,320)]
  land.reset();ground.push(land.ground(0,320))
  const span=()=>city.ray(v(0,36,0),down,60)?.point.y
  let bridge=[span(),city.damage(v(0,15,0),14,down),span()]
  city.reset();bridge.push(span())
  p.play(true)
  let gates=0,finish=''
  for(const g of course.gates)course.update(.3,g,p.view.camera,msg=>finish=msg,()=>gates++)
  course.clear()
  const key=code=>dispatchEvent(new KeyboardEvent('keydown',{code}))
  p.reset();p.setFly(true);p.pos.set(0,30,320);key('KeyE')
  for(let i=0;i<60;i++)p.motion(1/60)
  const dive=land.ground(0,320)
  p.play(false,true,false,true) // Measure lift and boost from the open street.
  key('Space')
  for(let i=0;i<16;i++)p.step(1/30)
  p.keys.clear()
  p.look(0,0);key('KeyW');key('ShiftLeft')
  for(let i=0;i<18;i++)p.step(1/30)
  const fast=p.state().speed
  let invalid=0
  p.hero.root.traverse(n=>{if(!n.matrixWorld.elements.every(Number.isFinite))invalid++})
  p.play(false,true);p.pos.set(-6,5,325);p.look(-.543,-.055);p.setFly(true)
  let falls=0;const cb=p.view.scene.userData.onCollapse
  p.view.scene.userData.onCollapse=(...args)=>{falls++;cb(...args)}
  window.probeFalls=()=>falls
  for(let i=0;i<22;i++)p.step(1/30)
  key('KeyX')
  for(let i=0;i<31;i++){
    if(i>10)p.look(-.543,-.055+.176*(i-10)/20)
    p.step(1/30)
  }
  return {ground,bridge,dive,gates,finish,invalid,fast,falls,toss:city.airborneCars}
 })
 console.log(stats)
 for(const [name,count] of [['loss',6],['collapse',17],['impact',35],['aftermath',94],['rubble',66]]){
  const shot=await page.evaluate(n=>{while(n-->0)pilot.step(1/30);return document.querySelector('canvas').toDataURL('image/jpeg',.91).split(',')[1]},count)
  writeFileSync(out+'/'+name+'.jpg',Buffer.from(shot,'base64'))
 }
 const end=await page.evaluate(()=>{
  const p=pilot,check=()=>p.blocks.ray(p.pos.clone().set(32,22,294),p.pos.clone().set(0,0,-1),49)?.id??null
  const fallen=check();p.play(false,true);p.step(.03)
  return {fallen,events:probeFalls(),restored:check(),toss:p.city.airborneCars}
 })
 console.log(end)
 assert.equal(stats.invalid,0)
 assert(stats.fast>70&&stats.gates===17&&stats.finish.length)
 assert(stats.ground[0]===0&&stats.ground[2]<0&&stats.ground[3]===0&&stats.dive<0)
 assert(stats.bridge[0]>10&&stats.bridge[2]===undefined&&stats.bridge[0]===stats.bridge[3])
 assert(end.fallen===null&&end.events>=2&&end.restored===433)
 assert(stats.toss>0&&end.toss===0)
 assert.deepEqual(errors,[])
 console.log('DEEP OK')
}finally{await browser.close()}
