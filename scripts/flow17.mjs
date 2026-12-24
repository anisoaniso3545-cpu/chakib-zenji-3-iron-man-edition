import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const out='test/v17'
mkdirSync(out,{recursive:true})
const page=await newGamePage(browser,{viewport:{width:1600,height:900}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const start=async (src='test/diagnostics.html')=>{await page.goto(pathToFileURL(resolve(src)).href+'#capture')
await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})}
try{
 await start()
 const press=k=>page.keyboard.press(k)
 const shot=id=>page.screenshot({path:out+'/flow-'+id+'.jpg',quality:94})
 const step=n=>page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30);return {count:pilot.bay.visibleCount,...pilot.state()}},n)
 await page.evaluate(()=>document.fonts.ready)
 assert.equal((await step(20)).count,1)
 await shot('deck')
 await press('ArrowRight');await press('4')
 assert.equal((await step(2)).suit,0)
 for(const [w,h] of [[1600,900],[900,540],[390,844]]){
   await page.setViewportSize({width:w,height:h});await step(5)
   const check=await page.evaluate(()=>{
     const r=id=>document.getElementById(id).getBoundingClientRect()
     return r('gallery').top>r('course').bottom&&r('gallery').bottom<r('help').top&&r('prev').width===0&&r('next').width===0
   })
   if(w!==1600)await shot('home'+w)
   assert(check,'Hangar must be below modes '+w)
   await page.click('#gallery');assert.equal((await step(25)).count,25)
   await shot('bay'+w)
   await press('Escape');assert.equal((await step(23)).count,1)
 }
 await page.setViewportSize({width:1600,height:900})
 await press('g');await step(26)
 const selected=await page.evaluate(()=>pilot.bay.screen(3,pilot.view.camera))
 await page.mouse.click(selected.x,selected.y)
 const preview=await step(26);assert.equal(preview.count,25);assert.equal(preview.suit,3)
 await press('Enter');const back=await step(26);assert.equal(back.suit,3);assert.equal(back.count,1)
 await shot('equipped')
 await page.click('#start')
 const rolls=await page.evaluate(()=>{
  const p=pilot,results=[],photos={}
  for(const [key,sign,fast] of [['KeyA',1,true],['KeyD',-1,true],['ArrowLeft',1,true],['ArrowRight',-1,true],['mouse',-1,true],['KeyA',0,false],['',0,true]]){
   p.keys.clear();p.reset();p.pos.set(0,372,300);p.vel.setScalar(0);p.look(0,0);p.setFly(true);p.keys.add('KeyW')
   if(fast)p.keys.add('ShiftLeft')
   for(let i=0;i<13;i++)p.step(1/30)
   if(key==='mouse')dispatchEvent(new MouseEvent('mousemove',{movementX:106}))
   else if(key)p.keys.add(key)
   const angles=[]
   for(let i=0;i<35;i++){
     p.step(1/30)
     const s=p.state()
     if(i===12&&sign)photos[key]=document.getElementById('game').toDataURL('image/jpeg',.91).split(',')[1]
     if(s.maneuver==='Vertical loop'||s.flip)throw Error('Unexpected flip')
     angles.push(s.roll)
   }
   results.push({key,sign,lo:Math.min(...angles),hi:Math.max(...angles),end:angles.at(-1),bursts:angles.filter((a,i)=>a&&!angles[i-1]).length})
  }
  return {results,photos}
 })
 for(const [k,pic] of Object.entries(rolls.photos))writeFileSync(out+'/flow-'+k+'.jpg',Buffer.from(pic,'base64'))
 console.table(rolls.results)
 for(const {key,sign,lo,hi,end,bursts} of rolls.results){
  assert.equal(end,0);assert.equal(bursts,Math.abs(sign))
  if(sign)assert(sign>0?hi>6&&lo===0:lo< -6&&hi===0,key)
 }
 await page.keyboard.down('a')
 const rolling=await step(12)
 assert(Math.abs(rolling.roll)>2)
 await press('u')
 const looping=await step(1)
 assert.equal(looping.maneuver,'Vertical loop')
 const delta=looping.roll-rolling.roll
 assert(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.63)
 assert.equal((await step(6)).roll,0)
 await page.keyboard.up('a')
 assert.deepEqual(errors,[])
 console.log('DECK, SELECTION, BOOST STEERING AND MANUAL LOOP OK')
}finally{await browser.close()}
