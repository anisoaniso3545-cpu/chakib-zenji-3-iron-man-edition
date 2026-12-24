// Compare the same fire with and without suspended soot, holding the camera,
// lighting, weather, billboards and fire simulation fixed between renders.
// node test/smoke21.mjs [diagnostics.html] [optional shot directory] [--baseline]
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,
  executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
  args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out=process.argv[3],baseline=process.argv.includes('--baseline')
if(out)mkdirSync(out,{recursive:true})
const errors=[]
try{
  const page=await newGamePage(browser,{viewport:{width:1280,height:736}})
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(m.text()))errors.push(m.text().slice(0,320))})
  page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
  await page.addInitScript(()=>{
    let seed=9032119
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  })
  await page.goto(pathToFileURL(resolve(process.argv[2]||'test/diagnostics.html')).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
  const result=await page.evaluate(shots=>{
    const p=pilot,v=p.view,c=v.camera
    for(let i=0;i<8;i++)p.step(1/30)
    p.play(false,false,false,true)
    v.weather.set('mist',true)
    p.step(1/30);p.step(1/30)
    const t=p.state().time
    p.hero.root.visible=false
    const frames={},rows=[]
    const src=v.renderer.domElement,fb=document.createElement('canvas')
    fb.width=src.width;fb.height=src.height
    const ctx=fb.getContext('2d',{willReadFrequently:true})
    const capture=name=>{
      v.render(t,c.position,0,0)
      ctx.drawImage(src,0,0)
      if(shots&&name)frames[name]=fb.toDataURL('image/jpeg',.98).split(',')[1]
      return ctx.getImageData(0,0,fb.width,fb.height).data
    }
    const dust=v.scene.getObjectByName('Airborne dust')
    const {params}=dust.geometry.attributes
    for(const [name,y,x,z] of [['near',3.8,.79,319.05],['street',.37,2.07,313.7],['far',1.57,9,304]]){
      p.debris.reset()
      c.position.set(0,y,322);c.lookAt(24,12,287);c.fov=57;c.updateProjectionMatrix();c.updateMatrixWorld()
      v.scene.userData.onWreck(c.position.clone().set(x,.05,z))
      for(let i=0;i<86;i++){
        p.debris.update(1/30,c)
        if(![33,57,81].includes(i))continue
        const shot=name+'-'+i
        const a=capture(shot),save=[]
        let fire=0
        for(let j=0;j<dust.geometry.instanceCount;j++){
          if(params.getZ(j)>1.5){fire++;continue}
          save.push([j,params.getY(j)])
          params.setY(j,0)
        }
        params.needsUpdate=true
        const b=capture(i===81?name+'-control':null)
        for(const [j,value] of save)params.setY(j,value)
        params.needsUpdate=true
        let peak=0,dark=0,visible=0,sum=0
        for(let j=0;j<a.length;j+=4){
          const d=(b[j]-a[j]+2*(b[j+1]-a[j+1])+b[j+2]-a[j+2])/4
          if(d>20)dark++
          if(Math.abs(d)>4)visible++
          sum+=Math.max(d,0)
          peak=Math.max(peak,d)
        }
        rows.push({name,i,dark,peak,visible,fire,smoke:save.length,mean:+(sum/(a.length/4)).toFixed(4)})
      }
    }
    return {frames,rows}
  },!!out)
  if(out){
    for(const [name,jpg] of Object.entries(result.frames))writeFileSync(join(out,name+'.jpg'),Buffer.from(jpg,'base64'))
    writeFileSync(join(out,'readings.json'),JSON.stringify(result.rows,null,2))
  }
  console.table(result.rows)
  // A real street impact uses a second pool of sprites. Put one in
  // front of the camera to exercise the near fade without hiding the others.
  await page.evaluate(()=>{
    const p=pilot
    p.play(false,true,false,true)
    p.hero.root.visible=true
    for(let i=0;i<5;i++)p.step(1/30)
  })
  await page.keyboard.press('x')
  const impact=await page.evaluate(()=>{
    const p=pilot,c=p.view.camera
    for(let i=0;i<13;i++)p.step(1/30)
    const group=p.view.scene.children.filter(s=>s.isSprite&&s.visible&&s.material.blending===1)
    if(group.length<2)return {count:group.length}
    const near=group[0]
    const axis=c.position.clone()
    c.getWorldDirection(axis)
    near.position.copy(c.position).addScaledVector(axis,.23)
    p.step(1/120)
    return {count:group.length,near:near.material.opacity,others:group.slice(1).map(s=>s.material.opacity),
      orientations:new Set(group.map(s=>s.material.rotation)).size}
  })
  console.log('Impact smoke',impact)
  assert(impact.count>=3&&impact.others.some(a=>a>0))
  if(!baseline){
    assert(impact.orientations>=2)
    assert.equal(impact.near,0)
  }
  assert.deepEqual(errors,[])
  assert(result.rows.every(r=>r.fire===3&&r.smoke>0))
  assert(result.rows.some(r=>r.name==='far'&&r.visible>100),'distant smoke should still be visible')
  if(!baseline){
    assert(result.rows.every(r=>r.name!=='near'||(r.mean<.8&&r.dark<1000)),'close soot obscures the camera')
    assert(result.rows.every(r=>r.name!=='street'||r.mean<.7),'street level haze is too dense')
  }
}finally{await browser.close()}
