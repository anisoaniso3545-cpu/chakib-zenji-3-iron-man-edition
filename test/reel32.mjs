// Run from the game root after building diagnostics.html. No network or production URL.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {suits} from '../src/suits.js'
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const file=fileURLToPath(new URL('./diagnostics.html',import.meta.url))
const out='artifacts/v32/reel'
mkdirSync(out,{recursive:true})
const report={source:file,sha256:createHash('sha256').update(readFileSync(file)).digest('hex'),frames:[],errors:[]}
const save=()=>writeFileSync(join(out,'reel32.json'),JSON.stringify(report,null,2))
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
 args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
let label='boot'
function problem(error){report.errors.push({label,error:String(error).slice(0,3200)})}
try{
 report.chrome=browser.version()
 const page=await newGamePage(browser,{viewport:{width:1280,height:720},deviceScaleFactor:1})
 page.on('pageerror',problem)
 page.on('crash',()=>problem('Renderer crashed'))
 page.on('console',m=>{
   if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_|CONTEXT_LOST|WebGL.*(?:failed|invalid|error|context lost)|shader error|THREE\.WebGLProgram:/i.test(m.text()))problem(m.text())
 })
 await page.addInitScript(()=>{
   let seed=19221
   Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
   window.addEventListener('webglcontextlost',()=>console.error('CONTEXT_LOST'),true)
 })
 await page.goto(pathToFileURL(file).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:90000})
 report.gpu=await page.evaluate(()=>{
   const p=pilot,v=p.view,c=v.camera,scene=v.scene,gl=v.renderer.getContext()
   const canvas=document.querySelector('#game'),gpu=gl.getExtension('WEBGL_debug_renderer_info')
   function check(){
     if(gl.isContextLost())throw Error('Context lost')
     const code=gl.getError()
     if(code!==gl.NO_ERROR)throw Error('WebGL error 0x'+code.toString(16))
   }
   const point=o=>o.getWorldPosition(p.pos.clone())
   const obj=name=>scene.getObjectByName(name)
   const visible=name=>!!obj(name)?.visible
   function key(code,on){
     if(code==='RMB'||code==='LMB'){
       const right=code==='RMB'
       canvas.dispatchEvent(new MouseEvent(on?'mousedown':'mouseup',{button:right?2:0,buttons:on?right?2:1:0,bubbles:true}))
     }else dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
   }
   const tick=(n,hz=30)=>{for(let i=0;i<n;i++)p.step(1/hz)}
   let held=[]
   function start({suit,boost,mode,code,frames,hz=30}){
     for(const k of held)key(k,false)
     held=[]
     if(p.state().mode!=='home')p.menu()
     p.setSuit(suit,true)
     const street=mode==='street'
     p.play(false,street,false,true)
     v.weather.set('clear',true)
     if(street)p.look(-.575,.27)
     else{
       const fly=mode==='boost'
       p.pos.set(0,fly?31:38,fly?457:318)
       p.look(0,0);p.setFly(true);p.vel.set(0,0,fly?-boost:0)
       if(fly){held.push('KeyW','ShiftLeft');for(const k of held)key(k,true)}
     }
     tick(mode==='boost'?23:12)
     if(code){held.push(code);key(code,true)}
     tick(frames,hz)
     if(p.state().mode!=='play'||p.state().suit!==suit)throw Error('Unexpected game mode or suit')
     check()
   }
   function photo({eye,aim,fov,focus,expect}){
     const s=p.state(),hero=p.hero
     if(expect&&!visible(expect))throw Error('Missing '+expect+' in '+s.combat.action+' at '+s.combat.phase)
     if(focus==='tether'&&!s.equipment.latched)throw Error('Tether failed to latch')
     if(focus==='shield'&&!(s.equipment.remaining>0))throw Error('Shield inactive')
     if(focus==='pulse'&&!scene.children.some(o=>o.visible&&o.name.startsWith('Pulse ')))throw Error('Missing palm pulse')
     if(focus==='flight'&&(!s.flying||s.speed<25))throw Error('Not in powered flight')
     let origin=point(hero.chest),yaw=s.yaw
     const feet=point(hero.feet[0]).lerp(point(hero.feet[1]),.5)
     if(focus==='flight')origin.lerp(feet,.47)
     if(focus==='feet')origin.copy(feet)
     if(focus==='orb'||focus==='round'){
       const mesh=obj(focus==='orb'?'Barrage / Iris':'Barrage / Comet')
       if(!mesh?.visible||!mesh.count)throw Error('No live projectile for '+focus)
       const m=mesh.matrixWorld.clone()
       mesh.getMatrixAt(mesh.count-1,m)
       origin.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld)
     }
     if(focus==='sweep'){
       const d=point(hero.palms[1]).sub(point(hero.palms[0]))
       yaw=Math.atan2(-d.z,d.x)
     }
     const local=([x,y,z])=>origin.clone().add(p.pos.clone().set(x,y,z).applyAxisAngle(c.up,yaw))
     const before={pos:c.position.clone(),q:c.quaternion.clone(),fov:c.fov}
     c.position.copy(local(eye));c.lookAt(local(aim));c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld()
     // Render the live scene at the same clock, without camera-turn blur.
     v.render(s.time,p.pos,0,0,p.vel)
     const png=canvas.toDataURL('image/png').split(',')[1]
     const state={time:s.time,suit:s.suit,action:s.combat.action,phase:s.combat.phase,speed:s.speed,
       camera:c.position.toArray(),target:local(aim).toArray(),fov,
       projectiles:p.projectiles.stats(),size:[canvas.width,canvas.height]}
     c.position.copy(before.pos);c.quaternion.copy(before.q);c.fov=before.fov;c.updateProjectionMatrix();c.updateMatrixWorld()
     check()
     return {png,state}
   }
   window.reel={start,photo,tick,check}
   return gl.getParameter(gpu?gpu.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
 })
 console.log('Reel GPU',report.gpu,report.sha256)
 const start=(suit,code='',frames=0,mode='air',hz=30)=>{
   label=suits[suit].title+' '+(code||mode)
   return page.evaluate(q=>reel.start(q),{suit,code,frames,mode,hz,boost:suits[suit].boost})
 }
 const advance=(n,hz=30)=>page.evaluate(([n,hz])=>reel.tick(n,hz),[n,hz])
 async function shot(name,eye,aim,fov,focus='',expect=''){
   label=name
   const {png,state}=await page.evaluate(q=>reel.photo(q),{eye,aim,fov,focus,expect})
   const image=Buffer.from(png,'base64')
   assert.deepEqual(state.size,[1280,720])
   assert(image.length>15000,'Unexpected empty canvas')
   const path=String(report.frames.length+1).padStart(2,'0')+'-'+name+'.png'
   writeFileSync(join(out,path),image)
   report.frames.push({path,title:suits[state.suit].title,...state})
   save()
   console.log(path,state.action,state.phase.toFixed(2))
 }
 await start(0,'',0,'boost')
 await shot('titan-aft',[.46,.63,3.55],[0,0,.24],36,'flight')
 await shot('titan-profile',[-3.62,.35,.67],[0,0,.67],39,'flight')
 await start(20,'',0,'boost')
 await shot('comet-turbines',[1.48,-.32,2.4],[0,.03,.35],34,'feet')
 await start(25,'',0,'boost')
 await shot('seraph-undercarriage',[1.6,-2.16,4.7],[0,0,.42],42,'flight')
 await start(0,'RMB',14)
 await shot('titan-red',[2.72,.39,3.12],[0,-.17,-1.23],38,'','Palm beam 0')
 await start(11,'RMB',15)
 await shot('pulsar-purple',[-3.5,-.41,-1.5],[0,-.1,-.94],35,'','Palm beam 1')
 await start(14,'RMB',14)
 await shot('flux-green',[1.36,.71,2.56],[0,.04,-1.48],33,'','Palm beam 0')
 await start(5,'LMB',6,'air',60)
 await shot('fathom-impulse',[-2.8,.51,2.44],[0,-.13,-1.46],39,'pulse')
 await start(26,'RMB',11,'air',120)
 await shot('barrage-muzzle',[1.56,.63,1.58],[0,.07,-.39],36,'','Barrage / Comet')
 await advance(1,120)
 await shot('barrage-round',[-1.11,.22,-.44],[0,0,0],34,'round')
 await start(26,'LMB',7,'air',60)
 await shot('barrage-launch',[-4.3,.51,.84],[0,-.22,-1.69],43,'','Barrage / Iris')
 await advance(3,60)
 await shot('barrage-capsule',[.75,.28,-1.22],[0,0,.08],34,'orb')
 await start(13,'Digit1',12)
 await shot('squall-charge',[-.88,.18,-1.82],[0,.08,0],33,'','Core induction')
 await advance(6)
 await shot('squall-burst',[4.46,.55,-1.21],[0,-.13,-1.54],39,'','Core beam')
 await start(21,'Digit2',26)
 await shot('warden-salvo',[-4.2,2.1,4.78],[0,.38,-2.18],48,'','Salvo jet 5')
 await start(8,'Digit3',17)
 await shot('forge-flame',[4.13,.77,2.11],[0,.04,-2.2],45,'','Fire jet 0')
 await start(10,'Digit4',21)
 await shot('ronin-sweep',[.28,3.61,4.72],[0,-.18,0],38,'sweep','Sweep 0')
 await start(9,'Digit5',13)
 await shot('aurora-field',[-2.4,.51,-4.29],[0,-.42,0],40,'shield')
 await start(16,'Digit6',4,'street')
 await shot('onyx-tether',[1.97,.34,3.12],[0,.35,-1.88],47,'tether','Flux tether')
 await start(2,'KeyQ',2)
 await shot('bastion-shock',[2.46,1.85,-7.2],[0,-.45,0],53,'','Pressure front')
 await start(0,'KeyX',10,'street')
 await shot('titan-fracture',[-1.28,.72,3.54],[0,.6,-3.9],45,'impact')
 await advance(7)
 await shot('titan-impact',[1.55,1.1,4.39],[0,1.33,-5.7],47,'impact')
 await start(19,'KeyJ',6)
 await shot('citadel-jab',[-2.38,.29,-2.6],[0,-.11,-.44],36)
 await start(6,'KeyK',12)
 await shot('specter-guard',[1.41,.03,-2.2],[0,-.1,0],37)
 // Additional shots verify street assets directly in the runtime scene.
 for(const [name,eye,target] of [['metro',[-6.4,2.1,354.1],[-11.6,1.58,358]],['corner',[14.8,1.22,291.7],[13.8,.78,289.44]]]){
   const image=await page.evaluate(({eye,target})=>{
     const p=pilot,v=p.view,c=v.camera
     p.menu();p.play(false,true);p.pos.set(0,5,333);p.vel.setScalar(0);p.setFly(true);p.look(0,0)
     for(let i=0;i<8;i++)p.step(1/30)
     p.hero.root.visible=false
     c.position.set(...eye);c.lookAt(...target);c.fov=49;c.updateProjectionMatrix();c.updateMatrixWorld()
     v.render(p.state().time,p.pos,0,0,p.vel)
     return document.querySelector('#game').toDataURL().split(',')[1]
   },{eye,target})
   writeFileSync(join(out,name+'.png'),Buffer.from(image,'base64'))
 }
 await page.evaluate(()=>reel.check())
 assert.equal(report.frames.length,24)
 const tile=spawnSync(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','png','-i','pipe:0',
  '-vf','scale=448:252:flags=lanczos,tile=4x6:margin=6:padding=6:color=0x07121b','-frames:v','1','-update','1','contact.png'],
 {cwd:out,windowsHide:true,input:Buffer.concat(report.frames.map(f=>readFileSync(join(out,f.path))))})
 if(tile.error)throw tile.error
 assert.equal(tile.status,0,String(tile.stderr))
 assert.deepEqual(report.errors,[])
 console.log('Reel OK',join(out,'contact.png'))
}catch(e){problem(e.stack||e);throw e}
finally{save();await browser.close()}
