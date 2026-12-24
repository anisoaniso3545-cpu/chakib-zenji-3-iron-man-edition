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



const cars=city.trafficStats.map(a=>({...a,speed:a.speed,w:a.width,h:a.height,d:a.length,x0:a.x,z0:a.z}))
const {streets}=await import('../src/traffic29.js')
const net=streets(cars,[])
const touches=new Map(),moving=cars.filter(c=>c.moving)
let counts=0,worst=0
for(let n=0;n<2300;n++){
 net.advance(.1)
 if(n%460===459)console.log(n,net.stats(),moving.filter(c=>c.drive!==0).length)
 if(n%2)continue
 const bins=new Map()
 for(const c of cars){
   const key=Math.floor(c.x/8)+1000*Math.floor(c.z/8)
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
     const found=bins.get(key+i+j*1000)
     if(!found)continue
     for(const o of found){
       if(!o.moving&&!c.moving)continue
       const x=Math.abs(c.x-o.x),z=Math.abs(c.z-o.z)
       const pen=Math.min((c.w+o.w)*.5-x,(c.d+o.d)*.5-z)
       if(pen<.04)continue
       const pair=c.id+','+o.id
       if(!touches.has(pair)){
         if(touches.size<5)console.log(n,pair,...[c,o].map(q=>[q.x,q.z,q.dx,q.dz,q.drive,q.offset]))
         touches.set(pair,0)
       }
       worst=Math.max(worst,pen)
       touches.set(pair,touches.get(pair)+1);counts++
     }
   }
   if(!bins.has(key))bins.set(key,[])
   bins.get(key).push(c)
 }
}
console.log('overlap',touches.size,counts,worst)
assert(net.stats().changes>100)
assert.equal(touches.size,0)
