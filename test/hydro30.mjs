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

const {works}=await import('../src/hydro30.js')
const dam=works(scene),q=new V(),east=new V(1,0,0),down=new V(0,-1,0)
const clock=()=>city.ray(new V(-24.65,23,284.5),down,22)?.point.y??0
const levels=[clock()]
for(let i=0;i<3;i++){
 city.damage(q.set(-24.65,5,284.5),5.2,down)
 levels.push(clock())
}
console.log('clock heights',levels)
assert(levels[0]>levels[1]&&levels[1]>levels[2]&&levels[2]>0&&!levels[3])
city.reset();assert.equal(clock(),levels[0])
const pier=makePier(scene)
const roof=()=>pier.ray(q.set(-238,12,-1043),down,14)?.point.y??0
const market=[roof()]
for(let i=0;i<3;i++){pier.damage(q.set(-238,2,-1043),5.7);market.push(roof())}
console.log('kiosk',market)
assert(market[0]>market[1]&&market[1]>market[2]&&market[2]>0&&!market[3])
pier.reset();assert.equal(roof(),market[0])
for(const [x,z] of [[312,456],[-416,-560]]){
 assert.equal(dam.ray(q.set(x,2,z),east,15,0).works,'tunnel')
 assert(!dam.ray(q.set(x+6.4,1,z-32),new V(0,0,1),66,1))
 assert(dam.ray(q.set(x,12,z),down,10,0))
}
q.set(848,22,-1110)
assert(dam.damage(q,4))
assert.equal(dam.flood.open,0)
dam.damage(q,22)
assert(dam.flood.open>1)
for(let i=0;i<60;i++)dam.update(.05)
assert(land.ground(0,0)>-5)
assert.equal(land.ground(-700,612),0)
for(let i=0;i<400;i++)dam.update(.05)
console.log('flood',dam.flood)
assert(land.ground.isWater(712,-912)&&land.ground(712,-912)>1)
assert(land.ground(-700,612)===0)
dam.reset();assert(!land.ground.isWater(712,-912));assert.equal(land.ground(0,0),-5)
console.log('HYDRO OK')
