import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out='test/v17'
mkdirSync(out,{recursive:true})
const page=await newGamePage(browser,{viewport:{width:1440,height:864}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const shot=async n=>page.screenshot({path:out+'/'+n+'.jpg',quality:94})
const press=k=>page.keyboard.press(k)
try{
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:12000})
 const runs=await page.evaluate(()=>{
   const results=[]
   for(let suit=0;suit<27;suit++){
     const fps=[20,30,60][suit%3],p=pilot
     p.setSuit(suit)
     document.getElementById('start').click()
     const start=p.state()
     if(!start.launchAssist||!start.landed||start.flying||start.position[1]<170||!start.dusk)throw Error('Missing deck start for suit '+suit)
     p.keys.add('KeyW');p.keys.add('ShiftLeft')
     let lift=0,hidden=0
     for(let f=0;f<fps*3.9;f++){
       p.step(1/fps)
       if(!lift&&p.state().flying)lift=(f+1)/fps
       if(!p.hero.root.visible)hidden++
     }
     const s=p.state()
     // Keep the 3.9 s checkpoint and fly past the mouth even in the heaviest suit.
     for(let f=0;f<fps*1.1;f++){
       p.step(1/fps)
       if(!p.hero.root.visible)hidden++
     }
     const exit=p.state()
     results.push([s.suit,fps,lift,s.position[1],s.position[2],exit.hitCount,hidden,exit.position[2],exit.flying])
     p.pause();p.menu()
   }
   return results
 })
 assert.equal(runs.length,27)
 console.table(runs)
 runs.forEach(([suit,fps,lift,y,z,hits,hidden,exitZ,flying],i)=>{
    assert(suit===i&&y>177&&hits===0&&hidden===0)
    // Comet covers the same 32 m on foot at 75% sprint speed, then
    // accelerates faster in air. Keep a separate takeoff window for it.
    if(suit===20)assert(lift>3.5&&lift<3.68&&z<114&&exitZ<0)
    else assert(lift>2.3&&lift<3.1&&z<88)
    assert(flying&&exitZ<16.5,'Suit '+i+' failed to leave the tunnel')
 })
 await page.goto(pathToFileURL(resolve('dist/AEGIS.html')).href)
 await page.waitForSelector('#start:enabled')
 for(const [width,height] of [[1920,1080],[1366,768],[1280,720],[1024,768],[900,540],[390,844]]){
   await page.setViewportSize({width,height})
   await page.waitForTimeout(170)
   const errors=await page.evaluate(()=>{
      const flaws=[]
      if(document.getElementById('runway'))flaws.push('Obsolete launch button')
      for(const id of ['start','patrol','course','assemble','zoom','gallery','lightMode','sound','full','help']){
         const b=document.getElementById(id)
         const r=b.getBoundingClientRect()
         if(!r.width||!r.height){flaws.push(id+' hidden');continue}
         if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)flaws.push(id+' cropped')
         if(!b.contains(document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5)))flaws.push(id+' obstructed')
      }
      return flaws
   })
   console.log(width,height,errors)
   await shot('menu-'+width)
   assert.deepEqual(errors,[])
   for(const id of ['next','prev'])assert(!await page.locator('#'+id).isVisible())
   await page.click('#gallery')
   for(const id of ['next','prev','gallery'])assert(await page.locator('#'+id).isVisible())
   await page.click('#gallery')
 }
 await page.setViewportSize({width:1280,height:720})
 const onDeck=async()=>{
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Run to launch')&&Number(document.querySelector('#alt').textContent)>170&&document.querySelector('#stance').textContent==='GROUND')
   assert.equal(await page.locator('#towerBeacon,#towerRange').count(),0)
 }
 await page.locator('#start').click()
 await onDeck()
 await page.keyboard.down('w');await page.keyboard.down('Shift')
 await page.waitForFunction(()=>document.querySelector('#status').textContent==='Airborne')
 await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)>220)
 await shot('real-launch')
 await page.keyboard.up('w');await page.keyboard.up('Shift')
 await page.waitForFunction(()=>document.querySelector('#stance').textContent==='HOVER')
 await press('Home')
 await onDeck()
 await press('p');await page.waitForSelector('#hangar:visible')
 await page.locator('#hangar').click()
 await page.waitForSelector('#start:visible')
 assert.deepEqual(errors,[])
 console.log('FLEET OK',runs.length,'suits')
}finally{await browser.close()}
