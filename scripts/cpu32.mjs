import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve('artifacts/v32')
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
 run.gpu=await page.evaluate(()=>{
   const p=pilot,gl=p.view.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
   for(let j=0;j<20;j++)p.step(1/30)
   window.scenario=(n,i)=>{
     const key=(code,v)=>dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{code}))
     if(i===0){
       p.menu();p.setSuit(n==='beam'?11:0);p.play(false,true)
       p.view.weather.set(n==='rain'?'rain':'clear',true)
       if(n==='flight'||n==='rain'){
         p.pos.set(0,17,460);p.vel.setScalar(0);p.look(0,0);p.setFly(true)
       }
       if(n==='beam'){p.pos.set(-1,12,311);p.vel.setScalar(0);p.look(-.58,.025);p.setFly(true)}
       if(n==='park'){p.pos.set(-186,27,-1026);p.vel.setScalar(0);p.look(.13,-.11);p.setFly(true)}
       if(n==='collapse'){p.pos.set(104,35,254);p.vel.setScalar(0);p.look(0,-.32);p.setFly(true)}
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

 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:150})
 for(const n of ['collapse','beam']){
  await page.evaluate(n=>{for(let i=0;i<220;i++)scenario(n,i)},n)
  await cdp.send('Profiler.start')
  await page.evaluate(n=>{for(let j=0;j<3;j++)for(let i=0;i<220;i++)scenario(n,i)},n)
  const {profile}=await cdp.send('Profiler.stop')
  const lookup=new Map(profile.nodes.map(x=>[x.id,x]))
  const total={}
  for(const a of profile.nodes)for(const id of a.children||[])lookup.get(id).parent=a
  for(let i=0;i<profile.samples.length;i++){
    let a=lookup.get(profile.samples[i]),rec=[]
    while(a){rec.push(a.callFrame.functionName||'#'+a.callFrame.lineNumber);a=a.parent}
    if(rec.includes('breakAt')||rec.includes('redraw')||rec.includes('damage')||rec.includes('collapse')){
      const key=rec.slice(0,6).join('/')
      total[key]=(total[key]||0)+profile.timeDeltas[i]/1000
    }
  }
  writeFileSync(join(out,n+'.json'),JSON.stringify(Object.entries(total).sort((a,b)=>b[1]-a[1])))
  console.log(n,Object.entries(total).sort((a,b)=>b[1]-a[1]).slice(0,5))
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
