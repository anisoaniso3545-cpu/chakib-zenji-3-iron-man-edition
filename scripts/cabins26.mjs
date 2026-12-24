// Test boarding height and seat clearance on the actual instanced geometry.
import {strict as assert} from 'node:assert'
import * as T from 'three'
import {makeWheel} from '../src/wheel25.js'
import {existsSync,mkdirSync,readFileSync as read,writeFileSync as write} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const group=new T.Group(),wheel=makeWheel(group),[near,far]=group.children[0].children
const V=T.Vector3,side=new T.MeshBasicMaterial({side:T.DoubleSide})
const batches=(key,layer=near)=>layer.children.filter(o=>o.name.startsWith(key)).map(o=>new T.Mesh(o.geometry,side))
const cabin=batches('Cabin '),station=batches('Station ')
function distance(p,dir,objects){
  return new T.Raycaster(p,dir).intersectObjects(objects,false)[0]?.distance??Infinity
}
function floor(x,y,z,objects){return y-distance(new V(x,y,z),new V(0,-1,0),objects)}
for(const x of [-.64,.64]){
  assert(Math.abs(floor(x,.03,-.38,cabin)+.35)<1e-5,'missing seat or seat height drift')
  assert(Math.abs(floor(x,-.57,.14,cabin)+.85)<1e-5,'missing floor under shoes')
  for(const z of [-.51,-.381,-.2])assert(distance(new V(x,-.348,z),new V(0,1,0),cabin)>1.21)
  assert(distance(new V(x,.471,-.38),new V(0,0,1),cabin)===Infinity,'blocked passenger view')
}
// A continuous clear opening between hand rails, corner columns and threshold.
for(let i=0;i<13;i++)for(let j=0;j<20;j++){
  const origin=new V((i-6)*.139,-.833+.09*j,1.94)
  assert(distance(origin,new V(0,0,-1),cabin)>1.80,'front boarding path obstructed')
}
let clearance=Infinity
for(const x of [-2.2,0,2.2])for(let i=0;i<=113;i++){
  const z=1.68+.02*i,y=4.2+Math.min(.48,(4-z)*.24)
  const surface=floor(x,5.6,z,station)
  assert(Math.abs(surface-y)<.051,'boarding ramp not connected')
  clearance=Math.min(clearance,distance(new V(x,surface+.01,z),new V(0,1,0),station))
}
assert(clearance>1.92)
// Clip the rim triangles to the boarding side, then take the radial extremum
// of their vertices and cut edges. This bounds every rotation, even between
// animation frames. A passenger may be inside the moving doorway at z=1.54.
let low=Infinity
for(const layer of [near,far])for(const mesh of batches('Rim ',layer)){
  const {index,attributes:{position:p}}=mesh.geometry
  const inspect=(x,y)=>{low=Math.min(low,58-Math.hypot(x+47,y))}
  for(let i=0;i<index.count;i++){
    const a=index.getX(i),b=index.getX(i%3===2?i-2:i+1)
    const z=p.getZ(a),w=p.getZ(b)
    if(z>=1.54)inspect(p.getX(a),p.getY(a))
    if((z>=1.54)!==(w>=1.54)){
      const u=(1.54-z)/(w-z)
      inspect(p.getX(a)*(1-u)+p.getX(b)*u,p.getY(a)*(1-u)+p.getY(b)*u)
    }
  }
}
assert(low>6.70&&Number.isFinite(low),'wheel intrudes into boarding path')
const sill=wheel.cabins[24].y+floor(0,0,1.54,cabin)
assert(sill-4.68<.32&&sill>4.68)
console.log('CABINS OK',{sill,minimumRimHeight:low,stationClearance:clearance,seats:wheel.cabins.length*2})

if(!process.argv.includes('--shots'))process.exit(0)

const {chromium}=await import('playwright-core')
const {build}=await import('esbuild')
const folder=resolve('artifacts/v26/cabins')
mkdirSync(folder,{recursive:true})
const js=await build({stdin:{contents:`
import * as T from 'three'
import {makeView} from '../src/view.js'
import {guestRenderer} from '../src/guests26.js'
import {makeWheel} from '../src/wheel25.js'
window.ready=(async()=>{
  const canvas=document.querySelector('canvas'),view=await makeView(canvas)
  const {scene,camera}=view
  view.weather.set('clear',true)
  const group=new T.Group()
  group.position.set(-151,0,-1178)
  scene.add(group)
  const w=makeWheel(group),actors=guestRenderer(scene)
  const floor=new T.Mesh(new T.BoxGeometry(416,5,208),new T.MeshStandardMaterial({color:0x9c948b,roughness:.8}))
  floor.receiveShadow=true
  floor.position.set(-208,-2.505,-1132)
  scene.add(floor)
  window.show=([x,y,z,tx,ty,tz,time,night,near,fall])=>{
    camera.position.set(x,y,z).add(group.position)
    camera.lookAt(new T.Vector3(tx,ty,tz).add(group.position))
    w.reset();w.update(time,night,near)
    if(fall){w.collapse();w.update(fall,night,near)}
    const seated=w.cabins.flatMap((p,i)=>[-1,1].map((side,j)=>({
      id:i*2+j,ride:'wheel',seat:1,step:0,walk:0,cheer:0,
      position:p.clone().add(group.position).add(new T.Vector3(side*.64,-.35,-.38)),
      up:new T.Vector3(0,1,0),right:new T.Vector3(-1,0,0),forward:new T.Vector3(0,0,1)
    })))
    actors.draw(seated,camera.position,time)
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
 const page=await browser.newPage({viewport:{width:1600,height:1000}})
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 await page.goto(pathToFileURL(file).href)
 await page.evaluate(()=>window.ready)
 const shots={
   platform:[-1.6,6.45,7.36,0,5.68,0,0,0,true],
   doorway:[.1,6.3,1.986,0,5.801,-.35,0,0,true],
   marquee:[.964,3.8,20.8,-1.23,6.2,0,0,1,true],
   seats:[-53.87,57.36,3.782,-50.2,56.04,0,0,1,true],
   gold:[-51.233,56.26,1.96,-50.2,56.11,-.301,0,1,true],
   load:[1.77,6.065,3.46,0,5.66,.102,0,0,true]
 }
 for(const [id,shot] of Object.entries(shots)){
   await page.evaluate(x=>window.show(x),shot)
   assert.deepEqual(issues,[])
   await page.screenshot({path:join(folder,id+'.jpg'),quality:96})
 }
 assert.deepEqual(issues,[])
}finally{await browser.close()}
