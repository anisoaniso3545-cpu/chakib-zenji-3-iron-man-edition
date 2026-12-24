// Run from the game root. Inspect actual rendered car bodies and wheels,
// independent of simulation coordinates and the city's own ground lookup.
import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V,Matrix4 as M,Raycaster} from 'three'
import {createCity} from '../src/city.js'
import {terrain} from '../src/terrain.js'

const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene),land=terrain(scene,city)
scene.userData.ground=land.ground
const group=scene.getObjectByName('Harbour district')
const bodies=group.children.filter(o=>/^(sedan|atlas|sable) · .* · paint$/.test(o.name))
const step=(n=1,dt=1/60)=>{for(let i=0;i<n;i++)city.update(dt,dt*i,land.ground)}
const pose=new M()
function instances(){
 const all=[]
 for(const b of bodies)for(let i=0;i<b.count;i++){
   b.getMatrixAt(i,pose)
   const m=pose.elements
   all.push({x:m[12],y:m[13],z:m[14],dx:m[8],dz:m[10],kind:b.name.split(' ')[0]})
 }
 return all
}

const {abs,max,round}=Math
const banks=group.children.filter(m=>m.material===city.pavement)
assert.equal(banks.length,2)
const road=banks.map(m=>{
 m.geometry.computeBoundingBox()
 const b=m.geometry.boundingBox.clone().translate(m.position)
 return {x0:b.min.x,x1:b.max.x,z0:b.min.z,z1:b.max.z}
}).sort((a,b)=>a.z0-b.z0)
const end=road[0].x1, edge=road[1].z0
assert.equal(end,832)
assert.equal(edge,92)
assert.deepEqual(road.map(r=>[r.x0,r.x1,r.z0,r.z1]),[[-832,832,-1236,-92],[-832,832,92,820]])
// The shore is finished with two independent 9 m asphalt strips
// between the 104 m block grid and the concrete promenade.
const strips=[]
for(const m of group.children){
 if(!m.isInstancedMesh||m.geometry.type!=='BoxGeometry')continue
 for(let i=0;i<m.count;i++){
  m.getMatrixAt(i,pose)
  const q=pose.elements
  if(abs(q[0]-1664)>.001||abs(q[10]-9)>.001||abs(q[13]+q[5]/2)>.001)continue
  if(abs(abs(q[14])+q[10]/2-edge)<.001)strips.push(abs(q[14])-q[10]/2)
 }
}
assert.deepEqual(strips,[83,83])
const ramps=city.bridges.filter(b=>b.slope!=null)
const axes=[...new Set(ramps.map(b=>b.x))]
const run=max(...ramps.map(b=>abs(b.z)+b.d/2))
assert.deepEqual(axes.sort((a,b)=>a-b),[-416,0,416])
assert.equal(ramps.length,180)
assert.ok(abs(run-188)<.001)
// Include mirrors, bumpers and wheels at every level of detail when
// checking the safe margin at both ends of a traffic loop.
const sizes={}
for(const m of group.children){
 const n=m.name.split(' · ')
 if(!['sedan','sable','atlas'].includes(n[0]))continue
 const s=sizes[n[0]]??={halfW:0,halfL:0}
 m.geometry.computeBoundingBox()
 const b=m.geometry.boundingBox
 s.halfW=max(s.halfW,b.max.x,-b.min.x)
 s.halfL=max(s.halfL,b.max.z,-b.min.z)
}
for(const s of Object.values(sizes))assert.ok(s.halfW>.95&&s.halfL>2.2)
const batches=bodies.map(body=>{
 const kind=body.name.split(' ')[0]
 const wheels=group.getObjectByName(body.name.replace('paint','wheels'))
 const box=wheels.geometry.boundingBox
 assert.ok(abs(box.min.y)<.005)
 return {body,wheels,...sizes[kind],r:kind==='atlas'?.368:.345}
})
const initial=instances()
const fleet=city.fleetStats
assert.ok(fleet.total===1103&&fleet.moving===479,'lost the traffic or parked fleet')
assert.equal(initial.length,fleet.total)
const locations=new Set()
const count=new Map()
function staticRoad(c,halfW,halfL) {
 const x=abs(c.x),z=abs(c.z),along=abs(c.dx)>.9
 const ex=along?halfL:halfW,ez=along?halfW:halfL
 if(x+ex>end+.001||z+ez>(c.z<0?-road[0].z0:road[1].z1)+.001||z-ez<strips[0]-.001)return 'outside'
 if(abs(c.y)>.01)return 'vertical'
 const cross=abs(z-edge-round((z-edge)/104)*104)
 if(along?cross+halfW>9:abs(x-round(x/104)*104)+halfW>9)return 'off asphalt'
 if(z-ez<run&&axes.some(k=>abs(k-c.x)<10+ex))return 'ramp conflict'
 return null
}
const fail=[]
for(const c of initial){
 const s=sizes[c.kind],bad=staticRoad(c,s.halfW,s.halfL)
 if(bad){
  count.set(bad,(count.get(bad)||0)+1)
  if(fail.length<4)fail.push({bad,...c})
 }
 locations.add(Math.floor((c.x+end)/104)+','+Math.floor((abs(c.z)-edge)/104)+','+Math.sign(c.z))
}
console.log('Fleet',initial.length,'moving',fleet.moving,'parked',initial.length-fleet.moving,'blocks with spawns',locations.size,'issues',Object.fromEntries(count),fail)
assert.equal(count.size,0,'car outside asphalt, above the road or in a ramp')
for(const sign of [-1,1])for(let row=0;row<(sign<0?11:7);row++)for(let col=0;col<16;col++){
 const p=new V(-780+104*col,20,sign*(edge+104*row+2))
 const bank=sign===1?banks[1]:banks[0]
 bank.updateMatrixWorld()
 const support=new Raycaster(p,new V(0,-1,0),0,21).intersectObject(bank,false)
 assert.ok(support.length&&abs(support[0].point.y)<.027,'missing pavement '+p.toArray())
}
// One full map traversal at 10 m/s. Near the wrap seam the render
// transform, wheel transform and position must jump on the same tick.
let frames=0,wheelPairs=0,wraps=0
const covered=new Set(),moved=new Set(),wrapped=new Set()
const last=initial.map(c=>c.x),lastZ=initial.map(c=>c.z)
const wheelPos=new V(),wheelM=new M()
function inspect(){
 let j=0
 for(const {body,wheels,halfL,r} of batches){
  if(wheels.count!==2*body.count)assert.fail('stale wheels '+body.name)
  for(let i=0;i<body.count;i++,j++){
   body.getMatrixAt(i,pose)
   const m=pose.elements,x=m[12],y=m[13],z=m[14],dx=m[8],dz=m[10]
   const travelled=Math.hypot(x-last[j],z-lastZ[j])
   if(travelled>.0005){
    moved.add(j)
    if(travelled>1000){wraps++;wrapped.add(j)}
    else if(travelled>2.21)assert.fail('unexpected traffic speed at '+[j,x,last[j]])
    if(abs(x)+halfL>end+.001||abs(z)<83||z>820||z< -1236)assert.fail('crossing water '+[j,x,y,z])
    covered.add(round(z/2)+','+Math.floor((x+end)/104))
   }
   if(!(abs(y)<.005))assert.fail('unsupported car '+[x,y,z])
   last[j]=x;lastZ[j]=z
   for(let axle=0;axle<2;axle++){
    wheels.getMatrixAt(i*2+axle,wheelM)
    wheelPos.set(0,r,-1.44).applyMatrix4(wheelM)
    const offset=axle?1.44:-1.44
    if(!(abs(wheelPos.y-r)<.005&&abs(wheelPos.x-x-offset*dx)<.001&&abs(wheelPos.z-z-offset*dz)<.001))assert.fail('detached wheel '+wheelPos.toArray())
    wheelPairs++
   }
  }
 }
 if(j!==initial.length)assert.fail('unexpected culling '+j)
 frames++
}
inspect()
for(let f=0;f<835;f++){step(1,.2);inspect()}
assert.equal(moved.size,fleet.moving)
assert(wrapped.size>0&&city.streets29.stats().turns>479)
assert(covered.size>=30*16)
console.log('Traversal',frames,'frames',frames*initial.length,'bodies',wheelPairs,'axles',wrapped.size,'moving vehicles crossed the boundary',wraps,'wraps',covered.size,'lane segments')
function restore(){
 city.reset();land.reset()
 assert.deepEqual(instances(),initial)
 assert.equal(city.airborneCars,0)
}
restore()

