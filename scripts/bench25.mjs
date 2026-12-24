// Headless Chrome, realtime native requestAnimationFrame. Run without other browser tasks.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out='artifacts/v25'
mkdirSync(out,{recursive:true})
const runs=[]
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const final=process.argv.includes('--current')
for(const version of final?[25]:[24,25,25,24]){
 const file=resolve(version===24?'test/v25/previous/diagnostics.html':'test/diagnostics.html')
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 try{
  const page=await newGamePage(browser,{viewport:{width:1600,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-230))})
  await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
  const open=Date.now()
  await page.goto(pathToFileURL(file).href)
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
  const run={version,boot:Date.now()-open,chrome:browser.version(),sha:createHash('sha256').update(readFileSync(file)).digest('hex'),scenes:{}}
  run.renderer=await page.evaluate(()=>{
    let gl=pilot.view.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    pilot.play(false,false,false,true)
    pilot.view.weather.set('clear',true)
    return info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
  })
  for(const name of version===24?['street','sky']:['street','sky','gate','park','ride']){
    const sample=await page.evaluate(async name=>{
      const p=pilot
      if(name==='sky'){
        p.pos.set(-110,186,-130);p.setFly(true);p.vel.setScalar(0);p.look(.11,-.33);p.view.shadow()
      }
      const key=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code}))
      if(name==='gate')key('KeyG')
      if(name==='park'){
        p.pos.set(-208,42,-1046);p.look(-.24,-.24);p.view.sunset(true);p.view.shadow()
      }
      if(name==='ride'){key('KeyG');key('Enter')}
      const raf=()=>new Promise(requestAnimationFrame)
      const launched=performance.now()
      let end=await raf()
      const first=performance.now()-launched
      while(end-launched<1250)end=await raf()
      const times=[],start=end
      while(end-start<2750){
        const prev=end;end=await raf();times.push(end-prev)
      }
      const n=times.length,sorted=[...times].sort((a,b)=>a-b),q=f=>sorted[Math.ceil(f*n)-1]
      const s=p.state()
      return {first,n,fps:+(n/(end-start)*1000).toFixed(1),p95:+q(.95).toFixed(2),p99:+q(.99).toFixed(2),peak:+q(1).toFixed(2),width:document.querySelector('#game').width,position:s.position,ride:p.pier?.riding,calls:s.render.calls,tri:s.render.triangles,heap:performance.memory?.usedJSHeapSize}
    },name)
    if(name==='ride')assert.equal(sample.ride,'coaster')
    assert.ok(sample.width>=1120&&sample.n>0)
    run.scenes[name]=sample
    console.log(version,name,sample.fps,sample.p95,sample.peak,sample.width,sample.tri)
  }
  assert.deepEqual(errors,[])
  runs.push(run)
  writeFileSync(join(out,final?'final-performance.json':'performance.json'),JSON.stringify(runs,null,2))
 }finally{await browser.close()}
}
