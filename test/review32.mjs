// Run from the game root after building test/diagnostics.html.
// Only the browser's Gamepad API is stubbed. All input is sampled by the
// shipping poller through pilot.step, including while dialogs are visible.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'

const file=resolve('test/diagnostics.html')
const out=resolve('artifacts/v32/review')
mkdirSync(out,{recursive:true})
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const report={sha:createHash('sha256').update(readFileSync(file)).digest('hex'),start:new Date().toISOString(),screens:[],layouts:[],presets:[],devices:[],errors:[],warnings:[],ok:false}
const save=()=>writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2))
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
let page
try{
 report.chrome=browser.version()
 page=await newGamePage(browser,{viewport:{width:1920,height:1080}})
 page.on('pageerror',err=>report.errors.push(err.stack||String(err)))
 page.on('crash',()=>report.errors.push('Page crashed'))
 page.on('console',m=>{
   const text=m.text().slice(0,1200)
   if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_|WebGL.*CONTEXT_LOST|GPU process.*crash|Error creating WebGL|shader error/i.test(text))report.errors.push(text)
   else if(m.type()==='warning'&&report.warnings.length<100)report.warnings.push(text)
 })
 await page.addInitScript(()=>{
   let pad=null
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[null,pad,null,null]})
   const $=s=>document.querySelector(s)
   const step=(n=1)=>{for(let i=0;i<n;i++)pilot.step(1/30)}
   const hold=(ids=[],axes=[0,0,0,0],n=1)=>{
     pad.axes=axes
     pad.buttons.forEach((b,i)=>{b.pressed=ids.includes(i);b.value=Number(b.pressed)})
     step(n)
   }
   const tap=(...ids)=>{hold(ids);hold()}
   const connect=id=>{
     pad={index:1,id,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
     step()
   }
   const disconnect=()=>{pad=null;step()}
   const inspect=()=>{
     const {mode,launchAssist,flying,yaw,pitch,speed,position,suit}=pilot.state()
     return {mode,launchAssist,flying,yaw,pitch,speed,position,suit,keys:[...pilot.keys],
       focus:document.activeElement?.id,input:document.body.dataset.input,family:document.body.dataset.pad,
       label:pilot.pad.label,hint:$('#status').textContent,manual:$('#help kbd').textContent,
       pulse:$('#pulse').classList.contains('hot'),beam:$('#laser').classList.contains('hot'),
       prompts:[...document.querySelectorAll('#bottom .equip span')].map(e=>e.dataset.padLabel||e.textContent)}
   }
   window.review32={step,hold,tap,connect,disconnect,inspect}
   window.addEventListener('webglcontextlost',()=>console.error('WebGL CONTEXT_LOST'),true)
 })
 const tick=(n=1)=>page.evaluate(n=>review32.step(n),n)
 const snapshot=()=>page.evaluate(()=>review32.inspect())
 const options=()=>page.evaluate(()=>pilot.options.get())
 const click=id=>page.locator(id).click({timeout:5000})
 const shot=async name=>{
   await page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame)})
   await page.screenshot({path:join(out,name+'.png'),timeout:15000})
   report.screens.push(name+'.png')
 }
 async function ready(){
   await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:90000})
   report.gpu=await page.evaluate(()=>{
     if(!pilot.options||!pilot.pad)throw Error('Rebuild diagnostics with gamepad32 and settings32 before running review')
     const gl=pilot.view.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
     review32.step(6)
     return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
   })
 }
 await page.goto(pathToFileURL(file).href+'#capture')
 await ready()
 console.log('Chrome',report.chrome,report.gpu)
 report.initial=await options()
 assert.equal(report.initial.video.preset,'ultra')
 assert.equal(report.initial.video.resolution,100)
 assert.equal(report.initial.controls.enabled,true)
 assert.equal(await page.locator('#menu .brand').innerText().then(s=>s.trim().toUpperCase()),'AEGIS')
 for(const [width,height] of [[1920,1080],[1280,720],[844,390],[390,844]]){
   const size=width+'x'+height
   await page.setViewportSize({width,height})
   await page.evaluate(()=>new Promise(requestAnimationFrame))
   await tick(2)
   await shot('menu-'+size)
   await click('#settingsOpen')
   for(const tab of ['video','audio','controls']){
     await click('#s-tab-'+tab)
     await tick()
     const entry=await page.evaluate(tab=>{
       const $=s=>document.querySelector(s)
       const bounds=el=>{const {x,y,right,bottom,width,height}=el.getBoundingClientRect();return {x,y,right,bottom,width,height}}
       const panel=$('#s-'+tab),dlg=$('#settings32')
       const fields=[...panel.querySelectorAll('button,input,select')]
       const visible=el=>{const b=bounds(el);return b.width>0&&b.height>0&&b.x>=-1&&b.right<=innerWidth+1&&b.y>=-1&&b.bottom<=innerHeight+1}
       return {width:innerWidth,height:innerHeight,tab,open:dlg.open,active:$('#s-tab-'+tab).getAttribute('aria-selected'),
         bounds:bounds(dlg),panel:bounds(panel),scrollable:panel.scrollHeight>panel.clientHeight+1,
         overflow:panel.scrollWidth-panel.clientWidth,fields:fields.length,
         inaccessible:fields.filter(e=>{e.scrollIntoView({block:'nearest'});return !visible(e)}).map(e=>e.id||e.textContent),
         clipped:['#closeSettings','#s-tab-video','#s-tab-audio','#s-tab-controls','#s-done','#s-reset'].filter(s=>!visible($(s)))}
     },tab)
     report.layouts.push(entry)
     await page.evaluate(tab=>document.querySelector('#s-'+tab).scrollTop=0,tab)
     await shot(tab+'-'+size)
     assert(entry.open&&entry.active==='true'&&entry.fields>0,JSON.stringify(entry))
   }
   await page.keyboard.press('Escape')
   await page.waitForFunction(()=>!pilot.options.visible,null,{timeout:4000})
   console.log('Layout',size)
   save()
 }
 await page.setViewportSize({width:1280,height:720})
 await page.keyboard.press('Comma')
 await click('#s-tab-video')
 for(const preset of ['low','medium','high','ultra']){
   await click('[data-preset="'+preset+'"]')
   await tick(2)
   const video=(await options()).video
   const size=await page.evaluate(()=>[document.querySelector('#game').width,document.querySelector('#game').height])
   report.presets.push({preset,size,video})
   assert.equal(video.preset,preset)
   assert(size.every(v=>v>0))
 }
 assert(report.presets[0].size[0]<report.presets.at(-1).size[0])
 await click('[data-preset="medium"]')
 await page.selectOption('#opt-resolution','90')
 await click('#opt-meter')
 await click('#s-tab-audio')
 await page.locator('#opt-master').press('ArrowLeft')
 assert.equal((await options()).audio.master,.99)
 await click('#s-reset')
 assert.equal((await options()).audio.master,1)
 for(const [i,name] of ['master','ambience','flight','effects','ui'].entries()){
   const value=25+i*12
   await page.locator('#opt-'+name).fill(String(value))
   assert.equal((await options()).audio[name],value/100)
 }
 await click('#opt-muted')
 assert((await options()).audio.muted)
 await click('#opt-muted')
 await click('#s-tab-controls')
 await click('#opt-invertY')
 await page.locator('#opt-deadzone').fill('20')
 await page.locator('#opt-sensitivity').fill('135')
 await click('#s-done')
 report.saved=await options()
 assert.equal(report.saved.video.resolution,90)
 assert.equal(report.saved.video.meter,true)
 assert.equal(report.saved.controls.invertY,true)
 assert.equal(report.saved.controls.deadzone,.2)
 assert.equal(report.saved.controls.sensitivity,1.35)
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('aegis.settings.32'))),report.saved)
 await page.reload()
 await ready()
 report.reloaded=await options()
 assert.deepEqual(report.reloaded,report.saved)
 assert(await page.isVisible('#meter19'))
 console.log('Saved settings survived reload')
 save()
 const tap=(...ids)=>page.evaluate(ids=>review32.tap(...ids),ids)
 const hold=(ids=[],axes,n=1)=>page.evaluate(({ids,axes,n})=>review32.hold(ids,axes,n),{ids,axes,n})
 const connect=id=>page.evaluate(id=>review32.connect(id),id)
 const disconnect=()=>page.evaluate(()=>review32.disconnect())
 const devices=[
   ['DualSense','DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)','ps','Create','R1','R2','L2'],
   ['DualShock 4','Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)','ps','Share','R1','R2','L2'],
   ['Xbox Series','Xbox Series Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)','xbox','View','RB','RT','LT']
 ]
 for(const [label,id,family,back,boost,rt,lt] of devices){
   const rec={label,id}
   report.devices.push(rec)
   await page.evaluate(()=>{pilot.menu();pilot.setSuit(0,true);review32.step();document.activeElement?.blur()})
   await connect(id)
   rec.connected=await snapshot()
   assert.equal(rec.connected.label,label)
   await hold([], [.1,.08,.08,-.11])
   assert.notEqual((await snapshot()).input,'gamepad')
   await tap(2)
   assert(await page.evaluate(()=>pilot.bay.isOverview))
   await tap(5)
   assert.equal((await snapshot()).suit,1)
   await tap(4)
   await tap(0)
   assert.equal((await snapshot()).suit,0)
   assert(!await page.evaluate(()=>pilot.bay.isOverview))
   await click('#settingsOpen')
   await tick()
   await click('#s-tab-video')
   await tap(5)
   assert.equal(await page.getAttribute('#s-tab-audio','aria-selected'),'true')
   await tap(13)
   const level=(await options()).audio.master
   await tap(14)
   assert((await options()).audio.master<level)
   await tap(15)
   await tap(5)
   assert.equal(await page.getAttribute('#s-tab-controls','aria-selected'),'true')
   assert.equal(await page.locator('#s-pad').textContent(),label)
   assert((await page.locator('#s-guide').innerText()).toLowerCase().includes(back.toLowerCase()))
   await shot('profile-'+label.replaceAll(' ','-'))
   await tap(1)
   assert(!await page.isVisible('#settings32'))
   await tap(9)
   rec.start=await snapshot()
   assert.equal(rec.start.mode,'play')
   assert(rec.start.launchAssist)
   assert(rec.start.hint.includes(boost),rec.start.hint)
   assert.equal(rec.start.family,family)
   assert.equal(rec.start.manual,back)
   assert.deepEqual(rec.start.prompts.slice(0,2),[rt,lt])
   await hold([5],[0,-1,0,0],17)
   rec.launch=await snapshot()
   assert(rec.launch.flying&&rec.launch.speed>5,JSON.stringify(rec.launch))
   assert(rec.launch.keys.includes('KeyW')&&rec.launch.keys.includes('ShiftLeft'))
   await hold()
   // Isolate normal flight from runway steering and nearby collisions.
   await page.evaluate(()=>{pilot.pos.set(0,82,460);pilot.vel.setScalar(0);pilot.look(0,0);pilot.view.shadow()})
   await hold([], [.65,-.75,.65,.38],4)
   rec.steer=await snapshot()
   assert(rec.steer.position[0]>0&&rec.steer.position[2]<460)
   assert(rec.steer.yaw<0&&rec.steer.pitch>0,'Expected rotation with inverted Y')
   await hold([0],undefined,8)
   rec.up=await snapshot()
   assert(rec.up.position[1]>rec.steer.position[1]&&rec.up.keys.includes('Space'))
   await hold([1],undefined,17)
   rec.down=await snapshot()
   assert(rec.down.position[1]<rec.up.position[1]&&rec.down.keys.includes('KeyC'))
   await hold([6])
   assert((await snapshot()).beam)
   await hold([7])
   rec.fire=await snapshot()
   assert(!rec.fire.beam&&rec.fire.pulse)
   await hold()
   await shot('flight-'+label.replaceAll(' ','-'))
   await tap(9)
   rec.pause=await snapshot()
   assert.equal(rec.pause.mode,'pause')
   assert.deepEqual(rec.pause.keys,[])
   await click('#pauseSettings')
   await tick()
   assert(await page.isVisible('#settings32'))
   await tap(1)
   assert(!await page.isVisible('#settings32'))
   await tap(9)
   assert.equal((await snapshot()).mode,'play')
   await tap(8)
   assert(await page.isVisible('#guide'))
   rec.method=await page.locator('#method').textContent()
   assert(rec.method.includes(lt),rec.method)
   await tap(1)
   assert.equal((await snapshot()).mode,'play')
   await hold([1,7])
   await disconnect()
   rec.unplugged=await snapshot()
   assert.equal(rec.unplugged.mode,'pause')
   assert.equal(rec.unplugged.label,'')
   assert.equal(rec.unplugged.manual,'H')
   assert.deepEqual(rec.unplugged.keys,[])
   await connect(id)
   await tap(9)
   rec.back=await snapshot()
   assert.equal(rec.back.mode,'play')
   assert.equal(rec.back.label,label)
   assert(!rec.back.pulse&&!rec.back.beam)
   assert.deepEqual(rec.back.keys,[])
   await disconnect()
   save()
   console.log('Controller OK',label)
 }
 report.gl=await page.evaluate(()=>{
   const gl=pilot.view.renderer.getContext()
   return {lost:gl.isContextLost(),error:gl.getError()}
 })
 assert.deepEqual(report.gl,{lost:false,error:0})
 assert.deepEqual(report.errors,[])
 const clipped=report.layouts.filter(x=>x.inaccessible.length||x.clipped.length||x.overflow>2)
 assert.deepEqual(clipped,[],'Layout issues in report.json '+JSON.stringify(clipped))
 report.ok=true
 console.log('Review OK',out)
}catch(err){
 report.failure=err.stack||String(err)
 if(page&&!page.isClosed()){
   try{report.current=await page.evaluate(()=>review32.inspect())}catch{}
   try{await page.screenshot({path:join(out,'failure.png'),timeout:6000})}catch{}
 }
 throw err
}finally{
 report.finish=new Date().toISOString()
 save()
 await browser.close()
}


