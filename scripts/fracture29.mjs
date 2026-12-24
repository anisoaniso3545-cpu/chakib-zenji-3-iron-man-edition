import {createCrowd} from '../src/pedestrians.js'
import {walkMap} from '../src/walk28.js'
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

const pier=makePier(scene)
const hit=(x,y,z,r)=>pier.damage(p.set(x,y,z),r)
assert(hit(-151,109,-1178,4))
assert.equal(pier.wheel.state,'intact')
assert(hit(-151,109,-1178,12))
assert.equal(pier.wheel.state,'partial')
const dropped=Array.from(pier.wheel.missing),before=pier.wheel.cabins.map(c=>c.clone())
for(let i=0;i<190;i++)pier.update(1/30,p,0)
const shifted=before.filter((o,i)=>o.distanceTo(pier.wheel.cabins[i])>.6)
assert.equal(shifted.length,dropped.length)
assert(dropped.length>0&&dropped.length<9)
assert(!pier.start('wheel'))
assert(hit(-151,58,-1178,18))
assert.equal(pier.wheel.state,'falling')
for(let i=0;i<240;i++)pier.update(1/30,p,0)
assert.equal(pier.wheel.state,'down')
pier.reset()
assert.equal(pier.wheel.missing.size,0)
assert(hit(-238,3,-1043,5))
assert.equal(pier.fragments().released,0)
assert(hit(-238,3,-1043,9))
const dir=new V(0,0,-1)
assert(!pier.ray(new V(-238,2,-1036),dir,12))
assert.equal(pier.ray(new V(-178,2,-1036),dir,12)?.pier,'market')
console.log('Wheel sectors',dropped,'Kiosk',pier.fragments())
assert(pier.fragments().moving>1)
for(let i=0;i<130;i++)pier.update(1/30,p,0)
assert.equal(pier.fragments().moving,0)
pier.reset()
assert.equal(pier.ray(new V(-238,2,-1036),dir,12)?.pier,'market')
assert.equal(pier.fragments().retained,0)
const tower=city.lots.find(t=>t.x===-156&&t.z===144)
const test={id:433,x:32,z:248,w:32,d:64,style:1,floors:10}
const blocks=createBuildings(scene,[tower,test])
for(const [x,y,z] of [[-156,250,144],[32,44,248]]){
  blocks.reset()
  p.set(x,y,z)
  blocks.damage(p,4,dir)
  assert.equal(blocks.hardware().released,0)
  for(let i=0;i<6;i++)blocks.damage(p,5,dir)
  console.log('Equipment',x,blocks.hardware())
  assert(blocks.hardware().moving>0)
  for(let i=0;i<270;i++)blocks.update(1/30)
  assert.equal(blocks.hardware().moving,0)
}
blocks.reset()
assert.equal(blocks.hardware().released,0)
for(const [x,z] of [[0,300],[52,301],[-173,-1095]]){
  assert(land.damage(p.set(x,0,z),12))
  const y=land.ground(x,z)
  assert(y< -6.5)
  assert(land.damage(p.set(x,y,z),4))
  assert(land.ground(x,z)< -8.9)
  console.log('Depth',x,z,y,land.ground(x,z))
  land.reset()
  assert.equal(land.ground(x,z),0)
}
console.log('FRACTURE OK')
