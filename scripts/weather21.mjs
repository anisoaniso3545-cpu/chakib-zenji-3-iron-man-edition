// Run from the game root: node test/weather21.mjs [local diagnostic HTML] [optional shots directory]
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,
  executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
  args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out=process.argv[3]
if(out)mkdirSync(out,{recursive:true})
const errors=[]
try{
  const page=await newGamePage(browser,{viewport:{width:1440,height:864}})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,1250))}})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,1250))})
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  await page.goto(pathToFileURL(resolve(process.argv[2]||'test/diagnostics.html')).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:35000})
  const step=n=>page.evaluate(n=>{while(n-->0)pilot.step(1/30);return pilot.view.weather.state},n)
  const screen=async(name)=>{if(out)await page.screenshot({path:join(out,name+'.jpg'),quality:95})}
  await step(18)
  await page.locator('#start').click()
  assert.equal((await step(2)).mode,'auto')
  // Free flight opens on the deck at sunset. Compare weather in daylight first.
  if(await page.evaluate(()=>pilot.view.dusk)) {await page.keyboard.press('n');await step(1)}
  assert.equal(await page.evaluate(()=>pilot.view.dusk),false)
  const numbers=[]
  for(const key of ['clear','cloudy','rain','mist']){
    await page.evaluate(key=>pilot.view.weather.set(key,true),key)
    const w=await step(3)
    await screen(key+'-play')
    const readings=await page.evaluate(()=>{
      const v=pilot.view,s=v.scene,climate=s.userData.climate
      return {storm:climate.storm.value,mist:climate.mist.value,rain:climate.rain.value,wet:climate.wetness.value,
        sun:s.children.find(o=>o.isDirectionalLight&&o.castShadow).intensity,
        density:s.fog.density,reflected:s.environmentIntensity}
    })
    numbers.push(readings)
    if(!out)continue
    for(const [name,x,y,z,atX,atY,atZ] of [
        ['river',32,77,115,31,81,-192],['over',190,214,124,-54,109,-324],
        ['high',9,164,-267,-116,136,-326],['street',0,1.92,322,24,7.3,287],
        ['water',66,4,0,-134,23,-80],['tower',-40,236,295,-157,166,110],
        ['tunnel',-156,178.3,162,-156,178,42],['riverbank',-154,3,226,-163,8,66]
    ]){
      const jpg=await page.evaluate(([x,y,z,atX,atY,atZ])=>{
        const p=pilot,v=p.view,c=v.camera
        c.position.set(x,y,z);c.lookAt(atX,atY,atZ);c.fov=57;c.updateProjectionMatrix();c.updateMatrixWorld()
        p.hero.root.visible=false;v.render(p.state().time,c.position,.02,0)
        const result=v.renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
        p.hero.root.visible=true
        return result
      },[x,y,z,atX,atY,atZ])
      writeFileSync(join(out,key+'-'+name+'.jpg'),Buffer.from(jpg,'base64'))
    }
    await step(3)
    await page.keyboard.press('n');await step(1)
    await screen(key+'-evening')
    await page.keyboard.press('n');await step(1)
  }
  console.log(numbers)
  const [fair,cloud,rain,fog]=numbers
  assert(cloud.storm>fair.storm&&rain.storm>cloud.storm)
  assert(rain.sun<cloud.sun&&cloud.sun<fair.sun)
  assert(rain.rain===1&&rain.wet===1&&fair.wet<.1)
  assert(fog.density>rain.density&&rain.density>fair.density)
  // The keyboard and menu share one setting. Only live changes fade in.
  await page.keyboard.press('o')
  const beforePause=await step(1)
  assert.equal(beforePause.mode,'auto')
  await page.keyboard.press('p')
  const paused=await step(3)
  assert.equal(paused.elapsed,beforePause.elapsed)
  assert.equal(await page.evaluate(()=>pilot.state().mode),'pause')
  await page.locator('#weatherMode').click()
  assert.equal((await step(2)).mode,'clear')
  await page.keyboard.press('o')
  assert.equal((await step(1)).storm,.74)
  assert.equal(await page.locator('#weatherMode').getAttribute('data-weather'),'cloudy')
  await page.keyboard.press('p')
  await page.keyboard.press('o')
  const mid=await step(31)
  assert(mid.rain>.3&&mid.rain<.7&&mid.mode==='rain')
  assert.equal((await step(34)).rain,1)
  await page.keyboard.press('n')
  assert(await page.evaluate(()=>pilot.view.dusk))
  assert.equal((await step(1)).rain,1)
  await page.keyboard.press('n')
  // Render the exact same scene with and without rain geometry, holding the
  // lighting fixed. A rooftop hit must let rain in. Reset seals it again.
  const tests=await page.evaluate(()=>{
    const p=pilot,v=p.view,c=v.camera
    const rain=['Weather / Rain streaks','Weather / Surface ripples'].map(k=>v.scene.getObjectByName(k))
    const fb=document.createElement('canvas'),src=v.renderer.domElement
    fb.width=src.width;fb.height=src.height
    const ctx=fb.getContext('2d',{willReadFrequently:true})
    const t=p.state().time
    const counts=[]
    function diff(x,y,z,dx,dy,dz){
      c.position.set(x,y,z);c.lookAt(x+dx,y+dy,z+dz)
      c.fov=54;c.updateProjectionMatrix();c.updateMatrixWorld()
      function render(visible){
        for(const m of rain)m.material.visible=visible
        v.render(t,c.position)
        ctx.drawImage(src,0,0)
        return ctx.getImageData(0,0,fb.width,fb.height).data
      }
      const a=render(false),b=render(true)
      let n=0
      for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>4||Math.abs(a[i+1]-b[i+1])>4)n++
      counts.push(v.weather.state.shelterFrames)
      return n
    }
    const field=diff(0,1.9,321,24,5.4,-35)
    const deck=()=>diff(-156,181,96,0,1,-.06)
    const tunnel=deck()
    const o=p.pos.clone().set(-156,181,96),axis=o.clone().set(0,1,0)
    const hit=p.blocks.ray(o,axis,30)
    if(!hit)throw Error('Missing roof')
    const damage=p.blocks.damage(hit.point,7.2,axis,hit)
    for(let i=0;i<118;i++)p.blocks.update(1/30)
    const breach=deck()
    p.blocks.reset()
    const seal=deck()
    return {field,tunnel,damage,breach,seal,counts}
  })
  console.log('Rain coverage',tests)
  assert(tests.field>350&&tests.tunnel<tests.field*.02)
  assert(tests.damage>0&&tests.breach>tests.tunnel+50&&tests.seal===tests.tunnel)
  assert(tests.counts.every((count,i)=>!i||count>tests.counts[i-1]))
  const cycle=await page.evaluate(()=>{
    const p=pilot,w=p.view.weather,begin=w.state.elapsed
    let storm=0,rain=0,mist=0,dry=0,maxChange=0,wetAfter=false
    w.set('auto',true)
    let previous=w.state
    for(let i=1;i<=185*10;i++){
      w.update(p.state().time+i/10)
      const cur=w.state
      if(cur.storm>.7&&cur.rain<.1)storm++
      if(cur.rain>.9)rain++
      if(cur.mist>.8)mist++
      if(cur.storm<.03&&cur.rain<.01)dry++
      if(cur.rain<.05&&cur.wetness>.4)wetAfter=true
      for(const k of ['storm','rain','mist','wetness'])maxChange=Math.max(maxChange,Math.abs(cur[k]-previous[k]))
      previous=cur
    }
    return {storm,rain,mist,dry,maxChange,wetAfter,elapsed:w.state.elapsed-begin}
  })
  console.log('Weather cycle',cycle)
  assert(cycle.storm>95&&cycle.rain>200&&cycle.mist>100&&cycle.dry>130&&cycle.wetAfter)
  assert(cycle.maxChange<.01&&Math.abs(cycle.elapsed-185)<.01)
  assert.deepEqual(errors,[])
  console.log('WEATHER OK | automatic cycle, keyboard and pause menu, daylight and sunset, damage and reset')
}finally{await browser.close()}
