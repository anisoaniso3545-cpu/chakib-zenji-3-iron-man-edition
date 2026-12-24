// Usage: node test/hotel.mjs path/to/previous/test/diagnostics.html [current.html]
// Scripted X strike. GPU readback every eight frames, no recording during timing.
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const sources=[process.argv[2],process.argv[3]||'test/diagnostics.html']
assert(sources[0],'Previous build required')
const steady=process.argv.includes('--steady')
const path=steady?'test/v15/hotel-steady':'test/v15/hotel'
mkdirSync(path,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const samples=[]
try{
 for(const index of [0,1,1,0,0,1]){
  const errors=[]
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(pathToFileURL(resolve(sources[index])).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:30000})
  const cdp=await page.context().newCDPSession(page)
  const timing=await page.evaluate(steady=>{
  const p=pilot
  const down=code=>dispatchEvent(new KeyboardEvent('keydown',{code}))
  const up=code=>dispatchEvent(new KeyboardEvent('keyup',{code}))
  const fire=active=>document.querySelector('canvas').dispatchEvent(new MouseEvent(active?'mousedown':'mouseup',{bubbles:true,button:2}))
  const ramp=(f,start,end)=>{let x=Math.max(0,Math.min(1,(f-start)/(end-start)));return x*x*(3-2*x)}
  const pulse=active=>document.querySelector('canvas').dispatchEvent(new MouseEvent(active?'mousedown':'mouseup',{bubbles:true,button:0}))
  const tap=code=>{down(code);up(code)}
  function restart(index,patrol=false){
    if(p.state().mode!=='home'){p.pause();p.menu()}
    p.setSuit(index)
    p.play(false,true,patrol)
  }
  const warm=()=>{for(let i=0;i<14;i++)p.step(1/30)}
  warm();warm()
  const V=p.pos.constructor,cam=p.view.camera
  const engage=(suit,x,y,z,yaw,pitch,air=true,night=false)=>{
    restart(suit)
    if(p.state().dusk!==night)tap('KeyN')
    p.pos.set(x,y,z);p.vel.setScalar(0);p.look(yaw,pitch);p.setFly(air)
    warm()
  }
  function frame(x,y,z,atX,atY,atZ,lens,hide=false){
    cam.position.set(x,y,z);cam.lookAt(atX,atY,atZ);cam.fov=lens
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    p.hero.root.visible=!hide
    p.view.render(p.state().time,p.pos,.03,0)
  }

    const gl=p.view.renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info')
    const gpu=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'Unknown'
    const pixel=new Uint8Array(4)
    function fence(){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)}
    const time=(count,motion=false)=>{
      fence()
      const start=performance.now()
      for(let i=0;i<count;i++){
        p.step(1/60)
        if(motion&&(i%8===7||i===count-1))fence()
      }
      fence()
      return Math.round(1000*count/(performance.now()-start))
    }
    engage(2,-6,6,325,-.543,.026)
    time(48)
    if(steady)time(192,true)
    const street=time(steady?640:168,true)
    tap('KeyX')
    const impact=time(256,true)
    p.pos.set(32,45,282);p.vel.setScalar(0);p.look(0,-1.06)
    time(96)
    const settled=time(steady?480:200,true)
    const pile=p.view.scene.getObjectByName('Shattered aggregate')
    return {gpu,street,impact,settled,aggregate:pile?.count||0,slabs:p.view.scene.getObjectByName('Fallen cornices').count,render:p.state().render}
  },steady)
  await cdp.send('HeapProfiler.collectGarbage')
  const mem=await cdp.send('Runtime.getHeapUsage')
  const sample={index,...timing,arrays:+(mem.backingStorageSize/1048576).toFixed(2),heap:+(mem.usedSize/1048576).toFixed(2)}
  console.log(sample)
  assert.deepEqual(errors,[])
  assert(sample.slabs>0)
  assert.equal(!!sample.aggregate,!!index)
  if(samples.length<2)await page.screenshot({path:path+'/'+index+'.jpg'})
  samples.push(sample)
  writeFileSync(path+'/results.json',JSON.stringify(samples,null,2))
  await page.close()
 }
 for(let i=0;i<2;i++){
   const median=k=>samples.filter(s=>s.index===i).map(s=>s[k]).sort((a,b)=>a-b)[1]
   console.log(i,'medians',...['street','impact','settled','arrays','heap'].map(median))
 }
}finally{await browser.close()}
