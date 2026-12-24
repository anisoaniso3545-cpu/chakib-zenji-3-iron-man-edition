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
const down=new V(0,-1,0)
const lots=city.lots.filter(l=>l.north)
assert.equal(lots.length,121)
assert.equal(city.lots.length,686)
assert.equal(new Set(lots.map(l=>Math.floor(l.x/104)+'|'+Math.floor((-l.z-92)/104))).size,56)
const blocks=createBuildings(scene,city.lots)
for(const l of lots){
  assert(l.z-l.d/2>-1236&&l.z+l.d/2< -820)
  assert(l.z> -1028||l.x>0||l.x< -416)
  const hit=blocks.ray(new V(l.x,300,l.z),down,320,0)
  assert.ok(hit?.building&&hit.id===l.id,'roof '+l.id)
}
const tower=lots.at(-1),q=new V(tower.x,tower.floors*4-2,tower.z)
assert.ok(blocks.damage(q,13,down)>0)
const initial=blocks.damagedArea
assert.ok(initial>0)
blocks.reset();assert.equal(blocks.damagedArea,0)
let bank
scene.traverse(m=>{if(m.material===city.pavement&&m.position.z<0)bank=m})
assert.equal(bank.userData.startZ,-1236)
assert.equal(bank.userData.rows,11)
for(let i=0;i<bank.geometry.attributes.uv.count;i++){
  const z=bank.geometry.attributes.position.getZ(i)+bank.position.z
  assert.ok(Math.abs(bank.geometry.attributes.uv.getY(i)*7-(-92-z)/104)<.0001)
}
for(const z of [-1235,-1220,-1132,-1028,-924,-820,-92,92,820])assert.equal(land.ground(34,z),0)
for(const z of [-1237,824,54])assert.equal(land.ground(34,z),-5)
for(const z of [-1225,-1132,-1028,-924,-820,-612,144,700]){
  assert.equal(land.damage(new V(-208,0,z),10),1)
  assert.ok(land.ground(-208,z)<-.35)
  assert.ok(Math.abs(land.ground(-208,z+.01)-land.ground(-208,z-.01))<.075)
}
land.reset()
assert.equal(land.ground(-208,-1132),0)
const pier=makePier(scene)
pier.paint(city)
pier.update(.1,new V(-208,13,-987),1)
const track=pier.coaster
const forward=new V(0,0,-1)
function test(x,y,z,d=forward,len=26){return pier.ray(new V(x,y,z),d,len,.35)}
assert.equal(test(-151,58,-1162).pier,'wheel')
assert.equal(test(-125,60,-1162),null)
assert.equal(test(-151,26,-1162),null)
assert.equal(test(-208,6,-1033),null)
assert.equal(test(-208,13,-1033).pier,'gate')
assert.equal(test(-317,23,-1080,down).pier,'coaster')
assert.equal(test(-56,15,-1163).pier,'tower')
assert.equal(test(-151,15,-1080).pier,'swings')
assert.equal(test(-64,10,-1080).pier,'orbit')
assert.equal(track.broken,false)
assert.equal(pier.damage(new V(-317,9,-1080),16),1)
assert.ok(track.broken);assert.equal(pier.offer(new V(-317,8,-1066)),'')
for(let i=0;i<100;i++)pier.update(.1,q,0)
assert.ok(track.settled)
pier.reset();assert.equal(track.broken,false)
assert.equal(pier.offer(new V(-317,8,-1066)),'coaster')
assert.equal(pier.offer(new V(-151,8,-1153)),'wheel')
console.log('NORTH OK',{buildings:city.lots.length,added:lots.length,area:1664*416,damage:initial,coaster:track.length})
