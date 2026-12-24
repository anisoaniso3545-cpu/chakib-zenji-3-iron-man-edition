import {strict as assert} from 'node:assert'
import {Scene, Vector3 as V} from 'three'
import {createCity} from '../src/city.js'
import {createBuildings} from '../src/buildings.js'
import {aftermath} from '../src/aftermath.js'

// Real instance transforms and intersection tests, no texture pixels needed.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene)
const origin=new V(12.3,6,308.3),downStreet=new V(-1,0,1).normalize()
const target=()=>city.ray(origin,downStreet,4)
const pole=target(),head=city.ray(new V(8.3,8.05,307.38),new V(1,0,0),4)
assert(pole&&head&&pole.id===head.id,'Light head must be a hittable part of the pole')
const taxi=()=>city.ray(new V(6.34,.6,320),new V(0,0,-1),10)
const car=taxi()
assert(car&&car.id!==pole.id)
let tip
scene.traverse(o=>{
  if(!o.isInstancedMesh)return
  const a=o.instanceMatrix.array
  for(let i=12;i<a.length;i+=16){
    if(Math.abs(a[i]-10.3)<.03&&Math.abs(a[i+1]-8.13)<.03&&Math.abs(a[i+2]-307.42)<.03)
      tip=()=>new V().fromArray(a,i)
  }
})
assert(tip)
const start=tip(),pivot=new V(10.3,.29,310.3)
const outcomes=[]
for(const hz of [30,60,120])for(const toward of [true,false]){
  const dir=downStreet.clone().multiplyScalar(toward?1:-1)
  let hit=0
  city.damage(pole.point,3.88,dir)
  assert.equal(city.postStats.fallen,1)
  assert.equal(city.wreckStats.total,0)
  assert.deepEqual(tip(),start)
  assert.equal(target(),null)
  for(let i=0;i<3*hz;i++){
    city.update(1/hz,i/hz)
    assert(Math.abs(tip().distanceTo(pivot)-start.distanceTo(pivot))<.001,'Missing lamp or detached head')
    if(i===Math.floor(hz*.3)){
      assert(tip().distanceTo(start)>1)
      assert.equal(city.wreckStats.total,0,'Taxi damaged before contact')
    }
    if(!hit&&city.postStats.postHits)hit=(i+1)/hz
  }
  assert.equal(city.postStats.active,0)
  assert.equal(city.postStats.postHits,+toward)
  assert.equal(city.wreckStats.total,+toward)
  if(toward){
    assert(hit>.55&&hit<.9,"pole to new taxi bay "+hit)
    assert.equal(city.postStats.propped,1)
    assert.equal(city.wreckStats.stages[0],1)
    assert.equal(taxi().id,car.id)
    const braced=tip()
    city.damage(new V(6.34,.75,316.23),1,new V(0,0,-1))
    for(let i=0;i<2*hz;i++)city.update(1/hz,i/hz)
    assert.equal(city.postStats.postHits,1)
    assert(tip().y<braced.y-.1,'Pole did not follow the collapsing roof')
    outcomes.push([hz,hit])
  }
  city.reset()
  assert.deepEqual(tip(),start)
  assert.deepEqual(target(),pole)
  assert.deepEqual(taxi(),car)
  assert.equal(city.postStats.fallen,0)
}
// A tower can knock lamp posts down through its actual floor contacts.
// This fixture only damages the building. No direct prop hits are injected.
const blocks=createBuildings(scene,city.lots)
const dust=aftermath(scene,city,blocks,{impact(){},collapse(){}},city)
const dir=new V(0,0,-1),lot=city.lots.find(l=>l.x===32&&l.z===248)
const strike=blocks.ray(new V(32,3,lot.z+lot.d/2+.5),dir,12)
let contacts=0
const hit=scene.userData.onFloorImpact
scene.userData.onFloorImpact=(...args)=>{contacts++;hit(...args)}
blocks.damage(strike.point,98,dir,strike)
assert.equal(city.postStats.fallen,0)
for(let i=0;i<180;i++){city.update(1/30,i/30);blocks.update(1/30)}
assert(contacts>4&&city.postStats.fallen>0)
assert.equal(city.postStats.active,0)
console.log('POSTS OK',outcomes,contacts,'floor contacts',city.postStats)
blocks.dispose();city.reset();dust.reset()
