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

console.log(city.lots.filter(t=>t.floors>=23&&Math.abs(t.x)<185).map(t=>[t.x,t.z,t.w,t.d,t.floors]))