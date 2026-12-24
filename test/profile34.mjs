import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
for(const tag of process.argv.slice(2)){
 const file=tag.startsWith('base')?join(dir,'base/diagnostics.html'):resolve('test/diagnostics.html')
 const out=join(dir,tag);mkdirSync(out,{recursive:true})
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 try{
 const page=await newGamePage(browser,{viewport:{width:1920,height:1080}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))errors.push(e.text().slice(-230))})
 await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
 let open=Date.now()
 await page.goto(pathToFileURL(file).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
 const run={tag,chrome:browser.version(),sha:createHash('sha256').update(readFileSync(file)).digest('hex'),boot:Date.now()-open,scenes:{}}
 run.gpu=await page.evaluate(async()=>{
   const p=pilot,gl=p.view.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
   p.options.preset('ultra')
   const one=new Uint8Array(4)
   window.complete34=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,one)
   for(let j=0;j<20;j++)p.step(1/30)
   if(p.preflight)await p.preflight()
   else await p.view.warm(p.hero.root,()=>true,{x:-156,top:176,spawnZ:166,exit:16.5})
   complete34()
   window.scenario=(n,i)=>{
     const key=(code,v)=>dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{code}))
     if(i===0){
       p.menu();p.setSuit(n==='beam'?11:0);p.play(false,true,false,false,n==='invasion')
       p.view.weather.set(n==='rain'?'rain':'clear',true)
       if(n==='flight'||n==='rain'){
         p.pos.set(0,17,460);p.vel.setScalar(0);p.look(0,0);p.setFly(true)
       }
       if(n==='beam'){p.pos.set(-1,12,311);p.vel.setScalar(0);p.look(-.58,.025);p.setFly(true)}
       if(n==='park'){p.pos.set(-186,27,-1026);p.vel.setScalar(0);p.look(.13,-.11);p.setFly(true)}
       if(n==='collapse'){p.pos.set(104,35,254);p.vel.setScalar(0);p.look(0,-.32);p.setFly(true)}
       if(n==='invasion'){
         for(let j=0;j<90;j++)p.invasion.update(1/10,p.pos)
         p.pos.set(-75,143,212);p.look(.05,-.13)
       }
       if(n==='skyport')p.visitMeridian()
       p.view.shadow()
     }
     if(i===40&&['launch','flight','rain'].includes(n)){key('KeyW',true);key('ShiftLeft',true)}
     if(i===218&&['launch','flight','rain'].includes(n)){key('KeyW',false);key('ShiftLeft',false)}
     if(n==='beam'){
       if(i===40){key('Digit1',true);key('Digit1',false)}
       if(i===108||i===219)document.querySelector('#game').dispatchEvent(new MouseEvent(i===108?'mousedown':'mouseup',{bubbles:true,button:2}))
       if(i>=108&&i<218)p.look(-.39-.47*(i-108)/110,-.125+.53*(i-108)/110)
     }
     if(n==='collapse'&&i>=40&&i<200&&i%20===0){
       const event=(i-40)/20
       p.breakAt(p.pos.clone().set([52,156,52,156][event%4],13+Math.floor(event/4)*24,144+104*(event%4>=2?1:0)),34,p.pos.clone().set(0,-.2,-1).normalize())
     }
     p.step(1/60)
   }
   return info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
 })
 console.log(tag,run.boot,run.gpu)
 if(/low|medium|high/.test(tag))await page.evaluate(v=>pilot.options.preset(v),tag.match(/low|medium|high/)[0])
 for(const width of (process.env.AEGIS_WIDTHS||'1920,2560,3840').split(',').map(Number)){
   await page.setViewportSize({width,height:width*9/16})
   const passes=Number(process.env.AEGIS_PASSES||1)
   for(let pass=0;pass<passes;pass++)for(const name of (process.env.AEGIS_SCENES||'launch,flight,beam,park,collapse,rain').split(',')){
     const sample=await page.evaluate(async ([n,sync])=>{
       const raf=()=>new Promise(requestAnimationFrame)
       const times=[],cpu=[],pics=[],frames=220
       let prev=await raf()
       for(let i=0;i<frames;i++){
         const start=performance.now()
         scenario(n,i)
         cpu.push(+(performance.now()-start).toFixed(2))
         if(sync)complete34()
         const end=await raf()
         times.push(+(end-prev).toFixed(2));prev=end
         if(i%10===0)pics.push(pilot.state().render)
       }
       const q=(a,r)=>+[...a].sort((a,b)=>a-b)[Math.ceil(r*a.length)-1].toFixed(2)
       const s=pilot.state(),warm=times.slice(40),t=document.querySelector('#game')
       return {fps:+(1000*warm.length/warm.reduce((a,b)=>a+b)).toFixed(2),p95:q(warm,.95),p99:q(warm,.99),peak:q(warm,1),cpu95:q(cpu.slice(40),.95),cpu99:q(cpu.slice(40),.99),first:Math.max(...times.slice(0,40)),over33:warm.filter(t=>t>33.34).length,hits:s.hitCount,area:pilot.blocks.damagedArea,collapses:pilot.blocks.stats.collapses,width:t.width,height:t.height,triangles:Math.max(...pics.map(p=>p.triangles)),calls:Math.max(...pics.map(p=>p.calls)),velocity:s.speed,invasion:pilot.invasion?.stats(),deck:pilot.deckFight?.stats(),settings:pilot.options?.get?.().video,times,cpu}
     },[name,!!process.env.AEGIS_SYNC])
     console.log(width,pass,name,sample.fps,sample.p95,sample.peak,sample.first,sample.cpu95,sample.width,sample.hits)
     run.scenes[width+'-'+name+(passes>1?'-'+pass:'')]=sample
     writeFileSync(join(out,'bench.json'),JSON.stringify(run,null,2))
     assert.deepEqual(errors,[])
   }
 }
 }finally{await browser.close()}
}