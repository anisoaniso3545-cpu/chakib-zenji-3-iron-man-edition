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
function drive(n,dt){
  for(let i=0;i<n;i++)city.update(dt,0,land.ground,p,v)
  return city.trafficStats
}

const crowd=createCrowd(scene,city)
p.set(0,20,300)
const net=city.streets29
const walker=net.walkers.find(c=>c.x0===0&&c.z0===300&&c.horizontal)
const from=walker.x
let walking=0,red=0
for(let i=0;i<920;i++){
  drive(1,.05);crowd.update(.05,p,land.ground)
  if(walker.crossing)walking++
  if(i%100===0)console.log(i,net.stats(),walker.x,city.trafficStats.filter(c=>c.moving).length)
  if(i>604&&i<852)for(const c of city.trafficStats){
    if(c.moving&&Math.abs(c.x)<15&&Math.abs(c.z-300)<15)red++
  }
}
assert(walking>170&&Math.abs(from-walker.x)>20)
assert(net.stats().turns>40&&net.stats().stops>40)
assert.equal(red,0)
city.reset();crowd.reset()
const fleet=city.trafficStats
const car=fleet.find(c=>c.moving&&c.speed>0&&c.x-Math.round(c.x/104)*104>23&&c.x-Math.round(c.x/104)*104<39&&
  !fleet.some(o=>o!==c&&o.x>c.x-13&&o.x<c.x+63&&Math.abs(o.z-c.z-3)<5))
assert(car)
land.damage(new V(car.x+19,0,car.z),2)
let far=0,last
for(let i=0;i<148;i++){
  last=drive(1,.05).find(c=>c.id===car.id)
  far=Math.max(far,last.offset)
  assert(!last.toss)
}
console.log(far,last)
assert(far>3.5&&last.x>car.x+32&&last.offset<.1)
// The same manoeuvre around an immobile chassis. Keep a second lane
// blocked to check that the driver refuses an unsafe pass.
const {streets}=await import('../src/traffic29.js')
for(const clear of [true,false]){
  const body={id:-1,x:24,z:302,x0:24,z0:302,w:4.6,h:1.6,d:1.94,y:.8,moving:true,speed:10}
  const obstacle={x:43,z:302,w:4.6,d:1.94,h:1.6,y:.8,wreck:true}
  const list=[body,obstacle]
  if(!clear)list.push({...obstacle,z:306})
  const sim=streets(list,[])
  for(let i=0;i<420;i++){
    sim.advance(1/60)
    assert(Math.abs(body.x-43)>4.6||Math.abs(body.z-302)>1.94)
  }
  if(clear)assert(body.x>58&&body.offset===0)
  else assert(body.drive===0&&body.x<38)
}
