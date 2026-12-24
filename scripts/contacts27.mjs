import {createBuildings} from '../src/buildings.js'
import {makePier} from '../src/pier25.js'
import {strict as assert} from 'node:assert'
import {Scene, Vector3 as V} from 'three'
import {createCity} from '../src/city.js'
import {terrain} from '../src/terrain.js'
import {parkTree} from '../src/parks.js'

// Keep the exact scene, bounds and damage buffers. Rendering and actual
// mouse input are exercised separately in park-gallery17.mjs.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({measureText:()=>({width:88}),createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene),land=terrain(scene,city)
scene.userData.ground=land.ground
const p=new V(),v=new V()
function drive(n,dt){
  for(let i=0;i<n;i++)city.update(dt,0,land.ground,p,v)
  return city.trafficStats
}
for(const [x,z,sign] of [[8,302,1],[2,298,-1],[826,-1026,1],[-827,-1030,-1]]){
  city.reset()
  p.set(x,.021,z)
  const inLane=list=>list.filter(c=>c.z===z&&c.moving)
  const carGap=c=>((x-c.x)*sign+1656)%1656
  const cars=inLane(drive(480,1/20)).sort((a,b)=>carGap(a)-carGap(b))
  const lead=cars[0]
  assert.equal(Math.abs(lead.speed),0)
  assert.equal(Math.abs(cars[1].speed),0)
  const gap=carGap(lead)-lead.width*.5
  assert(gap>.78&&gap<1,'bumper '+gap)
  for(let i=1;i<cars.length;i++)
    assert(carGap(cars[i])-carGap(cars[i-1])>(cars[i].width+cars[i-1].width)/2+.95)
  const c0=drive(60,.05).find(c=>c.id===lead.id)
  assert.equal(c0.x,lead.x)
  p.y=8
  const c1=drive(1,.05).find(c=>c.id===lead.id)
  assert(c1.speed*sign>0&&Math.abs(c1.speed)<1)
  assert.equal(drive(60,.05).find(c=>c.id===lead.id).speed,sign*10)
  console.log('brake, hold, queue, restart',z,gap)
}
city.reset()
const pier=makePier(scene),c=pier.coaster
const pose={position:new V(),forward:new V(),up:new V(),right:new V()}
for(const key of ['coaster','orbit','swings','wheel']){
  pier.reset();p.set(-260,10,-1090)
  pier.update(2,p,0)
  if(key==='coaster'){
    c.seat(0,pose)
    p.copy(pose.position).add(new V(-317,0,-1137))
  }else if(key==='wheel')p.copy(pier.wheel.cabins[0]).add(new V(-151,0,-1178))
  else p.copy(pier.round[key].seat(0,pose).position)
  const ahead=pose.forward.clone().normalize(),from=p.clone().addScaledVector(ahead,3)
  assert.equal(pier.ray(from,ahead.clone().negate(),5,.1)?.pier,key)
  p.y-=.91
  const start=p.clone()
  assert(pier.separate(p,v),key)
  assert(start.distanceTo(p)>.65)
  assert(!pier.separate(p,v),'repeat '+key)
  assert(pier.damage(start,18)>0)
  if(key==='wheel'){
    assert.equal(pier.wheel.state,'partial')
    assert(pier.separate(start,v),'cabin retains contact until detached')
    pier.update(2,start,0)
  }
  assert(!pier.separate(start,v))
  console.log(key,'contact / disabled / reset')
}
// Stand on a future train path without moving the pilot.
pier.reset();p.set(-317,7,-1080)
pier.update(3.2,p,0)
p.copy(c.pose().position).add(new V(-317,-.59,-1137))
const start=p.clone()
pier.reset();pier.update(2.4,p,0)
assert(!pier.separate(p,v))
for(let i=0;i<110;i++){
  pier.update(.01,p,0)
  pier.separate(p,v)
}
assert(start.distanceTo(p)>1)
console.log('MOVING CONTACT OK',start.toArray(),p.toArray())
