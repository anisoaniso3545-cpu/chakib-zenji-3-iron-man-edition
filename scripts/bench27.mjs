// Headless Chrome, realtime native requestAnimationFrame. Run without other browser tasks.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out='artifacts/v27'
mkdirSync(out,{recursive:true})
const runs=[]
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const baseline=process.argv.includes('--baseline'),quick=process.argv.includes('--quick'),entry=process.argv.includes('--entry')
for(const version of Array(quick?1:2).fill(baseline?26:27)){
 const file=resolve(baseline?'test/v27/previous/diagnostics.html':'test/diagnostics.html')
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 try{
  const page=await newGamePage(browser,{viewport:{width:1920,height:1080}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))errors.push(e.text().slice(-230))})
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
  for(const name of ['road','room','coaster']){
    const sample=await page.evaluate(async name=>{
      const p=pilot
      p.vel.setScalar(0)
      if(name==='road'){
        p.city.reset()
        p.pos.set(8,.021,302);p.look(Math.PI/2,-.12);p.setFly(false)
      }
      if(name==='room'){
        const h=p.city.lots.find(l=>l.x===32&&l.z===248)
        const o=p.pos.clone().set(h.x-.7,17.4,h.z+h.d/2+6),d=p.vel.clone().set(0,0,-1)
        const first=p.blocks.ray(o,d,18)
        p.blocks.damage(first.point,4.7,d)
        p.pos.copy(first.point).addScaledVector(d,1.4)
        p.pos.y=12.02;p.look(.67,-.14);p.setFly(false)
      }
      if(name==='coaster'){
        p.pos.set(-317,8.5,-1068);p.look(0,-.24);p.setFly(true)
      }
      p.view.shadow()
      const raf=()=>new Promise(requestAnimationFrame)
      const launched=performance.now()
      let end=await raf()
      const first=performance.now()-launched
      while(end-launched<860)end=await raf()
      const times=[],start=end
      while(end-start<2300){
        const prev=end;end=await raf();times.push(end-prev)
      }
      const n=times.length,sorted=[...times].sort((a,b)=>a-b),q=f=>sorted[Math.ceil(f*n)-1]
      const s=p.state()
      return {first,n,slow:times.filter(t=>t>16.68).length,over33:times.filter(t=>t>33.34).length,fps:+(n/(end-start)*1000).toFixed(1),p95:+q(.95).toFixed(2),p99:+q(.99).toFixed(2),peak:+q(1).toFixed(2),width:document.querySelector('#game').width,position:s.position,ride:p.pier?.riding,calls:s.render.calls,tri:s.render.triangles,guests:p.pier?.stats?.(),heap:performance.memory?.usedJSHeapSize}
    },name)
    if(name.endsWith('-pov'))assert.equal(sample.ride,name.split('-')[0]);if(name==='ride')assert.equal(sample.ride,'coaster')
    assert.ok(sample.width===1920&&sample.n>0)
    run.scenes[name]=sample
    console.log(version,name,sample.fps,sample.p95,sample.peak,sample.width,sample.tri)
  }
  assert.deepEqual(errors,[])
  runs.push(run)
  writeFileSync(join(out,(baseline?'baseline':entry?'entry':quick?'trial':'current')+'-performance.json'),JSON.stringify(runs,null,2))
 }finally{await browser.close()}
}
