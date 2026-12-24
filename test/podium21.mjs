import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {strict as assert} from 'node:assert'
import {existsSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'

const file=resolve(process.argv[2]||'test/diagnostics.html')
const folder=process.argv[3]
if(folder)mkdirSync(folder,{recursive:true})
const executablePath=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await newGamePage(browser,{viewport:{width:1600,height:900},reducedMotion:'no-preference'})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  const shot=async n=>{if(folder)await page.screenshot({path:join(folder,n+'.jpg'),quality:95})}
  const tick=async n=>page.evaluate(n=>{
    while(n-->0)pilot.step(1/30)
    const p=pilot,b=p.bay,r=b.scene
    const lift=r.getObjectByName('Turntable'),dial=r.getObjectByName('Azimuth marks')
    const center=p.hero.root.position.clone()
    center.y+=1.02;center.project(p.view.camera)
    return {suit:p.state().suit,visible:b.visibleCount,overview:b.isOverview,
      height:lift.position.y,base:p.hero.root.position.y,angle:dial.rotation.y,
      tint:r.getObjectByName('Optical sweep').material.uniforms.hue.value.toArray(),
      scanning:r.getObjectByName('Optical sweep').visible,
      ndc:center.toArray(),heroYaw:p.hero.root.rotation.y}
  },n)
  const press=k=>page.keyboard.press(k)
  const waitImages=async()=>page.evaluate(()=>document.fonts.ready)
  await page.goto(pathToFileURL(file).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:35000})
  await waitImages()
  const home=await tick(24)
  await shot('home')
  await press('g');await tick(11);await shot('enter')
  const gallery=await tick(18)
  await shot('hangar')
  await press('ArrowRight')
  const half=await tick(10)
  await shot('scan')
  const done=await tick(21)
  await shot('vector')
  console.log({home,gallery,half,done})
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  }
  const layouts=[]
  for(const [w,h] of [[1720,720],[1600,900],[1920,1080],[1280,720],[1024,768],[900,540],[800,600],[900,800],[768,1024],[390,844],[375,667],[320,568],[844,390],[640,360]]){
    await resize(w,h)
    const state=await tick(4)
    if(folder)await shot('case-'+w+'-'+h)
    const check=await page.evaluate(()=>{
      const camera=pilot.view.camera,b=pilot.bay,missed=[],blocked=[],bounds=[]
      for(let i=0;i<27;i++){
        const pos=b.screen(i,camera)
        if(b.pick(pos.x,pos.y,camera)!==i)missed.push(i)
        const plate=b.scene.getObjectByName('Bay '+String(i+1).padStart(2,'0'))
        const point=plate.getWorldPosition(pilot.pos.clone()).project(camera)
        const x=(1+point.x)*innerWidth/2,y=(1-point.y)*innerHeight/2
        if(b.pick(x,y,camera)!==i)missed.push('badge '+i)
        if(document.elementFromPoint(x,y)?.id!=='inspect')blocked.push('badge '+i)
        const el=document.elementFromPoint(pos.x,pos.y)
        if(el?.id!=='inspect')blocked.push([i,el?.id])
        bounds.push([pos.x/innerWidth,pos.y/innerHeight])
      }
      const buttons=[]
      for(const id of ['next','prev','gallery','equipArmor','help','stats','lightMode','weatherMode','sound','full']){
        const el=document.getElementById(id)
        const rect=el.getBoundingClientRect()
        if(!rect.width||rect.x<0||rect.y<0||rect.right>innerWidth||rect.bottom>innerHeight||
          !el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)))buttons.push(id)
      }
      return {missed,blocked,buttons,min:Math.min(...bounds.map(p=>p[1])),max:Math.max(...bounds.map(p=>p[1]))}
    })
    layouts.push({w,h,ndc:state.ndc,check})
    console.log(w,h,JSON.stringify(check))
  }
  await resize(1600,900)
  const before=await tick(3)
  await page.mouse.move(800,353);await page.mouse.down();await page.mouse.move(870,360);await page.mouse.up()
  const after=await tick(1)
  assert(after.overview&&after.suit===before.suit&&Math.abs(after.heroYaw-before.heroYaw)>.65)
  await page.mouse.move(870,360);await page.mouse.down();await page.mouse.move(800,353);await page.mouse.up()
  for(const index of [12,2,9,17,18,19,20,21,22,23,24,0]){
    const pos=await page.evaluate(i=>pilot.bay.screen(i,pilot.view.camera),index)
    await page.mouse.click(pos.x,pos.y)
    const result=await tick(25)
    await shot('choice-'+index)
    assert.equal(result.suit,index)
    assert(result.overview)
  }
  const current=await page.evaluate(()=>pilot.bay.screen(0,pilot.view.camera))
  await page.mouse.dblclick(current.x,current.y)
  assert((await tick(1)).overview,'repeated click on the showcase closed the gallery')
  await page.click('#equipArmor')
  const finish=await tick(30)
  await shot('return')
  assert.equal(finish.visible,1)
  assert(!finish.overview)
  await page.emulateMedia({reducedMotion:'reduce'})
  await press('g');await tick(2);await press('ArrowRight')
  const reduced=await tick(2)
  assert(!reduced.scanning&&reduced.overview&&reduced.suit===1)
  const palette=new Set()
  for(let n=0;n<27;n++){
    await press('ArrowRight')
    const shown=await tick(1)
    assert.equal(shown.suit,(n+2)%27)
    assert(shown.tint.every(Number.isFinite)&&!shown.scanning)
    palette.add(shown.tint.join(','))
  }
  assert.equal(palette.size,27)
  // Revisit every loaded suit once. Repeating the selection must reuse
  // meshes and nameplate textures already uploaded to WebGL.
  const tour=await page.evaluate(()=>{
    const p=pilot,before=p.state().mem
    for(let n=0;n<27;n++){
      p.setSuit(n)
      p.step(1/30)
    }
    p.setSuit(1)
    p.step(1/30)
    return {before,after:p.state().mem}
  })
  console.log('Warm gallery',tour)
  for(const key of ['geometries','textures']){
    assert(tour.before[key]>0&&tour.after[key]<=tour.before[key],'Repeated tour allocated extra '+key)
  }
  await press('Enter')
  assert.equal((await tick(1)).visible,1)
  assert.deepEqual(errors,[])
  assert.equal(home.visible,1)
  assert.equal(gallery.visible,27)
  assert.equal(half.suit,1)
  assert(half.scanning&&!done.scanning)
  assert.notDeepEqual(done.tint,gallery.tint)
  assert(Math.abs(done.angle-gallery.angle)>.75)
  assert(half.height<done.height-.08)
  assert(Math.abs(half.base-half.height-.028)<.00001)
  for(const {w,h,ndc,check} of layouts){
    assert(Math.abs(ndc[0])<.001&&Math.abs(ndc[1])<.65)
    assert.deepEqual([check.missed,check.blocked,check.buttons],[[],[],[]],w+'x'+h)
  }
  console.log('PODIUM OK',layouts.length,'layouts, 27 suits and nameplates, lift, scanner, 27 colors and repeated selection')
}finally{await browser.close()}
