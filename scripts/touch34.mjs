// Run from the game root after building diagnostics. Exercise touch at the
// Chromium input boundary, without forging keyboard or DOM pointer events.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'

const file=resolve(process.argv[2]||'test/diagnostics.html')
const out=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34','touch')
mkdirSync(out,{recursive:true})
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const report={sha:createHash('sha256').update(readFileSync(file)).digest('hex'),start:new Date().toISOString(),screens:[],layouts:[],checks:[],errors:[],ok:false}
const save=()=>writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2))
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
try{
 report.chrome=browser.version()
 const page=await newGamePage(browser,{viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 page.setDefaultTimeout(7500)
 page.on('pageerror',err=>report.errors.push(err.stack||String(err)))
 page.on('crash',()=>report.errors.push('Page crashed'))
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_|WebGL.*CONTEXT_LOST|GPU process.*crash|Error creating WebGL|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,1200))})
 const cdp=await page.context().newCDPSession(page)
 const finger=(id,x,y)=>({id,x:Math.round(x),y:Math.round(y),radiusX:4,radiusY:4})
 const event=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const start=(...points)=>event('touchStart',...points)
 const move=(...points)=>event('touchMove',...points)
 const lift=()=>event('touchEnd')
 const cancel=()=>event('touchCancel')
 const tick=(n=1)=>page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30)},n)
 const state=()=>page.evaluate(()=>{
   const {mode,suit,yaw,pitch,launchAssist,flying,speed}=pilot.state()
   const {forward,side,enabled}=pilot.touch
   return {mode,suit,yaw,pitch,launchAssist,flying,speed,forward,side,enabled,keys:[...pilot.keys],riding:!!pilot.pier.riding}
 })
 const check=async name=>{
   const s=await state()
   report.checks.push({name,...s})
   save()
   return s
 }
 const neutral=async name=>{
   const s=await check(name)
   assert.deepEqual(s.keys,[],name+' held keys')
   assert.equal(Math.abs(s.forward)+Math.abs(s.side),0,name+' analog')
   assert.equal(await page.locator('#touch33 .held,#stick33:not([hidden])').count(),0,name+' held controls')
 }
 const control=action=>'#touch33 [data-touch="'+action+'"]:visible'
 const tap=async selector=>{
   const button=page.locator(selector)
   if(!selector.startsWith('#touch33')&&!selector.startsWith('#ride'))return button.tap()
   await button.waitFor({state:'visible'})
   const b=await button.boundingBox()
   assert(b,selector)
   const x=b.x+b.width/2,y=b.y+b.height/2
   assert(await button.evaluate((el,[x,y])=>el.contains(document.elementFromPoint(x,y)),[x,y]),selector+' obscured')
   await page.touchscreen.tap(x,y)
 }
 const target=async(action,id=1)=>{
   const b=await page.locator(control(action)).boundingBox()
   assert(b,action+' not found')
   return finger(id,b.x+b.width/2,b.y+b.height/2)
 }
 const waitFrame=()=>page.evaluate(()=>new Promise(requestAnimationFrame))
 const size=async(width,height)=>{
   await page.setViewportSize({width,height})
   await waitFrame()
   await tick()
 }
 const shot=async name=>{
   await waitFrame()
   await page.screenshot({path:join(out,name+'.png'),timeout:15000})
   report.screens.push(name+'.png')
 }
 const layout=async(name,required)=>{
   const data=await page.evaluate(required=>{
     const buttons=[...document.querySelectorAll('#menu button,#touch33 button,#ride')].filter(el=>el.offsetWidth&&el.offsetHeight)
     const ids=buttons.map(b=>b.id||b.dataset.touch)
     const failed=required.filter(id=>!ids.includes(id))
     for(const b of buttons){
       const r=b.getBoundingClientRect()
       const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
       if(!b.contains(hit)||r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)
         failed.push([b.id||b.dataset.touch,r.toJSON(),hit?.outerHTML.slice(0,60)])
     }
     return {w:innerWidth,h:innerHeight,ids,failed}
   },required)
   report.layouts.push({name,...data});save()
   assert.deepEqual(data.failed,[],name+' layout '+data.w+'x'+data.h)
 }
 const menu=['start','patrol','course','invasion','pier','gallery','settingsOpen','help','assemble','zoom']
 const inGame=['Pause','Fire','Laser','Space','KeyC','ShiftLeft','@skills','@moves','KeyK','KeyJ']
 await page.goto(pathToFileURL(file).href+'#capture',{timeout:90000})
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:90000})
 await page.evaluate(()=>document.fonts.ready)
 assert(await page.evaluate(()=>!!pilot.touch?.enabled),'Rebuild diagnostics with touch33 in pilot')
 for(const [w,h] of [[320,568],[390,844],[768,1024],[568,320],[667,375],[844,390]]){
   await size(w,h)
   await layout('menu',menu)
   if(w===390||w===844)await shot('menu-'+w)
 }
 const inset=async insets=>{
   await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
   await waitFrame()
 }
 await inset({left:44,right:44,top:0,bottom:21})
 await layout('landscape cutout',menu)
 await inset({})
 await tap('#help')
 assert(await page.locator('#touchHelp33').isVisible())
 await tap('#touchHelp33 button[value="close"]')
 await tap('#gallery')
 await tick()
 await layout('hangar',['next','prev','equipArmor','gallery'])
 const suit=(await state()).suit
 await tap('#next')
 await tick()
 assert.notEqual((await check('next armor')).suit,suit)
 await tap('#prev')
 await tap('#equipArmor')
 await tap('#start')
 await tick()
 await layout('flight',inGame)
 assert((await check('tower')).launchAssist)
 const stick=finger(1,151,284),up=finger(1,151,190)
 await start(stick);await move(up)
 await waitFrame()
 const s=await check('stick launch')
 assert(s.forward>.95&&s.keys.includes('KeyW')&&s.keys.includes('ShiftLeft'))
 await tick(16)
 assert((await check('airborne')).flying)
 const eye=finger(2,495,160),turn=finger(2,557,194)
 await start(up,eye);await move(up,turn);await waitFrame()
 const fire=await target('Fire',3)
 await start(up,turn,fire)
 await tick()
 const t=await check('three fingers')
 assert(t.forward>.95&&Math.abs(t.yaw-s.yaw)>.04&&Math.abs(t.pitch-s.pitch)>.02)
 assert(await page.locator('#pulse.hot').count())
 await shot('flight-844')
 await cancel();await tick()
 await neutral('touchcancel')
 await start(stick);await move(up)
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
 await neutral('lost focus')
 await cancel()
 assert.equal((await state()).mode,'pause')
 await waitFrame()
 await tap('#start')
 await waitFrame()
 await page.waitForSelector('body[data-mode=play] #touch33')
 assert.equal((await state()).mode,'play')
 assert.equal(await page.locator('#pulse.hot').count(),0)
 const beam=await target('Laser')
 await start(beam);await move(finger(1,beam.x-49,beam.y-27));await tick()
 assert(await page.locator('#laser.hot').count())
 assert(Math.abs((await check('drag on beam')).yaw-t.yaw)>.02)
 await lift();await tick()
 assert.equal(await page.locator('#laser.hot').count(),0)
 await tap(control('@skills'))
 const skills=['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','KeyQ','KeyX']
 await layout('skills',skills)
 await shot('skills-844')
 for(const key of skills){
   await start(await target(key))
   assert((await check(key)).keys.includes(key),key)
   await lift()
 }
 await neutral('skills released')
 await tap(control('@main'))
 await tap(control('@moves'))
 await layout('moves',['KeyU','KeyV','KeyZ','KeyB','KeyE','KeyF','AltLeft','@tactics'])
 await tap(control('@tactics'))
 await layout('tactics',['KeyT','KeyJ','KeyK','Tab','KeyL','KeyI','KeyG'])
 await tap(control('@main'))
 await start(stick);await move(finger(1,241,284));await waitFrame()
 assert((await check('right strafe')).side>.95)
 await size(390,844)
 await neutral('orientation')
 await cancel()
 await layout('portrait',inGame)
 await shot('flight-390')
 await start(finger(1,76,632))
 await move(finger(1,72,546))
 await start(finger(1,72,546),await target('Pause',2))
 await lift()
 assert.equal((await state()).mode,'pause')
 await neutral('paused')
 await layout('pause',['start','pauseSettings','hangar','restart','meridian'])
 await tap('#start')
 assert.equal((await state()).mode,'play')
 await tap(control('Pause'))
 await tap('#hangar')
 await size(844,390)
 for(const id of ['pier','patrol','course','invasion']){
   await tap('#'+id);await tick(2)
   assert.equal((await check(id)).mode,'play')
   await layout(id,inGame)
   if(id==='pier'){
     await tap('#ride > span:last-child');await tick()
     assert((await check('board')).riding)
     await tap('#ride > span:last-child');await tick()
     assert(!(await check('leave ride')).riding)
   }
   for(const action of ['Space','KeyC','KeyJ','KeyK']){
     await start(await target(action))
     assert((await state()).keys.includes(action),id+' / '+action)
     await lift()
   }
   if(id==='invasion'){
     await page.evaluate(()=>{pilot.step(.1);if(!pilot.invasion.stats().phone||pilot.invasion.stats().capacity>14)throw Error('touch budget')})
     await tick(8)
     await shot('invasion-844')
     await page.evaluate(()=>{
       const inv=pilot.invasion
       const hit=t=>inv.damage(t.pos.clone().setY(t.pos.y+t.height*.8),110,null,{unit:t})
       inv.towers.slice(0,6).forEach(hit)
       hit(inv.towers[6])
       pilot.step(.1)
       const stats=inv.stats(),title=document.querySelector('.iv33-title')
       if(stats.units>14||stats.inbound!==3||stats.core!==660||title.querySelector('b').textContent!=='0 / 3')throw Error('touch second phase')
       if(title.querySelectorAll('i:not([hidden])').length!==3)throw Error('touch relay bars')
     })
     await shot('relays-844')
     await size(390,844)
     await layout('invasion portrait',inGame)
     await shot('invasion-390')
     await inset({top:47,bottom:34,left:0,right:0})
     await layout('portrait cutout',inGame)
     const pauseRect=await page.locator(control('Pause')).boundingBox()
     assert(pauseRect.y>=46,'safe area not applied')
     await inset({})
     await size(844,390)
   }
   await tap(control('Pause'))
   await tap('#hangar')
   await tick()
   await neutral(id+' reset')
 }
 await tap('#start');await tick()
 await tap(control('Pause'))
 await tap('#meridian');await tick(4)
 assert(await page.evaluate(()=>pilot.deckFight.active&&pilot.state().landed))
 await layout('skyport',inGame)
 await shot('skyport-844')
 assert.deepEqual(report.errors,[])
 report.ok=true
 console.log('PASS touch34',report.layouts.length,'layouts',report.checks.length,'checks',out)
}catch(err){
 report.failure=err.stack
 throw err
}finally{
 save()
 await browser.close()
}
