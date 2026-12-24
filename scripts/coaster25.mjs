// node test/coaster25.mjs [--views]. Exercise the attraction in isolation.
import {strict as assert} from 'node:assert'
import * as T from 'three'
import {makeCoaster} from '../src/coaster25.js'

const g=new T.Group()
const ride=makeCoaster(g)
const source=g.children[0].geometry.attributes.position
const baseline=source.array.slice()
const start=ride.pose()
assert.equal(g.children.length,4)
assert(ride.length>690&&ride.duration>30)
assert(ride.points.length>300&&ride.supports.length>70)
const box=new T.Box3().setFromObject(g)
assert(box.min.x>=-79&&box.max.x<=79&&box.min.z>=-72&&box.max.z<=72)
assert(box.max.y<=60&&box.min.y>=-.01)
const tr=g.children.at(-1),m=new T.Matrix4(),o=new T.Vector3(),a=new T.Vector3()
const rails=ride.points.map((p,i)=>new T.Line3(p,ride.points[(i+1)%ride.points.length]))
const posts=ride.supports.map(s=>new T.Line3(s.a,s.b))
let maxSpeed=0,minClearance=Infinity,postClearance=Infinity,dist=Infinity,high=0,low=Infinity
let prev=start,previous=0,peakSpin=0,minU=1,leastPost,leastTrack
const count=Math.ceil(ride.duration*60),dt=ride.duration/count
for(let i=0;i<count;i++){
  ride.update(dt,i/count,true)
  const frame=ride.pose()
  const {forward,up,right,position}=frame
  assert(Math.abs(up.dot(forward))<.00001)
  assert(Math.abs(right.dot(forward))<.00001)
  assert(Math.abs(up.dot(right))<.00001)
  assert(Math.abs(up.length()-1)<.00001)
  maxSpeed=Math.max(maxSpeed,position.distanceTo(prev.position)/dt)
  peakSpin=Math.max(peakSpin,prev.up.angleTo(up),prev.forward.angleTo(forward))
  minU=Math.min(minU,up.y)
  high=Math.max(high,position.y);low=Math.min(low,position.y)
  if(i%3===0){
    for(const rail of rails){
      const d=rail.closestPointToPoint(position,true,a).distanceTo(position)
      if(d<minClearance){minClearance=d;leastTrack=position.toArray()}
    }
    for(const post of posts){
      const d=post.closestPointToPoint(position,true,a).distanceTo(position)
      if(d<postClearance){postClearance=d;leastPost=position.toArray()}
    }
  }
  for(let k=0;k<12;k++){
    tr.getMatrixAt(k,m)
    const p=o.setFromMatrixPosition(m)
    const f=ride.pose(Math.floor(k/6),k%6)
    assert(a.copy(p).addScaledVector(f.up,1.825).addScaledVector(f.forward,.482).distanceTo(f.position)<.00002)
    if(k%6)dist=Math.min(dist,p.distanceTo(previous))
    previous=p.clone()
  }
  prev=frame
}
console.log({length:ride.length,seconds:ride.duration,entries:ride.points.length,posts:posts.length,
  maxSpeed,high,low,leastTrack,leastPost,minClearance,postClearance,minU,peakSpin,dist})
assert(ride.pose().position.distanceTo(start.position)<.001)
assert(maxSpeed>20&&maxSpeed<40&&minU<-.98)
assert(peakSpin<.112&&dist>2.82)
assert(minClearance>1.69&&postClearance>2.05)
ride.update(1,0,false)
assert(!g.children[1].visible)
assert(ride.collapse());assert(!ride.collapse())
ride.update(.7,.5,true)
assert(ride.broken&&!ride.settled)
for(let i=0;i<202;i++)ride.update(1/60,.5,true)
assert(ride.settled)
for(const mesh of g.children.slice(0,3)){
  const vertices=mesh.geometry.attributes.position
  for(let i=0;i<vertices.count;i++)assert(vertices.getY(i)>=-.01)
}
const body=tr.geometry.attributes.position
for(let k=0;k<tr.count;k++){
  tr.getMatrixAt(k,m)
  let bottom=Infinity
  for(let i=0;i<body.count;i++)bottom=Math.min(bottom,o.fromBufferAttribute(body,i).applyMatrix4(m).y)
  assert(bottom>=0&&bottom<.08)
}
ride.reset()
assert(!ride.broken&&!ride.settled)
assert.deepEqual(source.array,baseline)
assert(ride.pose().position.equals(start.position))
console.log('RIPTIDE OK')

