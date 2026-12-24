import * as T from 'three'
import {guestRenderer} from '../src/guests26.js'
import {strict as assert} from 'node:assert'
import {existsSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),viewer=v(),scene=new T.Scene()
const renderer=guestRenderer(scene),root=scene.getObjectByName('Northstar • guests')
const people=Array.from({length:256},(_,id)=>({
  id,position:v(id*.434,0,3*Math.sin(id)),forward:v(0,0,1),up:v(0,1,0),right:v(-1,0,0),
  seat:id%3?0:1,walk:id%2,step:id,cheer:id%4*.33,panic:id%15===0?1:0,ride:'swings',
  ticket:id%11?0:1,staff:id%13===0
}))
const meshes=root.children
assert.equal(meshes.length,4)
for(const m of meshes){
  const g=m.geometry
  assert.ok(m.isInstancedMesh)
  assert.ok(g.index.array.every(v=>v<g.attributes.position.count))
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
  const meta=g.attributes.jointDye
  if(meta)for(let i=0;i<meta.count;i++){
    assert.ok(meta.getX(i)<14&&meta.getY(i)<8&&meta.getZ(i)<=9)
  }
}
const shader={vertexShader:T.ShaderLib.lambert.vertexShader,uniforms:{}}
meshes[0].material.onBeforeCompile(shader)
const texture=shader.uniforms.guests.value
const floats=texture.image.data
const step=texture.image.width*4
renderer.draw(people,viewer,0)
assert.equal(renderer.stats.visible,256)
assert.equal(renderer.stats.staff,20)
assert.equal(renderer.stats.seated,86)
assert.ok(renderer.stats.close>0&&renderer.stats.far>0)
const mat=new T.Matrix4(),l=v(),r=v()
let peak=0
for(let n=0;n<11;n++){
  viewer.z=n*16
  for(const a of people){a.step+=.91;a.seat=n/10}
  renderer.draw(people,viewer,n*.153)
  let count=0,calls=0
  for(const mesh of meshes){
    if(!mesh.visible)continue
    count+=mesh.geometry.index.count*mesh.count/3
    calls++
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,mat)
      assert.ok(mat.elements.every(Number.isFinite))
      assert.ok(mat.determinant()>0)
    }
  }
  assert.equal(count,renderer.stats.triangles);assert.equal(calls,renderer.stats.draws)
  assert.ok(count<=155000&&calls<=4)
  peak=Math.max(peak,count)
  assert.ok(floats.every(Number.isFinite))
  for(let k=0;k<256;k++)for(let j=0;j<14;j++){
    const a=step*k+j*12
    l.fromArray(floats,a);r.fromArray(floats,a+4)
    assert.ok(Math.abs(l.lengthSq()-1)<.00001&&Math.abs(r.dot(l))<.00001)
  }
}
// Transition from the queue to a seat. The hip drops smoothly relative to
// the anchor, and the head remains upright in the seat's own frame.
const guest=people[0]
Object.assign(guest,{walk:0,panic:0,staff:false,ticket:0,seat:0,cheer:0})
viewer.set(0,0,3)
function head(){return floats[19]}
let prev=2
for(let i=0;i<=30;i++){
  guest.seat=i/30
  renderer.draw([guest],viewer,0)
  assert(head()<prev)
  prev=head()
}
assert.ok(head()>.74&&head()<.792)
guest.up.set(0,-1,0);guest.right.set(1,0,0);guest.ride='coaster'
renderer.draw([guest],viewer,0)
meshes[0].getMatrixAt(0,mat)
assert.ok(v(0,1,0).applyMatrix4(mat).y<-.95)
const resting=floats[12*12+7]
guest.cheer=1
renderer.draw([guest],viewer,0)
assert.ok(floats[12*12+7]>resting+.4)
// Keep a planted foot during the stride and draw the pass only while
// extending the corresponding hand. Confirm that two poses can update
// the same GPU row without leaking the previous guest's accessories.
Object.assign(guest,{up:v(0,1,0),right:v(-1,0,0),seat:0,walk:1,cheer:0})
for(let i=0;i<120;i++){
  guest.step=2*Math.PI*i/120
  renderer.draw([guest],viewer,i/120)
  const footY=j=>floats[(10+j)*12+7]
  assert.ok(Math.abs(Math.min(footY(0),footY(1))-.088)<.00001)
}
guest.walk=0;guest.ticket=1
renderer.draw([guest],viewer,0)
assert.equal(floats[14*12+3],1)
assert.ok(floats[12*12+11]>.41)
guest.staff=true
renderer.draw([guest],viewer,0)
assert.equal(floats[14*12+3],0)
assert.equal(floats[step-2],1)
assert.ok(floats[13*12+11]>.37)
renderer.draw([],viewer,.001)
assert.ok(!renderer.stats.draws&&!renderer.stats.visible&&meshes.every(m=>!m.count&&!m.visible))
renderer.draw(people,v(0,300,0),1);assert.equal(renderer.stats.visible,0)
for(const [i,p] of people.entries()){p.seat=i%2;p.walk=i%2?0:1}
const t=performance.now()
for(let i=0;i<720;i++)renderer.draw(people,viewer,i/60)
console.log('GUESTS OK',{peak,tiers:meshes.map(m=>m.geometry.index.count/3),t:((performance.now()-t)/720).toFixed(3)})

