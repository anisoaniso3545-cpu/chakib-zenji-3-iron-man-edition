// node test/tunnel20.mjs [diagnostic HTML] [optional screenshot directory]
// Exercise the same keyboard path as the release, with a deterministic clock.
import {strict as assert} from 'node:assert'
import {existsSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {runway as deck} from '../src/runway.js'

const browser=await chromium.launch({headless:true,
  executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
  args:['--enable-webgl','--enable-unsafe-swiftshader']})
const errors=[]
try{
  const page=await newGamePage(browser,{viewport:{width:1280,height:768}})
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(m.text()))errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  const press=k=>page.keyboard.press(k)
  const shot=async label=>{
    if(!process.argv[3])return
    mkdirSync(process.argv[3],{recursive:true})
    await page.screenshot({path:resolve(process.argv[3],label+'.jpg'),quality:94})
  }
  const step=(frames=1)=>page.evaluate(n=>{
    while(n-->0)pilot.step(1/30)
    return pilot.state()
  },frames)
  const hold=async(keys,n)=>{
    for(const k of keys)await page.keyboard.down(k)
    const s=await step(n)
    for(const k of keys)await page.keyboard.up(k)
    return s
  }
  const onPad=s=>{
    assert(s.landed&&!s.flying&&s.launchAssist)
    assert(Math.abs(s.position[1]-deck.top-.17)<.05)
    assert(Math.abs(s.position[0]-deck.x)<4.4)
    assert(s.position[2]>deck.lift&&s.position[2]<deck.apron)
  }
  const noBeacon=async()=>assert.equal(await page.locator('#towerBeacon,#towerRange').count(),0)
  const atStart=s=>{
    onPad(s)
    assert.equal(s.position[0],deck.x)
    assert.equal(s.position[2],deck.spawnZ)
  }
  await page.goto(pathToFileURL(resolve(process.argv[2]||'test/diagnostics.html')).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:30000})
  await step(8)
  assert.equal(await page.locator('#runway').count(),0)
  assert.doesNotMatch(await page.locator('body').textContent(),/sky launch/i)
  await press('h')
  await page.locator('#manualTab1').click()
  assert.match(await page.locator('#reference').textContent(),/I \/ Home.*Aegis Tower.*W \+ Shift.*tunnel/i)
  assert.doesNotMatch(await page.locator('#reference').textContent(),/A marker|tower beacon/i)
  await shot('flight-controls')
  await press('h')
  await press('i')
  assert.equal((await step()).mode,'home')
  await page.locator('#start').click()
  let s=await step(5)
  atStart(s)
  assert(s.dusk)
  await noBeacon()
  assert.match(await page.locator('#status').textContent(),/W \+ Shift.*launch/i)
  await shot('tunnel-start')
  s=await hold(['w','Shift'],173)
  assert(s.flying&&!s.launchAssist&&s.position[2]<deck.exit-5&&s.speed>95&&s.hitCount===0)
  // The old marker was hidden for three seconds after takeoff.
  s=await step(45)
  await noBeacon()
  assert.doesNotMatch(await page.locator('#status').textContent(),/tower|launch|W \+ Shift/i)
  await shot('free-flight')
  await press('p');await page.click('#start')
  assert.deepEqual((await step(0)).position,s.position,'Resume restarted the flight')
  await press('p');await page.click('#hangar')

  // Practice still starts on the daytime street. No arrow is needed there,
  // whether the tower is beyond the edge of the screen or in full view.
  await press('h');await page.click('#practice')
  s=await step(5)
  assert(s.landed&&!s.launchAssist&&!s.dusk&&s.position[2]===320)
  await noBeacon()
  await shot('street')
  await page.evaluate(d=>{
    pilot.pos.set(d.x+38,d.top+18,d.apron+92)
    pilot.look(Math.atan2(38,101),-.15)
    pilot.setFly(true)
  },deck)
  await step(3)
  await noBeacon()
  await shot('approach')

  // Place the pilot above the pad, deliberately off-center and looking down.
  // From here, land, leave, turn, fly through to the pad, land and relaunch
  // with no further changes to position, flight flags or velocity.
  await page.evaluate(d=>{
    pilot.pos.set(d.x+2.8,d.top+15,d.apron-9)
    pilot.look(-.19,-.4)
    pilot.setFly(true)
  },deck)
  await step(3)
  s=await hold(['c'],29)
  onPad(s)
  assert(!s.dusk,'Flying to the tower changed time of day')
  await noBeacon()
  await shot('landing')
  s=await hold(['w','Shift'],173)
  assert(s.flying&&s.position[2]<deck.exit-5&&s.speed>95&&s.hitCount===0,JSON.stringify(s.position))
  assert(Math.abs(s.position[0]-deck.x)<.12,'Straight takeoff missed the centerline')
  await shot('first-exit')
  await page.evaluate(()=>pilot.look(Math.PI,-.018))
  await page.keyboard.down('w')
  const inbound=await page.evaluate(z=>{
    let n=0,hidden=0
    while(pilot.pos.z<z&&n++<235){
      pilot.step(1/30)
      if(!pilot.hero.root.visible)hidden++
    }
    return {n,hidden,position:pilot.pos.toArray()}
  },deck.end+2)
  await page.keyboard.up('w')
  console.log('Inbound',inbound)
  assert(inbound.position[2]>=deck.end+2&&inbound.hidden===0)
  await step(19)
  await page.evaluate(()=>pilot.look(0,0))
  s=await hold(['c'],22)
  onPad(s)
  s=await hold(['w','Shift'],177)
  assert(s.flying&&s.position[2]<deck.exit&&s.hitCount===0)
  const before=await page.evaluate(()=>pilot.stats.read())
  await press('i')
  s=await step(2)
  atStart(s)
  assert(s.dusk&&s.power<1,'Recall should not refill the battery')
  const after=await page.evaluate(()=>pilot.stats.read())
  assert.equal(after.run,before.run)
  assert.equal(after.flight,before.flight)
  await shot('tower-recall')
  await press('p');await press('Home')
  assert.equal((await step()).mode,'pause')
  await page.click('#hangar')

  // The shortcut must not cancel an encounter, heal damage or reset cooldowns.
  await page.click('#patrol')
  await step(36)
  await page.evaluate(()=>pilot.actions.hurt(14))
  await step(20)
  const patrol=await step()
  assert(patrol.combat.hp>0&&patrol.combat.hp<100)
  await press('Home')
  s=await step()
  atStart(s)
  assert.equal(s.combat.hp,patrol.combat.hp)
  assert(await page.evaluate(()=>pilot.actions.incidents.active))
  await press('r');assert.equal((await step()).position[2],320)
  await press('p');await page.click('#hangar')
  await page.click('#course')
  await step(5)
  // Establish a segment whose midpoint crosses the active ring. A teleport
  // must not count it as a pass or reset the timer.
  const gate=await page.evaluate(d=>{
    const p=pilot,c=p.course
    const prev=c.gates[0].clone().multiplyScalar(2).sub(p.pos.clone().set(d.x,d.top+1.22,d.spawnZ))
    c.update(0,prev,p.view.camera)
    return c.index
  },deck)
  await press('i');s=await step(2)
  atStart(s)
  assert.equal(await page.evaluate(()=>pilot.course.index),gate)
  assert.match(await page.locator('#race').textContent(),/1 \/ 17.*0\.2 s/)
  await noBeacon()
  await press('r');s=await step()
  assert(s.flying&&!s.launchAssist)
  await press('p');await page.click('#hangar')
  await press('h');await page.click('#practice')
  // A cut in a distant bay must disable the shortcut even with the spawn
  // floor intact. Refusal must not teleport the player back to the street.
  await press('Space');await step(18)
  assert(await page.evaluate(d=>pilot.breakAt(pilot.pos.clone().set(d.x,d.top,d.exit+20),5,pilot.pos.clone().set(0,-1,0)),deck)>0)
  const position=(await step()).position
  await press('i')
  s=await step(0)
  assert.deepEqual(s.position,position)
  assert(!s.launchAssist&&s.hitCount>0)
  assert.match(await page.locator('#status').textContent(),/damaged/)
  await step(32)
  await noBeacon()
  await press('p');await page.click('#restart')
  await step(2);await press('Home');s=await step(2)
  atStart(s)
  assert.equal(s.hitCount,0)
  assert.deepEqual(errors,[])
  console.log('TOWER ACCESS OK', {run:after.run,flight:after.flight})
}finally{await browser.close()}
