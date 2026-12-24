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

// Move the obstacle onto the zebra after the signal opens.
for(const mode of ['pilot','car','panic','behind','hole']){
  const streets29={walkers:[],cycle:()=>30.5},car={x:1000,z:1000,y:.8,w:1.88,d:4.4,h:1.6}
  const walks=walkMap([], [car])
  const player=new V(0,8,312)
  let hole=false
  const ground=(x,z)=>hole&&Math.abs(x)<1.5&&Math.abs(z-312)<4?-4:0
  ground.revision=1
  const crowd=createCrowd(new Scene(),{walks,streets29,ground})
  const w=streets29.walkers.find(c=>c.x0===0&&c.z0===300&&c.horizontal)
  const from=w.x,sign=Math.sign(from)
  let maxStep=0,minGap=Infinity,run=0
  for(let i=0;i<510;i++){
    if(i===40){
      streets29.cycle=()=>34
      if(mode==='car'){car.x=0;car.z=w.z;walks.refresh()}
      if(mode==='pilot')player.set(0,0,w.z)
      if(mode==='panic')crowd.alarm(new V(w.x-sign*2,0,w.z),9)
      if(mode==='behind')crowd.alarm(new V(w.x+sign*2,0,w.z),9)
      if(mode==='hole')hole=true
    }
    const {x,z}=w
    crowd.update(1/30,player)
    maxStep=Math.max(maxStep,Math.hypot(w.x-x,w.z-z))
    run+=w.run
    if(mode==='car')minGap=Math.min(minGap,Math.max(Math.abs(w.x-car.x)-.94,Math.abs(w.z-car.z)-2.2))
    if(mode==='pilot'&&i>=40)minGap=Math.min(minGap,Math.hypot(w.x,w.z-player.z))
    assert(ground(w.x,w.z)>=0)
  }
  console.log(mode,{from,to:w.x,maxStep,minGap,run})
  assert(maxStep<.26)
  assert(minGap>=(mode==='pilot'?.738:.3))
  if(mode==='pilot')assert(w.x*sign<=-10)
  if(mode==='panic')assert(run>12&&w.x*sign>9)
  if(mode==='behind')assert(run>12&&w.x*sign< -9)
  if(mode==='car'||mode==='hole')assert(w.x*sign>9)
}
