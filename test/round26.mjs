// Run from the game directory. --shots renders station, ride and POV checks.
import {strict as assert} from 'node:assert'
import * as T from 'three'
import {readFileSync as read, writeFileSync as write, mkdirSync, existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {midway} from '../src/midway25.js'

const V=T.Vector3,M=T.Matrix4
const root=new T.Group(),boxes=[]
const ctx=new Proxy({measureText:()=>({width:88})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const mid=midway(root,(x,y,z,w,h,d,key)=>{
  const box=new T.Box3().setFromCenterAndSize(new V(x,y,z),new V(w,h,d))
  boxes.push({key,box})
  return {box}
})
root.traverse(m=>{
  if(!m.geometry)return
  m.geometry.computeBoundingBox()
  const b=m.geometry.boundingBox
  assert(b.min.z>=-1242&&b.max.z<24&&b.max.y<44&&b.min.y>=-.96,'Invalid station geometry')
})
const stats=()=>{
  let calls=0,triangles=0
  root.traverseVisible(m=>{
    if(!m.geometry||m.parent.position.x===0&&m.parent.parent===root)return
    calls++
    triangles+=(m.isInstancedMesh?m.count:1)*Math.min(m.geometry.index.count,m.geometry.drawRange.count)/3
  })
  return {calls,triangles}
}
const frame=()=>({position:new V(),forward:new V(),up:new V(),right:new V()})
function run(key,x,n,period){
  const ride=mid.rides[key],swing=key==='swings',body=root.getObjectByName(swing?'Skyspin • twin chairs':'Orbit • cockpits')
  const original=ride.phaseTime,initial=ride.seat(0,frame())
  assert.equal(ride.count,n);assert.equal(ride.period,period)
  const pose=frame(),old=new V(),a=new V(),check=new M(),surface=new V(),world=new V(x,0,-1095)
  let min=1000,max=0,speed=0,acc=0,angular=0,nearest=Infinity
  const dt=1/60,prev=new V(),delta=new V(),up=new V(),forward=new V()
  ride.update(ride.period-ride.phaseTime,true)
  assert(ride.loading)
  for(let i=0;i<period/dt;i++){
    const current=i*dt
    assert(Math.min(Math.abs(ride.phaseTime-current),Math.abs(ride.phaseTime-current-period))<.00001)
    assert.equal(ride.loading,ride.phaseTime<8)
    for(let k=0;k<n;k++){
      ride.seat(k,pose)
      const {position:p,right:r,forward:f,up:u}=pose
      assert(Math.abs(f.lengthSq()-1)<1e-6&&Math.abs(u.lengthSq()-1)<1e-6)
      assert(a.crossVectors(f,u).distanceTo(r)<1e-6)
      body.getMatrixAt(swing?k>>1:k,check)
      surface.set(swing?(k%2?-.49:.49):0,0,0).applyMatrix4(check).add(world)
      assert(surface.distanceTo(p)<.00001)
      if(current<8){
        const angle=(swing?(k>>1)/24:(k%12+(k>=12?.5:0))/12)*Math.PI*2
        const radius=swing?10.25+(k%2?-.49:.49):k<12?13.95:8.56
        assert(a.set(x+Math.sin(angle)*radius,swing?1:1.493,-1095+Math.cos(angle)*radius).distanceTo(p)<.00001)
      }
      if(k===0){
        min=Math.min(min,p.y);max=Math.max(max,p.y)
        if(i>0){
          delta.subVectors(p,old).divideScalar(dt)
          speed=Math.max(speed,delta.length())
          acc=Math.max(acc,delta.distanceTo(prev)/dt)
          angular=Math.max(angular,u.angleTo(up),f.angleTo(forward))
          prev.copy(delta)
        }
        old.copy(p);up.copy(u);forward.copy(f)
      }else nearest=Math.min(nearest,old.distanceTo(p))
    }
    ride.update(dt,true)
  }
  console.log(key,{min,max,speed,acc,angular,nearest})
  assert(min>.9&&max>(swing?15:4.7))
  assert(speed<(swing?18:10)&&angular<.025&&nearest>(swing?.97:3))
  assert(ride.seat(0,pose).position.distanceTo(old)<.0001)
  ride.reset()
  assert.equal(ride.phaseTime,original)
  assert(ride.seat(0,pose).position.equals(initial.position))
  ride.update(15,true)
  const start=ride.seat(0,frame())
  ride.reset()
  for(let i=0;i<15*120;i++)ride.update(1/120,false)
  ride.update(0,true)
  assert(ride.seat(0,pose).position.distanceTo(start.position)<.00001)
  assert(mid.collapse(key));assert(!mid.collapse(key))
  const phase=ride.phaseTime
  mid.update(2,1,true)
  assert.equal(ride.phaseTime,phase)
  assert(!body.parent.visible)
  mid.reset()
  assert(body.parent.visible)
  assert(ride.seat(0,pose).position.equals(initial.position))
}
run('orbit',-64,24,40);run('swings',-151,48,37)
const near=stats()
mid.update(.2,1,false);const far=stats()
assert(near.calls<=18&&near.triangles<80000)
assert(far.calls<=9&&far.triangles<10000)
console.log('ROUND RIDES OK',{near,far})
if(!process.argv.includes('--shots'))process.exit(0)

const {chromium}=await import('playwright-core')
const {build}=await import('esbuild')
const folder=resolve('artifacts/v26/round')
mkdirSync(folder,{recursive:true})
const js=await build({stdin:{contents:`
import * as T from 'three'
import {makeView} from '../src/view.js'
import {makeWheel} from '../src/wheel25.js'
import {midway} from '../src/midway25.js'
window.ready=(async()=>{
  const canvas=document.querySelector('canvas'),view=await makeView(canvas)
  const {scene,camera}=view
  view.weather.set('clear',true)
  const group=new T.Group()
  group.position.set(-151,0,-1178)
  scene.add(group)
  const w=makeWheel(group),mid=midway(scene,()=>{})
  const floor=new T.Mesh(new T.BoxGeometry(416,5,208),new T.MeshStandardMaterial({color:0xc9a183,roughness:.8}))
  floor.receiveShadow=true
  floor.position.set(-208,-2.505,-1132)
  scene.add(floor)
  window.show=([ride,time,night,cam,look])=>{
    const a=mid.rides[ride],origin=new T.Vector3(ride==='swings'?-151:-64,0,-1095)
    mid.reset();mid.update(a.period-a.phaseTime+time,+night,true)
    w.update(time,+night,true)
    camera.up.set(0,1,0)
    if(cam){
      camera.position.set(...cam).add(origin)
      camera.lookAt(new T.Vector3(...look).add(origin))
    }else{
      const {position,up,forward,right}=a.seat(0,{position:new T.Vector3(),forward:new T.Vector3(),right:new T.Vector3(),up:new T.Vector3()})
      camera.position.copy(position).addScaledVector(up,.86).addScaledVector(forward,.23)
      camera.up.lerp(up,.48).normalize()
      const dir=forward.clone().addScaledVector(right,ride==='swings'?.37:.36)
      dir.y-=ride==='swings'?.18:.09
      camera.lookAt(camera.position.clone().add(dir))
    }
    camera.fov=cam?49:76;camera.updateProjectionMatrix()
    view.sunset(night)
    view.shadow()
    view.render(time,camera.position,0,0,new T.Vector3())
    return true
  }
  return true
})()
`,resolveDir:resolve('test')},bundle:true,write:false,format:'iife',target:'es2022'})
const file=join(folder,'view.html')
write(file,'<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><canvas></canvas><script id="sky" type="text/plain">data:image/jpeg;base64,'+read('src/textures/clouds.jpg').toString('base64')+'</script><script defer src="view.js"></script>')
write(join(folder,'view.js'),js.outputFiles[0].contents)
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
 args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 await page.goto(pathToFileURL(file).href)
 await page.evaluate(()=>window.ready)
 const shots={
   skyspin:['swings',22,1,[3,10,63],[0,20,0]],
   spinrest:['swings',1,0,[1,2.1,25],[0,3.8,0]],
   orbit:['orbit',20,0,[-23,13,39],[0,8,0]],
   orbitrest:['orbit',1,1,[-4,1.9,27],[0,3,0]],
   skyseat:['swings',1,0,[1,1.7,12.7],[.3,1.3,10]],
   orbitseat:['orbit',1,0,[2,2,17],[0,1.4,14]],
   povOrbit:['orbit',17,1],
   povSky:['swings',21,1],
   povOrbitRest:['orbit',0,0],
   povSkyRest:['swings',0,0]
 }
 for(const [id,shot] of Object.entries(shots)){
   await page.evaluate(x=>window.show(x),shot)
   assert.deepEqual(issues,[])
   await page.screenshot({path:join(folder,id+'.jpg'),quality:95})
 }
 assert.deepEqual(issues,[])
}finally{await browser.close()}
