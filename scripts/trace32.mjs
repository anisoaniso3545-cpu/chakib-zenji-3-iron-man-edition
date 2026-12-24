import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const dir=resolve('artifacts/v32')
const exe=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>existsSync(p))
for (const tag of process.argv.slice(2)){
 const file=tag.startsWith('base')?join(dir,'base/diagnostics.html'):resolve('test/diagnostics.html')
 const out=join(dir,tag);mkdirSync(out,{recursive:true})
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 try{
 const page=await newGamePage(browser,{viewport:{width:2560,height:1440}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))errors.push(e.text().slice(-230))})
 await page.addInitScript(()=>{window.deltas=[];let last=0;requestAnimationFrame(function tick(t){if(last)deltas.push([Math.round(t),+(t-last).toFixed(2),document.body.dataset.mode]);last=t;requestAnimationFrame(tick)})})
 const begin=Date.now()
 await page.addInitScript(()=>{
   let t0=performance.now(), now=()=>Math.floor(performance.now()-t0)
   window.detail=[]
   let tick=0
   requestAnimationFrame(function f(t){tick=t|0;requestAnimationFrame(f)})
   const proto=WebGL2RenderingContext.prototype
   for(const name of ['compileShader','linkProgram','useProgram','texImage3D','texImage2D','getProgramParameter','clientWaitSync','getShaderParameter','drawElements','drawElementsInstanced','bufferData','drawArrays','texStorage3D','texStorage2D']){
     const old=proto[name]
     proto[name]=function(...args){
      const start=performance.now()
      const v=old.apply(this,args)
      const delta=performance.now()-start
      if(delta>4||name==='linkProgram'||name==='texImage3D')detail.push([tick,now(),name,+delta.toFixed(2)])
      return v
     }
   }
 })
 await page.goto(pathToFileURL(file).href)
 await page.waitForSelector('body[data-mode=home] #start:enabled',{timeout:60000})
 const boot=Date.now()-begin
 await page.evaluate(()=>{
    const r=pilot.view.renderer
    const render=r.render
    const wrap=(obj,name)=>{
     const method=obj[name]
     if(!method)return
     obj[name]=function(...args){
      const start=performance.now(),v=method.apply(this,args),dt=performance.now()-start
      if(dt>6)detail.push([start|0,Math.round(performance.now()),name,+dt.toFixed(1)])
      return v
     }
    }
    for(const target of [pilot.sound,pilot.hero,pilot.city,pilot.view,pilot.fx,pilot.blocks,pilot.crowd]){
      for(const f of ['init','click','update','render','setSuit'])wrap(target,f)
    }
    let known=0
    r.render=function(s,c){
      const start=performance.now(),v=render.call(this,s,c),dt=performance.now()-start
      const names=r.info.programs.slice(known).map(p=>p.name||[p.cacheKey.slice(0,100),p.cacheKey.slice(-64)])
      known=r.info.programs.length
      if(dt>6||names.length)detail.push([start|0,Math.round(performance.now()),'render '+(r.getRenderTarget()?.width||0),+dt.toFixed(1),names])
      return v
    }
   })
   await page.waitForTimeout(3000)
 let run={}
 for(const trial of [1]){
  await page.evaluate(()=>{window.mark=deltas.length;document.getElementById('start').click()})
  await page.keyboard.down('w');await page.keyboard.down('Shift')
  await page.waitForFunction(()=>pilot.state().flying&&pilot.state().speed>45,null,{timeout:35000})
  await page.waitForTimeout(4000)
  await page.keyboard.up('Shift');await page.keyboard.up('w')
  const s=await page.evaluate(()=>{
   const a=deltas.slice(mark).map(e=>e[1]),steady=a.slice(15)
   const top=a=>Math.max(...a),fps=a=>Math.round(1000*a.length/a.reduce((p,c)=>p+c,0))
   const sorted=[...steady].sort((a,b)=>a-b),p=k=>sorted[Math.floor(sorted.length*k)]
   return {msToStart:top(a.slice(0,15)),peak:top(steady),p95:p(.95),p99:p(.99),fps:fps(steady),over33:steady.filter(v=>v>33.34).length,width:document.querySelector('#game').width,ram:performance.memory?.usedJSHeapSize,programs:pilot.view.renderer.info.programs.length,kmh:pilot.state().speed*3.6}
  })
  run[trial]=s;console.log(tag,boot,trial,s)
  await page.keyboard.press('p');await page.evaluate(()=>pilot.menu());await page.waitForTimeout(450)
 }
 run.detail=await page.evaluate(()=>detail);run.deltas=await page.evaluate(()=>deltas)
 run.boot=boot;run.errors=errors
 writeFileSync(join(out,'startup.json'),JSON.stringify(run))
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
}