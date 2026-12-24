import {strict as assert} from 'node:assert'
import {Scene, Vector3 as V} from 'three'
import {createCity} from '../src/city.js'
import {createBuildings} from '../src/buildings.js'
import {DECK_Y,PORTAL_Y,CEILING,deflect,TILT} from '../src/altitude36.js'

// Use the actual lot generator. Only texture painting requires a canvas stub.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene)

const world=createBuildings(scene,city.lots)
scene.updateMatrixWorld()
let tallest=0
scene.traverse(o=>{
 if(!o.geometry?.attributes.skinUVW)return
 const g=o.geometry;g.computeBoundingBox()
 tallest=Math.max(tallest,g.boundingBox.clone().applyMatrix4(o.matrixWorld).max.y)
})
assert(tallest>300&&tallest<DECK_Y-40&&DECK_Y+55<PORTAL_Y&&PORTAL_Y+98*Math.cos(TILT)+12<CEILING)
scene.userData.classicFlight=true
const down=new V(0,-1,0)
let clearance=Infinity
for(let j=0;j<800;j++){
 city.update(.1)
 const helicopters=city.fleetStats.helicopters
 assert.equal(helicopters.length,3)
 const pos=new V(...helicopters[2].position)
 const hit=world.ray(pos.clone().setY(400),down,405,7)
 if(hit)clearance=Math.min(clearance,pos.y-hit.point.y)
}
console.log({tallest,clearance})
assert(clearance>5)
const portal=new V(-62,PORTAL_Y,0)
for(const side of [-1,1])for(let x=-90;x<=90;x+=3){
 const p=portal.clone().add(new V(x,side*21,0)),v=new V(0,-side*150,0)
 for(let n=0;n<12;n++){
   p.addScaledVector(v,1/60);deflect(p,v,portal,1)
   assert(side*(p.y+1-PORTAL_Y)>9)
 }
}
console.log('PASS airspace36')
