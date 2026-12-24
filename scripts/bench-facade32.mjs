// A/B replay: a fixed simulation step per native RAF, fixed input, same random seed.
// Screenshots run separately and never enter timing samples.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve('artifacts/facades')
const shots=process.argv.includes('--shots')
const paired=process.argv.includes('--paired')
if(paired)assert(!shots)
const versions=process.argv.slice(2).filter(s=>!s.startsWith('--'))
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
async function setup(browser,tag){
 const file=tag.startsWith('base')?join(dir,'original/diagnostics.html'):resolve('test/diagnostics.html')
 const out=join(dir,tag);mkdirSync(out,{recursive:true})
 const page=await newGamePage(browser,{viewport:{width:1920,height:1080}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))errors.push(e.text().slice(-230))})
 await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
 await page.goto(pathToFileURL(file).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
 const run={tag,chrome:browser.version(),sha:createHash('sha256').update(readFileSync(file)).digest('hex'),scenes:{}}
 run.gpu=await page.evaluate(()=>{
   const p=pilot,gl=p.view.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
   for(let j=0;j<20;j++)p.step(1/30)
   window.sceneStart=name=>{
     p.menu();p.setSuit(name==='hotel'?11:15);p.play(false,true)
     p.view.weather.set('clear',true)
     p.pos.set(-1,12,311);p.vel.setScalar(0);p.look(-.58,.025);p.setFly(true)
     if(name==='street'){p.pos.set(0,29,312);p.look(.61,-.125)}
     if(name==='collapse'){p.pos.set(104,35,254);p.look(0,-.32)}
     p.view.shadow()
   }
   window.stepScene=(name,i)=>{
     if(name==='hotel'&&i===0){
       for(const type of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(type,{code:'Digit1'}))
     }
     if(name==='street'||name==='beam'){
       if(i===0||i===180)document.querySelector('#game').dispatchEvent(new MouseEvent(i?'mouseup':'mousedown',{bubbles:true,button:2}))
       if(i<180)p.look(name==='street'?.41+.66*i/180:-.39-.47*i/180,-.125+.53*i/180)
     }
     if(name==='collapse'&&i%20===0&&i<480){
       const event=i/20
       p.breakAt(p.pos.clone().set([52,156,52,156][event%4],13+(Math.floor(event/4)%3)*24,144+104*(event%4>=2?1:0)),34,p.pos.clone().set(0,-.2,-1).normalize())
     }
     p.step(1/60)
   }
   return info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
 })
 console.log(tag,run.gpu)
 return {out,run,page,errors}
}
async function replay({out,run,page,errors},name,trial=0){
   if(paired)await page.bringToFront()
   if(shots){
     const picks=name==='hotel'?[0,28,30,35,41,48,57,65,75,90]:[0,30,75,120,165,185,210]
     let from=0
     for(const i of picks){
       const data=await page.evaluate(([n,i,from])=>{
         if(!from){sceneStart(n);for(let j=0;j<42;j++)pilot.step(1/60)}
         for(let j=from;j<=i;j++)stepScene(n,j)
         return document.getElementById('game').toDataURL('image/png').split(',')[1]
       },[name,i,from])
       from=i+1
       writeFileSync(join(out,name+i+'.png'),Buffer.from(data,'base64'))
     }
     assert.deepEqual(errors,[])
     return
   }
   const sample=await page.evaluate(async n=>{
     const raf=()=>new Promise(requestAnimationFrame)
     sceneStart(n)
     for(let j=0;j<48;j++){pilot.step(1/60);await raf()}
     const times=[],cpu=[],pics=[],frames=n==='collapse'?540:n==='hotel'?120:240
     let prev=await raf()
     for(let i=0;i<frames;i++){
       const start=performance.now()
       stepScene(n,i)
       cpu.push(performance.now()-start)
       const end=await raf()
       times.push(end-prev);prev=end
       if(i%10===0)pics.push(pilot.state().render.triangles)
     }
     const q=(a,r)=>+[...a].sort((a,b)=>a-b)[Math.ceil(r*a.length)-1].toFixed(2)
     const s=pilot.state()
     return {fps:+(1000*frames/times.reduce((a,b)=>a+b)).toFixed(2),p95:q(times,.95),p99:q(times,.99),peak:q(times,1),cpu95:q(cpu,.95),cpu99:q(cpu,.99),over33:times.filter(t=>t>33.34).length,hits:s.hitCount,area:pilot.blocks.damagedArea,collapses:pilot.blocks.stats.collapses,width:document.querySelector('#game').width,triangles:Math.max(...pics),times,cpu}
   },name)
   console.log(run.tag,name,trial,sample.fps,sample.p95,sample.hits)
   assert.equal(sample.width,1920);assert(sample.hits>0)
   if(paired)(run.scenes[name]??=[]).push(sample)
   else run.scenes[name]=sample
   assert.deepEqual(errors,[])
   writeFileSync(join(out,'bench.json'),JSON.stringify(run,null,2))
   return sample
}
const streetOnly=process.argv.includes('--street')
const scenes=streetOnly?['street']:['hotel','beam','street','collapse']
async function run(tags){
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 try{
   const players=[]
   for(const tag of tags)players.push(await setup(browser,tag))
   // Two isolated pages, one idle while the other renders. Alternate which
   // build goes first. Retain the cold pass separately from the warm replays.
   for(let i=0;i<=(paired?streetOnly?12:4:0);i++){
     for(const scene of (shots?scenes.slice(0,3):scenes)){
       const outcomes=[]
       for(const player of players){
         const s=await replay(player,scene,i)
         if(paired)outcomes.push([s.hits,s.area,s.collapses])
       }
       if(paired)assert.deepEqual(...outcomes)
     }
     players.reverse()
   }
 }finally{await browser.close()}
}
if(paired){
 assert.equal(versions.length,2,'Use --paired base-01 fix-01')
 await run(versions)
}else for(const tag of versions.length?versions:['current'])await run([tag])
