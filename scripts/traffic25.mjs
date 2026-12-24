// Northern streets, vacation district and vehicle contacts on the live map.
import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createCity} from '../src/city.js'
import {terrain} from '../src/terrain.js'
import {laneEnd} from '../src/traffic23.js'

const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene),land=terrain(scene,city)
const start=city.trafficStats,north=start.filter(c=>c.z< -800)
const moving=north.filter(c=>c.moving),parked=north.filter(c=>!c.moving)
const down=new V(0,-1,0),span=2*laneEnd
const frame=(n,dt=1/60)=>{for(let i=0;i<n;i++)city.update(dt,0,land.ground)}
const read=id=>city.trafficStats.find(c=>c.id===id)
const reset=()=>{land.reset();city.reset();assert.deepEqual(city.trafficStats,start)}
const floor=c=>c.y-c.height*.5
assert.equal(moving.length,96)
assert.equal(parked.length,124)
assert.equal(new Set(start.map(c=>c.id)).size,start.length)

// Full footprint of a rendered car including its contact shadow.
// Parallel streams never pass each other, even around the wrap seam.
const halfX=c=>c.alongX?3.72:1.9,halfZ=c=>c.alongX?1.9:3.72
let minGap=Infinity
for(const c of north){
  assert.equal(floor(c),0)
  assert.equal(city.ray(new V(c.x,3,c.z),down,4)?.id,c.id)
  assert(!c.dead&&!c.toss&&!c.submerged&&!c.wreck)
  const across=c.alongX?Math.abs(c.z)-92:c.x
  assert(Math.abs(across-104*Math.round(across/104))+1.9<9)
  for(const x of [c.x-halfX(c),c.x+halfX(c)])for(const z of [c.z-halfZ(c),c.z+halfZ(c)]){
    assert(Math.abs(x)<832&&z> -1236&&z< -800)
    assert.equal(land.ground(x,z),0)
    assert(x< -407||x> -9||z> -1037)
  }
  for(const other of start){
    if(c.id===other.id||Math.abs(c.z-other.z)>halfZ(c)+halfZ(other))continue
    const dx=Math.abs(c.x-other.x)
    if(!c.moving&&!other.moving){
      assert(dx>halfX(c)+halfX(other))
    }else{
      assert(c.moving&&other.moving&&c.z===other.z&&c.speed===other.speed)
      minGap=Math.min(minGap,dx,span-dx)
    }
  }
}
assert(minGap>46&&Number.isFinite(minGap))
for(const z of [-820,-924,-1028])for(const dir of [-1,1]){
  const lane=moving.filter(c=>c.z===z+dir*2)
  assert.equal(lane.length,16)
  assert(lane.every(c=>c.alongX&&c.speed===dir*10))
}
let developed=0,bays=0
for(let row=0;row<4;row++)for(let col=-8;col<8;col++){
  const block=parked.filter(c=>Math.floor(c.x/104)===col&&Math.floor((-820-c.z)/104)===row)
  if(row>=2&&col>=-4&&col<0)bays+=block.length
  else{
    assert.equal(block.length,2)
    assert.equal(block.filter(c=>c.alongX).length,1)
    developed++
  }
}
assert.equal(developed,56)
assert.equal(bays,12)

// Parked bays remain fixed as moving cars follow junctions and signals.
for(let lap=1;lap<=2;lap++){
  frame(828,.1)
  const snapshot=new Map(city.trafficStats.map(c=>[c.id,c]))
  for(const c of north){
    const current=snapshot.get(c.id)
    const travel=Math.abs(current.x-c.x)
    if(!c.moving)assert(travel===0&&c.z===current.z)
    else assert(current.route>0&&Math.abs(current.speed)<=10)
    assert(floor(current)===0&&current.z<=-194&&Math.abs(current.x)<=831)
    assert.equal(current.moving,c.moving)
  }
}
reset()

// A new curbside car can be carried off the north coast and recovered by reset.
const taxi=parked.find(c=>c.x===-416+6.4&&c.z< -1150)
assert(city.grab(new V(taxi.x,taxi.y,taxi.z+5),new V(0,0,-1),()=>true))
assert.equal(city.cargo.id,taxi.id)
city.positionCargo(new V(-440,6,-1252),0,0)
city.releaseCargo(new V())
frame(96,1/30)
assert(read(taxi.id).submerged&&read(taxi.id).dead)
assert.equal(city.airborneCars,0)
reset()

// Disturbed pavement on the last row of blocks moves a stationary car.
const bay=parked.find(c=>c.x>300&&c.z< -1150)
assert(land.damage(new V(bay.x,0,bay.z),8))
frame(210)
const settled=read(bay.id)
assert(floor(settled)< -2&&Math.abs(floor(settled)-land.ground(settled.x,settled.z))<.01)
reset()
console.log('NORTH TRAFFIC OK',{moving:moving.length,parked:parked.length,developed,bays,minGap})
