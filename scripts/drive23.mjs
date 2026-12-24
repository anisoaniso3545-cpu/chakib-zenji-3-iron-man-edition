// Compare the integrated flight controller, deployment, collision and patrol
// damage with identical controls. The real-time FPS comparison runs separately.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {suits} from '../src/suits.js'
import {existsSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const out=process.argv[2]
if(out)mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
 args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await newGamePage(browser,{viewport:{width:1440,height:864}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(m.text()))errors.push(m.text().slice(0,320))})
  page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
  await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
  const step=(n=1,dt=1/30)=>page.evaluate(([n,dt])=>{while(n-->0)pilot.step(dt);return pilot.state()},[n,dt])
  const down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k)
  const shot=async n=>{if(out)await page.screenshot({path:join(out,n+'.jpg'),quality:95})}
  const choose=async i=>{
    await page.evaluate(id=>{const p=pilot;if(p.state().mode!=='home')p.menu();p.setSuit(id,true)},i)
    assert.equal((await step(3)).suit,i)
  }
  await step(7)
  const flight=[]
  for(const id of [0,18,19,20]){
    const {title,boost,tip}=suits[id]
    await choose(id)
    await page.click('#zoom')
    await step(17)
    assert.equal(await page.locator('#driveInfo').isVisible(),!!tip)
    if(tip){
      assert.equal(await page.textContent('#driveInfo dd'),tip)
      const r=await page.locator('#driveInfo').boundingBox()
      assert(r.y>0&&r.y+r.height<864)
      await shot(title+'-inspect')
    }
    await page.click('#zoom')
    await page.evaluate(()=>{pilot.play(false,true,false,true);pilot.look(0,0)})
    await step(4)
    await down('w');const run=await step(16)
    await down('Shift');const sprint=await step(18)
    await up('Shift');await up('w')
    assert(run.landed&&sprint.landed)
    await page.evaluate(()=>{
      const p=pilot;p.reset();p.pos.set(32,278,488);p.setFly(true);p.look(0,-.085);p.vel.setScalar(0)
    })
    await step(16)
    await shot(title+'-hover')
    await down('w');await down('Shift')
    const entry=await step(6)
    const top=await step(39)
    const jets=await page.evaluate(()=>{
      const engines={}
      pilot.hero.root.traverseVisible(m=>{
        const name=m.material?.name
        if(name==='Ion plume'||name==='Comet turbine plume') engines[name]=(engines[name]||0)+1
      })
      return engines
    })
    assert.equal(jets['Comet turbine plume']||0,id===20?2:0)
    assert.equal(jets['Ion plume'],4)
    await shot(title+'-boost')
    await up('Shift')
    const glide=await step(18)
    assert.equal(glide.wingCarry,id===18)
    if(id===18){
      assert.equal(await page.textContent('#stance'),'GLIDE')
      const axis=await page.evaluate(()=>{
        const h=pilot.hero,up=pilot.pos.clone().set(0,1,0).transformDirection(h.pivot.matrixWorld)
        return up.dot(pilot.vel.clone().normalize())
      })
      console.log('Manta cruise alignment',axis)
      assert(axis>.97,'Wings must stay level when the pilot eases off boost')
      await shot(title+'-glide')
    }
    await up('w');const stop=await step(30)
    assert(stop.speed<1&&!stop.wingCarry)
    const row={title,run:run.speed,sprint:sprint.speed,after200ms:entry.speed/boost,top:top.speed,glide:glide.speed,stop:stop.speed}
    console.log(row);flight.push(row)
    assert(Math.abs(top.speed-boost)<.55,title)
  }
  const [titan,manta,citadel,comet]=flight
  assert(Math.abs(titan.sprint-12.6)<.01&&Math.abs(comet.sprint/titan.sprint-.75)<.001)
  assert(Math.abs(comet.run-5.4)<.02&&titan.run>6.85)
  assert(comet.after200ms>.78&&titan.after200ms<.57)
  assert(manta.glide>90&&titan.glide<39&&citadel.glide<32)
  for(const id of [0,19]){
    await choose(id)
    await page.click('#patrol');await step(8)
    await page.evaluate(()=>{
      const ai=pilot.actions.incidents,damage=ai.damage
      window.melee=[]
      ai.damage=function(...args){
        const dealt=damage.apply(this,args)
        if(args[3]==='punch')window.melee.push({raw:args[1],dealt})
        return dealt
      }
      window.restoreDamage=()=>{ai.damage=damage}
    })
    await page.keyboard.press('Tab');await down('j');await step(7)
    await shot(suits[id].title+'-strike');await up('j')
    const hits=await page.evaluate(()=>{window.restoreDamage();return window.melee})
    console.log(suits[id].title,'hits',hits)
    assert(hits.length&&hits[0].dealt>0)
    assert(Math.abs(hits[0].raw-24*suits[id].damage*(id===19?1.35:1))<.001)
    await page.keyboard.press('r')
    await page.evaluate(()=>pilot.actions.incidents.area(pilot.pos,28,600,null,'slam'))
    await step(38);await down('k');await step(16)
    const loss=await page.evaluate(()=>pilot.actions.hurt(100,pilot.pos.clone().set(0,0,1)))
    await up('k')
    console.log('Frontal guard',suits[id].title,loss)
    assert.equal(loss,id===19?9:18)
  }
  assert.equal(await page.evaluate(()=>pilot.view.renderer.getContext().getError()),0)
  assert.deepEqual(errors,[])
  console.log('DRIVE23 OK')
}finally{await browser.close()}