// Capture a single sedan using the actual carry action. A gentle release
// isolates resting support from the destruction caused by a hard landing.
const down=new V(0,-1,0)
const begin=()=>assert(city.grab(new V(6.34,.8,319),new V(0,0,-1),()=>true))
const byId=id=>city.trafficStats.find(c=>c.id===id)
function place(x,z,y){
 begin()
 const {id,h}=city.cargo
 city.positionCargo(new V(x,y+h/2+.011,z),0,0)
 city.releaseCargo(new V())
 return id
}
let deckWheels=0,wet=0,waterCrossings=0
scene.userData.onRiverImpact=(_p,width)=>{if(width===4.6)wet++}
const project=new V()
for(const x of axes)for(const z of [-130,0,130]){
 const slab=ramps.find(b=>b.x===x&&abs(z-b.z)<b.d*.5+.0001)
 const deck=z=>slab.y+1.022+slab.slope*(z-slab.z)
 const id=place(x,z,deck(z))
 step(25,1/30)
 const car=byId(id)
 assert(!car.wreck&&!car.toss&&!car.dead&&abs(car.roll)<1e-6&&abs(car.y-car.height/2-deck(z))<.03,'no bridge support '+[x,z])
 assert.equal(city.ray(new V(x,car.y+2,z),down,4)?.id,id)
 for(const {body,wheels,r} of batches)for(let i=0;i<body.count;i++){
  body.getMatrixAt(i,pose)
  if(abs(pose.elements[12]-x)>.4||abs(pose.elements[14]-z)>.4)continue
  for(let axle=0;axle<2;axle++)for(const side of [-.86,.86]){
   wheels.getMatrixAt(2*i+axle,wheelM)
   project.set(side,r,-1.44).applyMatrix4(wheelM)
   assert.ok(abs(project.y-r-deck(project.z))<.014,'tire above or below bridge '+[x,z,project.y,project.z])
   deckWheels++
  }
 }
 if(!z){
  // Break the deck. Check the original car has no body, wreck or shadow
  // hanging over the river once the supporting spans are gone.
  assert(city.damage(new V(x,14,0),21,down)>0)
  step(60,1/15)
  const lost=byId(id)
  assert(lost.submerged&&lost.dead&&!lost.toss,'car stayed on missing deck '+x)
  assert(!instances().some(c=>abs(c.x-x)<12&&abs(c.z)<20))
  for(const o of group.children)if(o.name==='Auto · bar'||o.name==='Auto · plate'||o.name==='Auto · shadow')assert.equal(o.count,0,o.name)
  waterCrossings++
 }
 restore()
}
assert.equal(deckWheels,36)
for(const [x,z] of [[838.42,-544.4],[-840,220],[105,835],[204,-1251],[0,30],[-416,40],[416,-47]]){
 const id=place(x,z,3)
 step(64,1/15)
 const car=byId(id)
 assert(car.dead&&car.submerged&&!car.toss,'floating car at '+[x,z])
 assert.equal(instances().length,initial.length-1)
 restore()
}
assert.equal(wet,10)
console.log('Bridge and water',deckWheels,'tire contacts',waterCrossings,'lost decks and',wet,'sink events')
const spot=new V(6.34,0,316.23)
const owner=city.ray(new V(spot.x,3,spot.z),down,4).id
assert(land.damage(spot,7))
step(60,1/15)
const crater=byId(owner)
assert(!crater.toss&&!crater.dead&&!crater.submerged&&crater.y<-.6)
const floor=land.ground(crater.x,crater.z)
assert(abs(crater.y-crater.height/2-floor)<.03,'car held above crater')
const terrainMeshes=scene.children.filter(m=>m.material===city.divot)
for(const m of terrainMeshes)m.updateMatrixWorld()
const cast=new Raycaster(new V(crater.x,4,crater.z),down,0,12)
const hits=cast.intersectObjects(terrainMeshes,false)
assert(hits.length&&abs(hits[0].point.y-floor)<.01,'crater floor must agree with the rendered surface')
console.log('Crater',crater.x,crater.y,crater.z,'rendered pavement',hits[0].point.y)
restore()
console.log('TRAFFIC MAP OK')

