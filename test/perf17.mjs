import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const out='test/v17'
mkdirSync(out,{recursive:true})
const page=await newGamePage(browser,{viewport:{width:1600,height:900}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const start=async (src='test/diagnostics.html')=>{await page.goto(pathToFileURL(resolve(src)).href+'#capture')
await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})}
const [src,label="current",runs="1"]=process.argv.slice(2)
const samples=[]
try{
 for(let k=0;k<Number(runs);k++){
  await page.goto('about:blank')
  await start(src)
  if(process.argv.includes('--warm'))await page.evaluate(()=>pilot.view.warm(pilot.hero.root,()=>true))
  for(const name of ['bridge','tower']){
   const {stats,photos,frames}=await page.evaluate(name=>{
    const p=pilot,v=p.view,r=v.renderer,gl=r.getContext(),pixel=new Uint8Array(4)
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    const bridge=name==='bridge'
    if(bridge)p.play()
    else p.reset()
    p.pos.set(...(bridge?[41,34,19]:[0,26,303]))
    p.vel.setScalar(0);p.setFly(true);p.look(bridge?1.20:-.53,bridge?-.38:-.13)
    for(let i=0;i<34;i++)p.step(1/60)
    sync()
    const pos=p.pos.clone(),aim=pos.clone().set(-1,-.2,0),photos={},frames=[]
    for(let n=0;n<228;n++){
      const t=performance.now()
      const a=n===0||n===41||n===80||n===105
      let hit=0
      if(a)hit=bridge?p.breakAt(pos.set(0,14,[0,-46,42,18][[0,41,80,105].indexOf(n)]),n===0?21:15,aim):p.breakAt(pos.set(32,12+n*.25,248),n===0?35:18,aim)
      const u=performance.now()
      // Include the reticle ray test so falling fragments are queried too.
      p.trace(p.pos,aim,450,0,true)
      p.step(1/60)
      const w=performance.now()
      sync()
      const end=performance.now()
      frames.push({n,hit,apply:u-t,simulation:w-u,render:end-w,ms:end-t})
      if([18,78,160,227].includes(n))photos[n]=r.domElement.toDataURL('image/jpeg',.92).split(',')[1]
    }
    function measure(key){
      const samples=frames.map(f=>f[key]).sort((a,b)=>a-b)
      return [0.50,.95,.99,1].map(q=>+samples[Math.floor((samples.length-1)*q)].toFixed(2))
    }
    const stats={name,ms:measure('ms'),apply:measure('apply'),over33:frames.filter(f=>f.ms>33.33).length,slowest:frames.slice().sort((a,b)=>b.ms-a.ms)[0],hitCount:p.state().hitCount,crossing:p.city.bridgeStats}
    return {stats,frames,photos}
   },name)
   assert(frames[0].hit>0)
   if(name==='bridge')assert(stats.crossing.cuts>0)
   if(!k)for(const [id,pic] of Object.entries(photos))writeFileSync(out+'/'+label+'-'+name+id+'.jpg',Buffer.from(pic,'base64'))
   console.log(k,JSON.stringify(stats))
   samples.push({k,stats,frames})
   writeFileSync(out+'/'+label+'-bench.json',JSON.stringify(samples,null,1))
  }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
