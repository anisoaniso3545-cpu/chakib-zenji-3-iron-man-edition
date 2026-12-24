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
 await page.goto(pathToFileURL(file).href)
 await page.waitForSelector('body[data-mode=home] #start:enabled',{timeout:60000})
 const boot=Date.now()-begin
 await page.waitForTimeout(3000)
 let run={}
 for(const trial of [1,2]){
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
 run.deltas=await page.evaluate(()=>deltas)
 run.boot=boot;run.errors=errors
 writeFileSync(join(out,'startup.json'),JSON.stringify(run))
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
}