if(process.argv.includes('--shots')){
  const {chromium}=await import('playwright-core')
  const {build}=await import('esbuild')
  const out=resolve('artifacts/v26/guests')
  mkdirSync(out,{recursive:true})
  const js=await build({stdin:{contents:`
import * as T from 'three'
import {guestRenderer} from '../src/guests26.js'
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,16/9,.06,1100)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.05
renderer.setSize(1440,810)
document.body.style='margin:0'
document.body.appendChild(renderer.domElement)
scene.background=new T.Color(0x9db8d3)
scene.fog=new T.FogExp2(0x9eaec2,.0038)
const sun=new T.DirectionalLight(0xffe3bd,3.8)
sun.position.set(-70,144,82)
const rim=new T.DirectionalLight(0xa6cfff,1.3);rim.position.set(1,1,-1)
const hemi=new T.HemisphereLight(0xc4dfff,0xffdbbb,1.36)
scene.add(sun,sun.target,rim,hemi)
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0xc79578,roughness:.7}))
floor.rotation.x=-Math.PI*.5;floor.receiveShadow=true;scene.add(floor)
const g=guestRenderer(scene),v=(...a)=>new T.Vector3(...a),bank=new T.Group()
scene.add(bank)
const people=Array.from({length:7},(_,i)=>{
 const x=(i-3)*.827
 const chair=new T.Mesh(new T.BoxGeometry(.78,.14,.77),new T.MeshLambertMaterial({color:0xbe4f3d}))
 chair.position.set(x,1.04,-.07);bank.add(chair)
 return {position:v(x,0,0),up:v(0,1,0),forward:v(0,0,1),right:v(-1,0,0),id:5+i,step:1.55*i,ride:'swings'}
})
window.shot=({cam,target,t,seat=0,walk=0,id=0,panic=0})=>{
  camera.position.set(...cam);camera.lookAt(...target)
  bank.visible=seat>0
  people.forEach((p,i)=>{
    p.id=id+i;p.staff=!seat&&!walk&&i===5;p.seat=seat;p.cheer=i<2?0:1
    p.position.y=seat*1.11;p.walk=walk;p.panic=panic;p.ticket=(!walk&&!seat&&(i===1||i===5))?1:0
  })
  g.draw(people,camera.position,t)
  renderer.render(scene,camera)
  return [renderer.info.render.calls,renderer.info.render.triangles]
}
`,resolveDir:resolve('test')},bundle:true,format:'iife',target:'es2022',write:false})
  const browser=await chromium.launch({headless:true,executablePath:[
    process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
    args:['--enable-webgl']})
  try{
    const page=await browser.newPage({viewport:{width:1440,height:810}}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    await page.addScriptTag({content:js.outputFiles[0].text})
    const poses={
      queue:{cam:[1,1.65,5.95],target:[0,.95,0],id:5,t:2.7},
      guests:{cam:[.4,1.45,3.35],target:[.7,1.21,0],id:15,t:.4},
      staff:{cam:[1.95,1.45,2.1],target:[1.61,1.23,0],id:12,t:.8},
      lift:{cam:[3,2.5,5.98],target:[0,1.41,0],t:1.3,id:8,seat:1},
      cheer:{cam:[-.73,1.56,3.6],target:[-.81,1.57,0],t:2.09,id:64,seat:1},
      stroll:{cam:[4.35,1.39,4.76],target:[0,.97,0],t:1.28,id:23,walk:1},
      jog:{cam:[2,1.39,5.8],target:[0,.97,0],t:1.28,id:47,walk:1,panic:1},
    }
    for(const [name,info] of Object.entries(poses)){
      const stats=await page.evaluate(opts=>window.shot(opts),info)
      console.log(name,stats)
      await page.screenshot({path:join(out,name+'.jpg'),quality:95})
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
