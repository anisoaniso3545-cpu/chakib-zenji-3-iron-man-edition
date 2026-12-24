import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V,Matrix4,BoxGeometry,MeshBasicMaterial} from 'three'
import {createCity} from '../src/city.js'
import {createWrecks} from '../src/wrecks.js'

// CPU-only scene graph. The drawing calls just paint textures and are
// irrelevant to the geometry, collision and motion assertions below.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({
  createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})
},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
// Compare the actual rendered instances in sedan coordinates. The same
// corner is struck after a 90 degree turn, then mirrored and hit harder.
const stub={geo:new BoxGeometry(),mat:new MeshBasicMaterial()}
function crush(side,heading,radius){
  const group=new Scene(),wrecks=createWrecks(group,group,{
    wheel:stub,rim:stub,livery:stub,cabRoof:stub,shade:stub
  })
  const car={id:71,x:0,y:.8,z:0,w:1.94,d:4.6,h:1.6,paint:0xffac20,parts:[],heading}
  const p=new V(.77*side,.67,2.2).applyAxisAngle(new V(0,1,0),heading)
  wrecks.hit(car,p,radius,new V(0,.8,0).sub(p).normalize())
  wrecks.update(0,()=>0,new Set())
  const panels=group.getObjectByName('Auto · plate'),body=car.wreck.pose
  const inverse=body.clone().invert(),m=new Matrix4()
  const corners={}
  for(let i=0;i<panels.count;i++){
    panels.getMatrixAt(i,m)
    m.premultiply(inverse)
    assert(m.determinant()>0)
    const v=new V().setFromMatrixPosition(m)
    if(v.x>.62&&v.z>1&&v.z<1.6)corners.front=v
    if(v.x>.62&&v.z< -1.5&&v.z> -1.8)corners.rear=v
  }
  const from=new V(.82,.6,3).applyMatrix4(body),d=new V(0,0,-1).transformDirection(body)
  const next=wrecks.trace(car.wreck,from,d,6,0)
  assert(next&&next.normal.dot(d)<-.99)
  return {...corners,distance:next.distance}
}
const near=crush(1,0,1),turned=crush(1,Math.PI*.5,1),far=crush(-1,0,1),strong=crush(1,0,9)
assert(near.front.distanceTo(turned.front)<1e-5)
assert(near.front.distanceTo(far.front)>.14)
assert(near.rear.distanceTo(strong.rear)<1e-5)
assert(near.front.z-strong.front.z>.1)
assert(near.distance-far.distance>.2&&strong.distance-near.distance>.15)
assert(Math.abs(near.distance-turned.distance)<1e-5)
console.log('crumple OK — corner recession, heading, pressure, opposite panel and collision depth')
const scene=new Scene(),city=createCity(scene),events=[]
scene.userData.onWreck=(first,live)=>events.push({first,live})
const step=(count,dt=1/60,road=city.ground)=>{
  for(let i=0;i<count;i++)city.update(dt,dt*i,road)
}
const front=new V(6.34,.6,320),forward=new V(0,0,-1),center=new V(6.34,.75,314.22)
const hit=(y=.6)=>city.ray(front.clone().setY(y),forward,10)
const target=hit()
const bodies=()=>scene.getObjectByName('Auto · bar')
const active=()=>{
  scene.traverse(m=>{
    if(!m.isInstancedMesh||!m.name.startsWith('Auto · '))return
    assert.ok(m.count<=m.instanceMatrix.count)
    assert.ok(m.instanceMatrix.array.every(Number.isFinite),m.name+' pose')
    assert.ok(m.instanceColor.array.every(Number.isFinite),m.name+' tint')
  })
}
assert.ok(target&&target.distance<5)
assert.equal(city.damage(target.point,1,forward),1)
step(1)
assert.equal(events.length,1)
assert.notEqual(events[0].first,events[0].live)
assert.equal(city.wreckStats.wheels,1)
assert.equal(city.wreckStats.hoods,1)
assert.equal(city.wreckStats.doors,1)
assert.ok(city.wreckStats.particles>0)
assert.ok(bodies().count>0)
assert.equal(hit().id,target.id)
assert.equal(city.damage(hit().point,1,forward),1)
step(2)
assert.equal(hit(1.37),null)
assert.equal(city.damage(hit().point,1,forward),1)
step(16)
assert.equal(events.length,1)
assert.equal(city.wreckStats.wheels,4)
assert.equal(city.wreckStats.doors,4)
assert.equal(city.wreckStats.stages[2],1)
assert.equal(hit().id,target.id)
assert.equal(city.damage(hit().point,.4,forward),0)
step(320)
assert.equal(city.wreckStats.particles,0)
assert.equal(city.wreckStats.rolling,0)
assert.ok(bodies().count>0)
active()
city.gust(center,3)
assert.ok(city.airborneCars>0)
const before=events[0].live.clone()
step(18)
assert.ok(events[0].live.distanceTo(before)>1)
step(360)
assert.equal(city.airborneCars,0)
city.reset();events.length=0
assert.equal(city.wreckStats.total,0)
assert.equal(bodies().count,0)
assert.deepEqual(hit(),target)
city.gust(center,5)
assert.ok(city.airborneCars>0)
step(10)
assert.equal(city.wreckStats.total,0)
step(300,1/30)
assert.ok(city.wreckStats.total>0)
assert.equal(city.airborneCars,0)
assert.ok(events.length>0)
city.reset()
city.damage(center,14,forward)
assert.ok(city.airborneCars>0&&city.wreckStats.total>0)
step(30,1/30)
active()
city.reset()
assert.equal(city.airborneCars,0)
assert.equal(city.wreckStats.parts,0)
assert.equal(hit().id,target.id)
// A moving sedan must leave the traffic loop when damaged, keep some of
// its initial momentum, and stay at the new location after coming to rest.
const down=new V(0,-1,0),lane=new V(-4,4,302)
const sedan=city.ray(lane,down,6)
assert.ok(sedan)
city.damage(sedan.point,1,down)
const last=events.at(-1),start=last.live.x
step(45)
assert.ok(last.live.x>start+.8)
step(210)
const stopped=last.live.clone()
step(100)
assert.ok(stopped.distanceTo(last.live)<.01)
city.reset()
assert.equal(city.ray(lane,down,6).id,sedan.id)
city.damage(new V(0,.3,300),52,new V(0,1,0))
step(210,1/30)
assert.ok(city.wreckStats.total>10)
assert.equal(city.airborneCars,0)
assert.ok(city.wreckStats.parts<=240)
active()
city.reset()
assert.equal(bodies().count,0)
console.log('cars OK — damage stages, fire anchors, moving traffic, repeated gust, X, mass landing and reset')