if(process.argv.includes('--views')){
  const {chromium}=await import('playwright-core')
  const {build}=await import('esbuild')
  const {existsSync,mkdirSync}=await import('node:fs')
  const {resolve,join}=await import('node:path')
  const out=resolve('artifacts/v25/coaster')
  mkdirSync(out,{recursive:true})
  const js=await build({stdin:{contents:`
import * as T from 'three'
import {makeCoaster} from './src/coaster25.js'
const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,16/9,.06,1100)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.07
renderer.setSize(1440,810)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
document.body.style.margin=0
document.body.appendChild(renderer.domElement)
scene.background=new T.Color(0x9db8d3)
scene.fog=new T.FogExp2(0x9eaec2,.00138)
const sun=new T.DirectionalLight(0xffe3bd,3.65)
sun.position.set(-70,144,82)
sun.castShadow=true
sun.shadow.mapSize.set(3072,3072)
Object.assign(sun.shadow.camera,{left:-106,right:106,top:106,bottom:-106,near:1,far:425})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.bias=-.00018;sun.shadow.normalBias=.055
const rim=new T.DirectionalLight(0xa6cfff,.57);rim.position.set(1,1,-2)
const hemi=new T.HemisphereLight(0xc4dfff,0xffdbbb,1.12)
scene.add(sun,sun.target,rim,hemi)
const floor=new T.Mesh(new T.PlaneGeometry(162,152),new T.MeshStandardMaterial({color:0xd9bf93,roughness:.7}))
floor.rotation.x=-Math.PI*.5;floor.receiveShadow=true;scene.add(floor)
const sea=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.MeshStandardMaterial({color:0x397083}))
sea.rotation.x=-Math.PI*.5;sea.position.y=-2;scene.add(sea)
const g=new T.Group()
scene.add(g)
const start=performance.now(),ride=makeCoaster(g)
console.log('made',performance.now()-start)
window.shoot=({cam,target,t,night=false,broken=false,far=false})=>{
  ride.reset()
  ride.update(t,Number(night),!far)
  if(broken){ride.collapse();ride.update(4,Number(night),true)}
  camera.fov=cam?43:77;camera.updateProjectionMatrix()
  if(cam){camera.up.set(0,1,0);camera.position.set(...cam);camera.lookAt(...target)}
  else{
    const {up,position,forward}=ride.pose()
    camera.up.copy(up);camera.position.copy(position);camera.lookAt(position.add(forward))
  }
  if(night){
    sun.intensity=1.39;hemi.intensity=.76;sun.color.set(0xff9592)
    scene.background.set(0x263656);scene.fog.color.set(0x474057)
  }else{
    sun.intensity=3.65;hemi.intensity=1.12;sun.color.set(0xffe3bd)
    scene.background.set(0x9db8d3);scene.fog.color.set(0x9eaec2)
  }
  renderer.render(scene,camera)
  return [renderer.info.render.calls,renderer.info.render.triangles]
}
`,resolveDir:process.cwd()},bundle:true,format:'iife',target:'es2022',write:false})
  const browser=await chromium.launch({headless:true,executablePath:[
    process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
    args:['--enable-webgl','--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1440,height:810}}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text());else if(e.type()==='log')console.log(e.text())})
    await page.addScriptTag({content:js.outputFiles[0].text})
    const poses={
      overlook:{cam:[92,84,163],target:[0,12,0],t:31},
      front:{cam:[-16,16,136],target:[-5,20,0],t:2},
      pier:{cam:[-19,4,91],target:[-3,6,57],t:.25},
      train:{cam:[-8,6.2,60.9],target:[3,5.1,57],t:0},
      side:{cam:[72,31,96],target:[-2,20,-7],t:13},
      station:{t:.2},crest:{t:32.65},inversion:{t:43},enter:{t:40.8},
      night:{cam:[0,57,152],target:[0,16,0],t:2,night:true},
      far:{cam:[22,128,245],target:[0,17,0],t:0,far:true},
      wreck:{cam:[41,92,147],target:[0,8,0],t:3,broken:true}
    }
    for(const [name,info] of Object.entries(poses)){
      const stats=await page.evaluate(opts=>window.shoot(opts),info)
      console.log(name,stats)
      await page.screenshot({path:join(out,name+'.jpg'),quality:95})
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
