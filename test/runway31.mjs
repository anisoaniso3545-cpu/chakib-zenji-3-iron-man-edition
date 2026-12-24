import {newGamePage} from './game-page.mjs'
import {chromium} from 'playwright-core'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out=process.env.AEGIS_RUNWAY_OUT||'artifacts/v32/launch'
mkdirSync(out,{recursive:true})
const page=await newGamePage(browser,{viewport:{width:1440,height:864}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const shot=async n=>page.screenshot({path:out+'/'+n+'.jpg',quality:94})
const press=k=>page.keyboard.press(k)
try{
 await page.goto(pathToFileURL(resolve(process.env.AEGIS_RUNWAY_FILE||'test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:12000})
 const step=n=>page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30);return pilot.state()},n)
 const sceneShot=async(n,name)=>{
   const data=await page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30);return document.querySelector('#game').toDataURL('image/jpeg',.94).split(',')[1]},n)
   writeFileSync(out+'/'+name+'.jpg',Buffer.from(data,'base64'))
 }
 await step(25);await shot('home')
 await page.locator('#start').click()
 const at=await step(11)
 console.log('stand',at.position,at.landed,at.launchAssist)
 await sceneShot(1,'deck-clean'); await shot('deck')
 const rest=await page.evaluate(()=>{
   const {hero:h,view:v}=pilot
   const frame=p=>p.getWorldPosition(pilot.pos.clone()).project(v.camera)
   const left=frame(h.palms[0]),right=frame(h.palms[1])
   const width=(right.x-left.x)*720
   return {width,heightDifference:Math.abs(right.y-left.y)*432}
 })
 console.log('Palm separation at rest',rest)
 assert(rest.width>173&&rest.width<210&&rest.heightDifference<12)
 await page.keyboard.down('w');await page.keyboard.down('Shift')
 const stats=await page.evaluate(()=>{
   let history=[]
   for(let f=0;f<125;f++){
     pilot.step(1/30)
     let s=pilot.state()
     if(f%3===0||[58,62,64,66,68,72,74,80,82,84,86,88,92].includes(f)){
       history.push({f,d:s.position.map(v=>+v.toFixed(2)),speed:Math.round(s.speed),visible:pilot.hero.root.visible,fly:s.flying,assist:s.launchAssist,hit:s.hitCount,img:[6,9,12,15,18,24,30,39,48,55,58,60,62,64,65,66,68,70,72,74,75,80,82,84,86,88,90,95,105,120].includes(f)?document.querySelector('#game').toDataURL('image/jpeg',.942).split(',')[1]:null})
     }
   }
   return history
 })
 for(let q of stats){
   if(q.img)writeFileSync(out+'/release'+q.f+'.jpg',Buffer.from(q.img,'base64'))
   console.log(q.f,...q.d,q.speed,q.fly,q.assist,q.hit)
 }
 await page.keyboard.up('Shift');await page.keyboard.up('w')
 assert(at.landed&&at.launchAssist&&at.position[0]===-156&&at.position[1]>176)
 assert(stats.find(q=>q.f===9).speed===0&&stats.find(q=>q.f===12).speed>40)
 assert(stats.every(q=>q.visible&&q.hit===0))
 assert(stats.at(-1).fly&&stats.at(-1).speed>92&&stats.at(-1).d[2]<30)
 await press('r');let s=await step(5);assert(s.launchAssist&&s.landed&&s.dusk);assert.deepEqual(s.position,at.position)
 await press('Home');s=await step(5);assert(s.launchAssist&&s.landed)
 await press('Space');s=await step(6);assert(s.flying)
 await press('p');assert(!await page.locator('#runway').isVisible())
 await page.locator('#hangar').click();await step(3);await page.locator('#start').click();s=await step(4)
 assert(s.launchAssist&&s.landed);assert.deepEqual(s.position,at.position)
 async function selectDeck(){
   await press('p');await page.locator('#hangar').click();await step(3)
   await page.locator('#start').click();return step(5)
 }
 s=await selectDeck();assert(s.landed&&s.launchAssist)
 assert(await page.evaluate(()=>pilot.breakAt(pilot.pos.clone(),6,pilot.pos.clone().set(0,-1,0)))>0)
 await press('r');s=await step(6)
 assert(!s.launchAssist&&s.landed&&s.position[2]===320&&s.hitCount>0)
 const damage=s.hitCount
 s=await selectDeck()
 assert(!s.launchAssist&&s.position[2]===320&&s.hitCount===damage)
 assert((await page.locator('#status').textContent()).includes('damaged'))
 await press('i');s=await step(2)
 assert(!s.launchAssist&&s.position[2]===320&&s.hitCount===damage)
 assert((await page.locator('#status').textContent()).includes('damaged'))
 await press('p');await page.locator('#restart').click();s=await step(3)
 assert(s.launchAssist&&s.landed&&s.hitCount===0);assert.deepEqual(s.position,at.position)
 s=await selectDeck()
 assert(s.launchAssist&&s.landed&&s.position[1]>176&&s.hitCount===0)
 const tested=await page.evaluate(()=>{
   const origin=pilot.pos.clone().set(-153.32,178.2,165.49),up=pilot.pos.clone().set(0,1,0)
   const hit=pilot.blocks.ray(origin,up,5)
   if(!hit)return []
   const damaged=pilot.breakAt(hit.point,.7,up)
   const retained=!!pilot.blocks.ray(origin,up,5)
   pilot.breakAt(hit.point,10,up)
   return [hit.distance,hit.normal.toArray(),damaged,retained,!!pilot.blocks.ray(origin,up,5)]
 })
 console.log('Truss',tested)
 assert(tested[0]>3&&tested[0]<4&&tested[1][1]<-.69&&tested[2]>0&&tested[3]&&!tested[4])
 assert.deepEqual(errors,[])
 console.log('RUNWAY OK')
}finally{await browser.close()}
