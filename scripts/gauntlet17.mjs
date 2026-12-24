import { embed19 } from '../scripts/embed19.mjs'
// Run with --studio for isolated captures of the production poses.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {build} from 'esbuild'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {Scene,Vector3 as V} from 'three'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'

const rig=createHero(new Scene()),p=new V()
rig.update(1,{suit:0,showcase:true})
let minSeparation=Infinity,clearance=Infinity,minFloor=Infinity,handTriangles=0
const contact=[]
function handHeight(limb){
  let low=Infinity
  limb.wrist.traverseVisible(m=>{
    if(!m.isMesh||m.material!==rig.material)return
    const a=m.geometry.attributes.position.array,e=m.matrixWorld.elements
    for(let i=0;i<a.length;i+=3)low=Math.min(low,e[1]*a[i]+e[5]*a[i+1]+e[9]*a[i+2]+e[13])
  })
  return low
}
for(const limb of rig.limbs){
  const {wrist,thumb,thumbTip,knuckles,tips,distal,palm,s}=limb
  const digits=[thumb,thumbTip,knuckles,tips,distal]
  assert.deepEqual(palm.position.toArray(),[0,-.058,-.048])
  assert.equal(thumbTip.parent,thumb)
  assert.equal(distal.parent,tips)
  const meshes=[]
  wrist.traverseVisible(m=>{if(m.isMesh&&m.material===rig.material)meshes.push(m)})
  assert.equal(meshes.length,6,'One batch per moving row of armour')
  for(const m of meshes){
    const g=m.geometry
    assert(g.index.array.every(i=>i<g.attributes.position.count))
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
    handTriangles+=g.index.count/3
  }
  for(let n=0;n<=100;n++){
    limb.flex(n/100)
    wrist.updateWorldMatrix(true,true)
    const inverse=wrist.matrixWorld.clone().invert()
    const toWrist=part=>inverse.clone().multiply(part.matrixWorld)
    const thumbPose=toWrist(thumbTip),fingerPose=toWrist(distal)
    const indexTip=new V(.042*s,-.021,0).applyMatrix4(fingerPose)
    const thumbEnd=new V(0,-.039,0).applyMatrix4(thumbPose)
    if(!n)assert(thumbEnd.x*s>.072&&indexTip.y<-.18,'Hand opens on the correct side')
    if(n===100)assert(Math.abs(thumbEnd.x)<.016&&indexTip.y>-.08&&thumbEnd.z<indexTip.z-.02,'Thumb tucks across the folded fingers')
    // Track the whole thumb segment as it sweeps across the index fingertip.
    for(let i=0;i<=16;i++)minSeparation=Math.min(minSeparation,
      indexTip.distanceTo(p.set(0,-.039*i/16,0).applyMatrix4(thumbPose)))
    for(const digit of digits){
      const mesh=digit.children.find(m=>m.isMesh&&m.material===rig.material)
      const points=mesh.geometry.attributes.position,mat=toWrist(mesh)
      for(let i=0;i<points.count;i++){
        p.fromBufferAttribute(points,i).applyMatrix4(mat)
        if(Math.hypot(p.x,p.y+.058)<.02)clearance=Math.min(clearance,-p.z-.044)
      }
    }
  }
}
assert(minSeparation>.018,'Thumb crosses the index fingertip')
assert(Number.isFinite(clearance)&&clearance>=0,'Fingers enter the centre of the glowing emitter')
assert(handTriangles<11000,'Hands exceed the triangle budget')
for(let suit=0;suit<suits.length;suit++){
  rig.update(1,{suit,showcase:true})
  const arc=rig.palms[1].children.find(m=>m.material?.name==='Drive ribbons')
  rig.update(.016,{time:.48,suit,action:'punch',phase:.48,grounded:true})
  assert(arc.visible&&arc.position.y<-.04&&Math.abs(arc.rotation.x+Math.PI/2)<.001)
  rig.update(.016,{time:.49,suit,action:'beam',phase:.7,aim:1,fire:1,grounded:true})
  assert(arc.visible&&arc.position.length()===0&&arc.rotation.x===0,'Palm arc did not reset after punch')
  rig.update(1,{suit,showcase:true})
  for(let frame=0;frame<=60;frame++){
    rig.update(.91/60,{time:frame/60,suit,action:'backroll',phase:frame/60,grounded:true})
    for(const limb of rig.limbs)minFloor=Math.min(minFloor,handHeight(limb))
  }
  rig.update(1,{suit,showcase:true})
  for(let n=0;n<30;n++)rig.update(1/60,{time:n/60,suit,kneel:1,grounded:true})
  contact.push(handHeight(rig.limbs[1]))
  rig.update(1,{suit,showcase:true})
  assert.equal(rig.limbs[1].wrist.position.y,-.287,'Cuff stayed compressed after contact')
}
assert(minFloor>-.003,'Hand passes through the floor in a roll')
const touchdown=[Math.min(...contact),Math.max(...contact)]
assert(touchdown[0]>=0&&touchdown[1]<.003,'Landing glove missed the ground')
console.log('GAUNTLETS OK',{handTriangles,minSeparation,clearance,minFloor,touchdown,suits:suits.length})
if(process.argv.includes('--studio'))await studio(process.argv[3]||'after')
async function studio(label){
assert(/^[a-z0-9-]+$/.test(label))
const out=fileURLToPath(new URL('./v17/armor/',import.meta.url))
mkdirSync(out,{recursive:true})
const js=await build({stdin:{contents:`
import * as T from 'three'
import {createHero} from './src/hero.js'
import {hangarLights} from './src/hangar.js'
const heroScene=new T.Scene(),hero=createHero(heroScene)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.12
renderer.setSize(1800,1200)
document.body.appendChild(renderer.domElement)
const hand=new T.Scene(),hdr=hangarLights()
for(const scene of [heroScene,hand]){
  scene.background=new T.Color(0x101b2a)
  scene.environment=hdr
  scene.environmentIntensity=.66
  const soft=new T.DirectionalLight(0xffeddb,3.8)
  const rim=new T.DirectionalLight(0x9edaff,4.6)
  soft.position.set(.9,1,-1)
  rim.position.set(-1,1,1)
  scene.add(soft,rim,new T.HemisphereLight(0xfffffa,0xb0cbff,1.14))
}
const v=(x,y,z)=>new T.Vector3(x,y,z),cam=new T.PerspectiveCamera(26,1,.004,40)
const cases={
  stand:{showcase:true},
  punch:{action:'punch',phase:.48,grounded:true},
  guard:{action:'block',phase:.64,grounded:true},
  beam:{action:'beam',phase:.65,fire:1,aim:1,grounded:true},
  boost:{fly:1,boost:1,speed:91},
  sprint:{grounded:true,run:1,sprint:1,speed:12.65},
  hover:{fly:1,speed:0},
  idle:{grounded:true},
}
function show(mode,suit=0) {
  hero.update(1,{showcase:true,suit})
  for(let f=0;f<42;f++)hero.update(1/60,{time:1+f/60,action:'idle',suit,...cases[mode]})
}
function frame(i,scene,view,at,size){
  const x=i%3*600,y=i<3?600:0
  renderer.setViewport(x,y,600,600)
  renderer.setScissor(x,y,600,600)
  renderer.setScissorTest(true)
  cam.position.copy(view.normalize().multiplyScalar(size/(2*Math.tan(cam.fov*Math.PI/360))).add(at))
  cam.lookAt(at)
  renderer.render(scene,cam)
}
window.test=(set)=>{
  const frames=[]
  const looks=[
    ['stand',[-.7,-.45,1]],['punch',[.8,-.52,-1]],['guard',[-.25,-1,.27]],
    ['beam',[.4,-.17,-1]],['idle',[-1,-.38,.35]],['boost',[.68,-.46,1]]
  ]
  const poses=[
    ['stand',[1,0,-1.7]],['punch',[.36,-.31,-1]],['guard',[.76,.18,-1]],
    ['sprint',[1,0,-.8]],['beam',[.8,.4,-1]],['boost',[0,.45,1]]
  ]
  const variants=[
    ['stand',[-.66,-.4,1],11],['beam',[.32,-.27,-1],12],['stand',[.58,-.34,-1],3],
    ['punch',[-.18,-.83,.57],10],['idle',[1,-.23,-.68],2],['hover',[.5,-.51,1],14]
  ]
  const joins=[
    ['stand',[1,0,0]],['guard',[.64,-.34,-1]],['beam',[.32,-.61,1]],
    ['idle',[-1,-.35,.17]],['boost',[.73,-.51,1]],['punch',[-.7,-.2,-1]]
  ]
  const selected=set==='poses'?poses:set==='variants'?variants:set==='joins'?joins:looks
  selected.forEach(([mode,dir,suit],i)=>{
    show(mode,suit)
    const limb=hero.limbs[set==='joins'&&i>=3?0:1]
    if(set==='poses'){
      frame(i,heroScene,v(...dir),hero.pivot.getWorldPosition(v()).add(v(0,.26,-.04)),1.57)
    }else{
      const inv=(set==='joins'?limb.elbow:limb.wrist).matrixWorld.clone().invert()
      const unit=new T.Group()
      limb.elbow.traverseVisible(o=>{
        if(!o.isMesh||o.material!==hero.material)return
        const part=new T.Mesh(o.geometry,o.material)
        part.matrixAutoUpdate=false
        part.matrix.multiplyMatrices(inv,o.matrixWorld)
        unit.add(part)
      })
      hand.add(unit)
      if(set==='joins')frame(i,hand,v(...dir),v(0,-.19,0),.55)
      else frame(i,hand,v(...dir),v(0,-.08,-.012),.265)
      hand.remove(unit)
    }
    frames.push({mode,triangleCount:renderer.info.render.triangles,draws:renderer.info.render.calls})
  })
  return frames
}
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,define:{...embed19(label==='v18'?[]:['titan']),DEBUG:'false'},write:false,format:'iife',target:'es2022'})
const file=out+'studio.html'
writeFileSync(file,'<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><script defer src="studio.js"></script>')
writeFileSync(out+'studio.js',js.outputFiles[0].contents)
const browser=await chromium.launch({headless:true,
  executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
  args:['--enable-webgl','--enable-unsafe-swiftshader']})
const issues=[]
try{
  const page=await newGamePage(browser,{viewport:{width:1800,height:1200}})
  page.on('pageerror',e=>issues.push(e.message))
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  await page.goto(pathToFileURL(file).href)
  assert.deepEqual(issues,[])
  for(const set of ['hand','poses','variants','joins']){
    const frames=await page.evaluate(set=>window.test(set),set)
    console.log(set,frames[0],frames.at(-1))
    await page.screenshot({path:out+label+'-'+set+'.jpg',quality:94})
  }
  assert.deepEqual(issues,[])
}finally{
  await browser.close()
}
}
