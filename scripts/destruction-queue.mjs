import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {Scene, Vector3 as V} from 'three'
import {createBuildings} from '../src/buildings.js'
import {createCity} from '../src/city.js'

const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const lots=createCity(new Scene()).lots.filter(l=>l.x>-30&&l.x<240&&l.z>56&&l.z<324)
delete globalThis.document
const scene=new Scene(),world=createBuildings(scene,lots),push=new V(0,-.2,-1).normalize()
scene.userData.ground=()=>0
const originals=scene.children.filter(m=>m.geometry?.attributes.skinUVW&&!m.isInstancedMesh)
const initial=originals.map(m=>m.geometry.index.array.slice())
const tick=n=>{for(let i=0;i<n;i++)world.update(1/60)}
const strike=k=>world.damage(new V([52,156,52,156][k%4],13+Math.floor(k/4)*24,144+104*(k%4>=2?1:0)),34,push)
function reset(){
  world.reset()
  tick(3)
  for(const [i,m] of originals.entries())assert.deepEqual(m.geometry.index.array,initial[i])
  assert(!scene.children.some(m=>/^(Falling masonry|Fractured masonry|Damaged structure|Rooftop load)/.test(m.name)))
  if(world.backlog)assert.equal(Object.values(world.backlog).reduce((a,b)=>a+b),0)
}
// Compare the positions, normals, texture coordinates, tints, and triangle
// indices of every surviving building and its original trim mask.
function fingerprint(){
  const h=createHash('sha256')
  for(const m of originals)h.update(m.geometry.index.array)
  const meshes=scene.children.filter(m=>/^(Fractured masonry|Damaged structure)/.test(m.name)).sort((a,b)=>a.name.localeCompare(b.name))
  let triangles=0
  for(const m of meshes){
    h.update(m.name)
    const g=m.geometry
    for(const a of Object.values(g.attributes))h.update(a.array.subarray(0,a.count*a.itemSize))
    h.update(g.index.array.subarray(0,g.index.count))
    triangles+=g.index.count/3
  }
  return {meshes:meshes.length,triangles,hash:h.digest('hex')}
}
function probe(){
  const h=createHash('sha256'),dir=new V(0,0,-1)
  for(let i=1;i<=55;i++)for(let y=2;y<48;y+=2){
    const hit=world.ray(new V(102+i*2,y,208),dir,119,i%2?.28:0)
    h.update(hit?[hit.id,hit.distance.toFixed(5),...hit.normal.toArray()].join(','):'-')
  }
  return h.digest('hex')
}
strike(0);tick(1);reset()
strike(1);const hits=probe();tick(180);assert.equal(probe(),hits);console.log('probe',hits);reset()
for(const interval of [1,20]){
  const n=[]
  for(let i=0;i<8;i++){n.push(strike(i));tick(interval)}
  tick(640)
  assert.deepEqual(n,[2428,1644,1532,1715,2,1428,38,1446])
  assert.equal(hits,'338f9de86166f9b9b97f60b5d439b458d9bf83964f755ecc69b8da31d6c665e5')
  assert.deepEqual(world.stats,{area:138288,collapses:4})
  assert.deepEqual(fingerprint(),{meshes:24,triangles:671847,hash:'14f1e0d132e7d19ab7190f6bf8e06c8e1614f1365d0a833f8d2328346e643da3'})
  assert.deepEqual(world.backlog,{surfaces:0,pending:0,detail:0})
  console.log('PASS',interval,world.stats,fingerprint())
  reset()
}
world.dispose()
