// Exercise the real map and all routes without creating a WebGL context.
import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createCity} from '../src/city.js'
import {terrain} from '../src/terrain.js'

const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene),land=terrain(scene,city)
const start=city.trafficStats,down=new V(0,-1,0),zero=new V()
const frame=(n,dt=1/60)=>{for(let i=0;i<n;i++)city.update(dt,0,land.ground)}
const wet=[],debris=[],fires=[]
scene.userData.onRiverImpact=(point,w)=>{if(w===4.6)wet.push(point.clone())}
scene.userData.onChipSplash=point=>debris.push(point.clone())
scene.userData.onWreck=(_,live)=>fires.push(live)
const reset=()=>{
  land.reset();city.reset()
  assert.equal(city.airborneCars,0)
  assert.deepEqual(city.trafficStats,start)
  wet.length=debris.length=fires.length=0
}
const read=id=>city.trafficStats.find(c=>c.id===id)
const floor=c=>c.y-c.height*.5
const line=(x,z)=>city.ray(new V(x,24,z),down,40)
const lanes=new Set(),wrapped=new Set()
assert.equal(start.length,1103)
assert.equal(start.filter(c=>c.moving).length,479)
let checks=0,last=start
// Sample the full road network across multiple signals, bank seams and turns.
for(let meter=0;meter<=1664;meter++){
  if(meter)frame(1,.1)
  const cars=city.trafficStats
  for(let i=0;i<cars.length;i++){
    const c=cars[i]
    if(!c.moving&&meter)continue
    if(!meter&&c.moving)lanes.add(c.z)
    assert(!c.dead&&!c.submerged&&!c.toss&&floor(c)===0)
    // 2.5 by 1.17 metres includes overhangs and side mirrors for all LODs.
    const dx=c.alongX?2.5:1.17,dz=c.alongX?1.17:2.5
    assert(Math.abs(c.x)+dx<832&&Math.abs(c.z)+dz<(c.z<0?1236:820)&&Math.abs(c.z)-dz>83)
    // The promenade inside the 9 m perimeter lanes is pedestrian only.
    assert(c.z-dz>=-1037||c.x+dx<=-407||c.x-dx>=-9)
    assert(Math.abs(c.z)>=188||[-416,0,416].every(x=>Math.abs(x-c.x)>10+dx))
    // Rotated cars can span both roads in a junction. Each corner of the
    // body must still be in the union of the two paved strips.
    const S=Math.sin(c.heading),C=Math.cos(c.heading)
    for(const a of [-2.5,2.5])for(const b of [-1.17,1.17]){
      const x=c.x+a*S+b*C,z=Math.abs(c.z+a*C-b*S)-92
      assert(Math.min(Math.abs(x-104*Math.round(x/104)),Math.abs(z-104*Math.round(z/104)))<9,'pavement '+[meter,c.id,x,z])
    }
    if(meter&&Math.abs(last[i].x-c.x)>2)wrapped.add(c.id)
    checks++
  }
  last=cars
}
assert.equal(lanes.size,30)
assert(wrapped.size>0)
assert(city.streets29.stats().turns>479)
assert(city.streets29.stats().stops>479)
assert(last.some(c=>c.moving&&!c.alongX))
reset()
// Previously stranded cars on the eastern edge include the reported street scene.
for(const z of [-132.42,-361.97,-466.54,-544.4,-664.01,-752.30,258.46,352.36,459.68,649.11,766.17]){
  assert(!line(838.42,z))
  assert(start.some(c=>c.x>820&&c.x<830&&Math.abs(c.z-z)<15))
}
const release=(point,v=zero)=>{
  assert(city.grab(new V(-6.49,.72,359),new V(0,0,-1),()=>true))
  const id=city.cargo.id
  city.positionCargo(point,0,0)
  frame(2)
  assert(read(id).held&&read(id).y===point.y)
  city.releaseCargo(v)
  return id
}
// The sea is not a second driving surface. Check all outer coasts,
// the river and below a live bridge, with a different gravity step.
for(const p of [[850,7,310],[-850,4,-125],[112,6,846],[-177,11,-1261],[132,9,0],[0,2,0]]){
  const id=release(new V(...p))
  frame(96,1/30)
  const c=read(id)
  assert(c.dead&&c.submerged&&c.y< -8&&!c.toss)
  assert.equal(wet.length,1)
  assert.notEqual(line(c.x,c.z)?.id,id)
  assert.equal(city.airborneCars,0)
  reset()
}
// A low release can settle on an intact deck, then drop once the deck
// is broken, without a direct impulse on the car when the span is hit.
for(const x of [-416,0,416]){
  const id=release(new V(x,15.92,4))
  frame(160)
  const c=read(id)
  assert(!c.toss&&!c.wreck&&Math.abs(floor(c)-15.022)<1e-4&&Math.abs(c.roll)<1e-6)
  assert.equal(line(x,4).id,id)
  city.damage(new V(x+7.5,15,4),4.8,down)
  assert(!city.bridges.some(b=>b.w===20&&b.x===x&&b.z===4))
  frame(2)
  assert(read(id).y<c.y&&read(id).toss)
  frame(215)
  assert(read(id).dead&&wet.length===1)
  reset()
}
// A damaged chassis, loose pieces, live fire and contact shadows cannot
// remain in the water after the deck under them is lost.
const wreckId=release(new V(0,21,4))
frame(210)
assert(read(wreckId).wreck&&Math.abs(floor(read(wreckId))-15.022)<.01)
assert.equal(fires.length,1)
city.damage(new V(7.5,15,4),4.8,down)
frame(270)
assert(read(wreckId).dead&&fires[0].extinguished&&debris.length>0)
const chips=debris.length
reset()
// A parked and an approaching vehicle must respond to a changed asphalt
// height even if no direct hit event reached the car itself.
const parked=start.find(c=>!c.moving&&c.z===354)
assert(land.damage(new V(parked.x,0,parked.z),8))
frame(210)
const after=read(parked.id)
assert(floor(after)<-2&&Math.abs(floor(after)-land.ground(after.x,after.z))<.01)
reset()
const incoming=start.find(c=>c.z===302&&c.x===-4)
assert(land.damage(new V(11,0,302),10))
let low=0
for(let i=0;i<130;i++){
  frame(1)
  const c=read(incoming.id)
  low=Math.min(low,floor(c))
  assert(!c.submerged&&floor(c)>=land.ground(c.x,c.z)-.04)
}
// 0.28. Approaching drivers must not descend into an existing crater.
assert.equal(low,0)
assert.equal(read(incoming.id).speed,0)
assert(read(incoming.id).x+incoming.width*.5<1)
assert(!read(incoming.id).toss)
reset()
console.log('TRAFFIC OK',{checks,vehicles:start.length,lanes:lanes.size,wrapped:wrapped.size,coasts:6,bridges:3,chips,low})
