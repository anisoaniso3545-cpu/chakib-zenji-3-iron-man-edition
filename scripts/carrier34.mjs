import {createBuildings} from '../src/buildings.js'
import {strict as assert} from 'node:assert'
import {Scene, Vector3 as V} from 'three'
import {createCity} from '../src/city.js'
import {terrain} from '../src/terrain.js'
import {carrier33} from '../src/carrier33.js'

// Stub only canvas drawing. Use the actual seed, local city lots, building
// bay fracture, falling meshes and terrain elevation buffers.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({measureText:()=>({width:88}),createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene),land=terrain(scene,city)
scene.userData.ground=land.ground
const lots=city.lots.filter(l=>Math.abs(l.x+364)<188&&Math.abs(l.z+242)<160)
const blocks=createBuildings(scene,lots),down=new V(0,-1,0),eye=new V(-364,260,-242)
const effects=[],sites=[],scars=[]
let frame=0
const c=carrier33(scene,{
  ground:land.ground,lots:city.lots,roof:(o,d,r)=>blocks.ray(o,d,r),
  impact:(p,r)=>effects.push({frame,p,r}),
  collapse(p,r,d,l){
    const n=blocks.damage(p,r,d,{id:l.id},true)
    sites.push({frame,id:l.id,n,x:l.x,z:l.z,collapses:blocks.stats.collapses})
    return n
  },
  surface(p,r,d){
    const before=land.ground(p.x,p.z)
    land.damage(p,r)
    city.damage(p,r,d)
    scars.push({frame,p,r,before,after:land.ground(p.x,p.z)})
  }
})
function tick(seconds,hz=60){
 for(let i=0;i<Math.round(seconds*hz);i++){
   frame++
   c.update(1/hz,eye)
   blocks.update(1/hz)
 }
}
function hitFan(i){c.damage(new V(...c.stats().fans[i].point),36,down)}
const wreckMeshes=()=>scene.children.filter(m=>/^Meridian • (fractured|broken)/.test(m.name))
function restore(){
 c.reset();blocks.reset();city.reset();land.reset()
 frame=effects.length=sites.length=scars.length=0
 assert.equal(wreckMeshes().length,0)
 assert.equal(c.stats().pendingHits,0)
 assert.equal(c.stats().wreckParts,0)
 assert.equal(c.rubbleRay(eye,down,325),null)
 assert.equal(blocks.stats.collapses,0)
}
const damaged=(x,z)=>sites.some(s=>s.x===x&&s.z===z)
function checkJobs(){
 assert.equal(c.stats().pendingHits,0)
 assert.equal(new Set(sites.map(s=>s.id)).size,sites.length)
 assert.equal(blocks.stats.collapses,sites.length)
 assert.ok(sites.every(s=>s.n>0))
 const jobs=[...scars,...sites].sort((a,b)=>a.frame-b.frame)
 assert.ok(jobs.every((a,k)=>!k||a.frame-jobs[k-1].frame>=3),'work was not spread over updates')
 assert.ok(effects.every((a,k)=>!k||a.frame-effects[k-1].frame>=18),'impact audio burst')
 assert.ok(scars.every(s=>s.after<=s.before-3))
}
assert.ok(c.damage(c.world(new V(0,0,0)),28,down))
tick(2)
assert.equal(sites.length+scars.length,0,'no damage before contact')
tick(8)
assert.equal(c.falling,false)
assert.equal(c.stats().remaining,22)
assert.equal(c.stats().resting,1)
assert.ok(damaged(-384,-248)&&damaged(-344,-248))
assert.equal(sites.length,2,'only the two buildings underneath the isolated centre plate')
assert.equal(scars.length,1)
checkJobs()
restore()
hitFan(0);hitFan(1)
tick(12)
checkJobs()
const stats=c.stats()
assert.ok(stats.wrecked&&stats.resting>=5&&stats.debris===0)
assert.ok(stats.crushed>=8)
assert.ok(stats.groundHits>=8)
assert.ok(effects.some(e=>e.r===44))
for(const [x,z] of [[-384,-248],[-344,-248],[-448,-268],[-448,-228],[-260,-268],[-280,-228]]){
 assert.ok(damaged(x,z),'deck footprint missed '+[x,z])
}
const spared=lots.find(l=>l.x===-364&&l.z===-332)
assert.ok(spared&&!damaged(spared.x,spared.z),'outside bow must survive')
assert.equal(blocks.ray(new V(spared.x,190,spared.z),down,200)?.id,spared.id)
const chunks=wreckMeshes()
assert.equal(chunks.length,stats.resting)
const positions=chunks.map(m=>m.position.clone())
assert.ok(chunks.some(m=>m.geometry.index.count>4500),'deck split into tiny pieces')
assert.ok(chunks.every(m=>m.scale.equals(new V(1,1,1))&&m.visible))
for(const m of chunks){
 const p=m.position.clone().setY(100)
 const hit=c.rubbleRay(p,down,130)
 assert.ok(hit?.carrierWreck&&hit.normal.length()>.99,'no physical wreck at '+p.toArray())
}
tick(70)
assert.ok(chunks.every((m,i)=>m.visible&&m.parent===scene&&m.position.equals(positions[i])&&m.scale.equals(new V(1,1,1))))
console.log('Meridian city contacts OK',{collapses:blocks.stats.collapses,area:blocks.stats.area,
   scars:scars.length,resting:stats.resting,first:sites[0].frame,last:sites.at(-1).frame,sounds:effects.length})
restore()
// Restore during the impact cascade. No stale damage in the new city.
hitFan(0);hitFan(1)
for(let n=0;n<600&&!c.stats().pendingHits;n++)tick(1/60)
assert.ok(c.stats().pendingHits>0)
restore()
tick(4)
assert.equal(sites.length+scars.length+effects.length,0)
assert.equal(blocks.stats.collapses,0)
blocks.dispose()
