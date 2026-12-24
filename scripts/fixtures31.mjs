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

const pier=makePier(scene),down=new V(0,-1,0)
for(const [label,x,z] of [['bin',10.47,312.23],['hydrant',9.79,315.25],['bollard',16.2,289.84],['bench',-788,75],['news',13.8,289.44]]){
 const check=()=>city.ray(new V(x,2,z),down,2.1)?.point.y??0
 const stages=[check()]
 for(let i=0;i<3;i++){city.damage(new V(x,.25,z),3.88,down);stages.push(check())}
 console.log(label,stages)
 assert(stages[0]>stages[1]&&stages[1]>stages[2]&&stages[2]>0&&!stages[3])
 city.reset();assert.equal(check(),stages[0])
}
for(const [key,x,y,z,r] of [['tower',-56,4,-1178,7.6],['gate',-208,12,-1041,5.9]]){
 const check=()=>pier.ray(new V(x,55,z),down,60)?.point.y??0
 const stages=[check()]
 for(let i=0;i<3;i++){pier.damage(p.set(x,y,z),r);stages.push(check())}
 console.log(key,stages)
 assert(stages[0]>stages[1]&&stages[1]>stages[2]&&stages[2]>0&&!stages[3])
 pier.reset();assert.equal(check(),stages[0])
}
for(const [key,x,y,z,r] of [['orbit',-64,13,-1095,6.6],['swings',-151,33,-1095,7],['coaster',-317,9,-1080,8.6]]){
 const phases=[]
 for(let i=0;i<3;i++){assert(pier.damage(p.set(x,y,z),r));phases.push(pier.fragments().released)}
 console.log(key,phases)
 assert(phases[0]>0 && phases[1]>phases[0])
 assert(!pier.start(key));pier.reset()
 assert.equal(pier.fragments().retained,0)
 assert(pier.start(key));pier.stop()
}
