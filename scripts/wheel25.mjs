// Run from the source directory. Use --shots for the isolated lighting study.
import {strict as assert} from 'node:assert'
import * as T from 'three'
import {makeWheel} from '../src/wheel25.js'
import {existsSync,mkdirSync,readFileSync as read,writeFileSync as write} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const g=new T.Group(), w=makeWheel(g), root=g.children[0]
const [near,far]=root.children
function stats(layer){
  return [layer.children.length,layer.children.reduce((sum,m)=>sum+m.count*m.geometry.index.count/3,0)]
}
assert(stats(near)[0]<=15&&stats(near)[1]<88000)
assert(stats(far)[0]<=12&&stats(far)[1]<24000)
const mesh=near.children.find(m=>m.name==='Cabin frame')
const m=new T.Matrix4(),v=new T.Vector3(),y=new T.Vector3(0,1,0),tmp=new T.Vector3()
function pose(){
  return near.children.flatMap(m=>[...m.instanceMatrix.array])
}
const intact=pose()
assert.equal(w.state,'intact')
assert.equal(w.cabins.length,32)
for(let t=0;t<=112;t++){
  w.update(t===0?0:1,t/112,t%2===0)
  assert.equal(near.visible,t%2===0)
  assert.equal(far.visible,t%2!==0)
  for(const [i,p] of w.cabins.entries()){
    const a=2*Math.PI*(t/112+i/32)
    assert(v.set(50.2*Math.cos(a),58+50.2*Math.sin(a)-1.96,0).distanceTo(p)<1e-5)
    assert(p.y-1.231>4.2)
    mesh.getMatrixAt(i,m)
    assert(tmp.setFromMatrixPosition(m).distanceTo(p)<1e-5)
    assert.equal(tmp.copy(y).transformDirection(m).distanceTo(y),0)
  }
}
w.reset()
assert.deepEqual(pose(),intact)
function validate(layer){
  const box=new T.Box3(),part=new T.Box3()
  for(const node of layer.children){
    if(!node.geometry.boundingBox)node.geometry.computeBoundingBox()
    for(let i=0;i<node.count;i++){
      node.getMatrixAt(i,m)
      assert(m.elements.every(Number.isFinite))
      assert(Math.abs(m.determinant()-1)<1e-5)
      box.union(part.copy(node.geometry.boundingBox).applyMatrix4(m))
    }
  }
  return box
}
const envelope=validate(near)
console.log('Envelope',envelope.min.toArray(),envelope.max.toArray())
assert(envelope.min.y>-.005)
function testFall(offset){
  w.reset();w.update(offset,.7,true)
  const before=pose()
  assert(w.collapse());assert(!w.collapse())
  assert.equal(w.state,'falling')
  w.update(0,.7,true)
  const start=pose()
  for(let i=0;i<start.length;i++)assert(Math.abs(start[i]-before[i])<1e-5)
  let x=0,z=0,floor=0
  for(let frame=0;frame<145;frame++){
    w.update(.05,.4,true)
    const box=validate(near)
    x=Math.max(x,-box.min.x,box.max.x)
    z=Math.max(z,-box.min.z,box.max.z)
    // Oriented truss AABBs extend past their tips while they fall.
    // Test the actual vertices against ground instead of the empty corners.
    for(const obj of near.children){
      const vertices=obj.geometry.attributes.position
      for(let i=0;i<obj.count;i++){
        obj.getMatrixAt(i,m)
        const e=m.elements
        if(e[13]>32)continue
        for(let j=0;j<vertices.count;j++){
          const y=e[1]*vertices.getX(j)+e[5]*vertices.getY(j)+e[9]*vertices.getZ(j)+e[13]
          floor=Math.min(floor,y)
        }
      }
    }
  }
  const last=pose()
  w.update(12,.1,true)
  assert.equal(w.state,'down')
  assert.deepEqual(pose(),last)
  const box=validate(near)
  console.log('Fall',offset,'m',x,z,floor,'settled',box.max.y)
  assert(box.max.y<17)
  assert(x<=58&&z<=23&&floor>-.001)
}
for(const t of [0,2.31,13.7])testFall(t)
w.reset()
assert.equal(w.state,'intact')
assert.deepEqual(pose(),intact)
console.log('SUNDIAL OK',stats(near),stats(far))
if(!process.argv.includes('--shots'))process.exit(0)

const {chromium}=await import('playwright-core')
const {build}=await import('esbuild')
const folder=resolve('artifacts/v25/wheel')
mkdirSync(folder,{recursive:true})
const js=await build({stdin:{contents:`
import * as T from 'three'
import {makeView} from '../src/view.js'
import {makeWheel} from '../src/wheel25.js'
window.ready=(async()=>{
  const canvas=document.querySelector('canvas'),view=await makeView(canvas)
  const {scene,camera}=view
  view.weather.set('clear',true)
  const group=new T.Group()
  group.position.set(-151,0,-1178)
  scene.add(group)
  const w=makeWheel(group)
  const floor=new T.Mesh(new T.BoxGeometry(416,5,208),new T.MeshStandardMaterial({color:0x9c948b,roughness:.8}))
  floor.receiveShadow=true
  floor.position.set(-208,-2.505,-1132)
  scene.add(floor)
  window.show=([x,y,z,tx,ty,tz,time,night,near,fall])=>{
    camera.position.set(x,y,z).add(group.position)
    camera.lookAt(new T.Vector3(tx,ty,tz).add(group.position))
    w.reset();w.update(time,night,near)
    if(fall){w.collapse();w.update(fall,night,near)}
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
   day:[39,25,118,0,52,0,2.16,0,true],
   dusk:[-13,1.8,94,0,43,0,12.7,1,true],
   side:[92,74,85,0,51,0,19.5,0,true],
   skyline:[0,115,267,0,56,0,5,1,false],
   station:[4,2,27,0,6,0,1.62,0,true],
   cabin:[-56,60,8,-49,55,0,.1,1,true],
   bearing:[8,43,36,0,58,0,12.2,0,true],
   fall:[21,37,97,0,36,0,2.4,0,true,2.45],
   ruins:[19,31,57,0,4,0,2.4,0,true,7.2]
 }
 for(const [id,shot] of Object.entries(shots)){
   await page.evaluate(x=>window.show(x),shot)
   assert.deepEqual(issues,[])
   await page.screenshot({path:join(folder,id+'.jpg'),quality:96})
 }
 assert.deepEqual(issues,[])
}finally{await browser.close()}
