import {strict as assert} from 'node:assert'
import {Scene, Vector3 as V} from 'three'
import {createCity} from '../src/city.js'
import {terrain} from '../src/terrain.js'
import {parkTree} from '../src/parks.js'

// Keep the exact scene, bounds and damage buffers. Rendering and actual
// mouse input are exercised separately in park-gallery17.mjs.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene),land=terrain(scene,city)
scene.userData.ground=land.ground
const down=new V(0,-1,0)
const world=(p,x,y,z)=>new V(p.x+p.c*x+p.s*z,y,p.z+p.c*z-p.s*x)
const trace=(p,x,z)=>city.ray(world(p,x,24,z),down,40)
const root=p=>scene.getObjectByName('Garden '+p.x+' '+p.z)
const clean=city.parkStats
const radii=[.18,.38,.4]
assert.equal(clean.sites,25)
assert.equal(city.lots.filter(t=>!t.north).length,565)
assert.equal(city.lots.length,686)
assert.equal(city.lots[432].seed,554563628)
assert.equal(new Set(city.parks.map(p=>p.quarter)).size,4)

const targets=[
  ['fountain',0,0],['rim',0,5.6],['pool',0,4],['basket',17,-30],['backstop',21,-30.82],
  ['cafe',-16,15],['lantern',3,11],['pergola',21.31,21],['bench',7,7],
  ['flowers',14,14],['rock',-25,-28]
]
const banks=scene.getObjectByName('Harbour district').children.filter(m=>m.material===city.pavement)
assert.equal(banks.length,2)
const intact=banks.map(m=>m.geometry.index.array.slice())
for(const p of city.parks){
  for(const [kind,x,z] of targets)assert.equal(trace(p,x,z)?.garden,kind)
  assert.equal(trace(p,21,21),null,'Empty space between pergola slats must remain open')
  assert.equal(trace(p,17,-18),null,'Court must be clear')
  assert.equal(trace(p,0,31),null,'Path must be clear')
  for(const r of radii){
    const top=city.ray(world(p,0,9,0),down,14,r)
    assert.equal(top?.garden,'fountain')
    assert(Math.abs(top.point.y-(3.92+r))<1e-5&&top.normal.y>.999)
    const inDoor=city.ray(world(p,21,1.3,25),new V(-p.s,0,-p.c),8,r)
    assert.equal(inDoor,null,'Open pergola passage must stay clear')
    const wall=city.ray(world(p,21,1.2,-26),new V(-p.s,0,-p.c),8,r)
    assert.equal(wall?.garden,'backstop')
    const tree=parkTree(p,3)
    const trunk=city.ray(new V(tree.x+.94,1.2,tree.z),new V(-1,0,0),2,r)
    assert.equal(trunk?.garden,'tree')
  }
  const bank=banks.find(m=>Math.sign(m.position.z)===Math.sign(p.z))
  const {position,gardenCoord:uv}=bank.geometry.attributes
  const stride=bank.geometry.userData.verticesPerTile
  assert(stride>100)
  const i=stride*((p.x+780)/104+16*(p.z-bank.userData.startZ-52)/104)
  for(let j=i;j<i+stride;j++){
    const u=(uv.getX(j)-.5)*76,v=(.5-uv.getY(j))*76
    const expected=world(p,u,0,v)
    assert(Math.abs(expected.x-position.getX(j))<.001)
    assert(Math.abs(expected.z-bank.position.z-position.getZ(j))<.001)
  }
}
const p=city.parks.find(a=>a.x===-260&&a.z===248)
const far=city.parks.at(-1)
const initial=root(p).levels.map(l=>l.object.geometry.index.array.slice())
const changed=()=>root(p).levels.map(l=>l.object.geometry.index.array)
const arc=trace(p,0,5.6)
assert.equal(city.damage(arc.point,.6,down),1)
assert.equal(trace(p,0,5.6),null)
assert.equal(trace(p,0,4),null,'Damaged rim must drain the water')
assert.equal(trace(p,0,0).garden,'fountain')
assert.equal(trace(p,0,-5.6).garden,'rim','One strike must leave the opposite side intact')
for(let k=0;k<2;k++){
  assert(changed()[k].some((v,i)=>v!==initial[k][i]))
  assert.deepEqual(root(far).levels[k].object.geometry.index.array,initial[k])
}
assert.equal(city.damage(arc.point,.6,down),0,'Duplicate hit counted twice')
assert.equal(trace(far,0,4).garden,'pool')
city.reset()
assert.deepEqual(changed(),initial)
for(const [kind,x,z] of targets){
  const h=trace(p,x,z)
  assert.equal(h.garden,kind)
  assert(city.damage(h.point,.64,down)>0)
  assert.notEqual(trace(p,x,z)?.id,h.id)
  assert(city.parkStats.broken>0&&city.parkStats.loose>0)
  city.reset()
  assert.deepEqual(trace(p,x,z),h)
}
// The dark spot at the foot of the tree and its actual crown instances
// must vanish together. Check both the distant and close tree variants.
const spots=[]
for(const a of city.parks){
  const tree=parkTree(a,3)
  scene.traverse(m=>{
    if(!m.isInstancedMesh||!m.material.transparent)return
    const data=m.instanceMatrix.array
    for(let i=12;i<data.length;i+=16){
      if(Math.abs(data[i]-tree.x)>.001||Math.abs(data[i+2]-tree.z)>.001||data[i+1]>.08)continue
      spots.push({tree,buffer:data.subarray(i-12,i+4),start:data.slice(i-12,i+4)})
    }
  })
}
assert.equal(spots.length,city.parks.length)
for(const {tree,buffer} of spots){
  const o=new V(tree.x,18,tree.z)
  const hit=city.ray(o,down,21)
  assert(hit&&hit.point.y>4)
  assert(city.damage(hit.point,1,down)>0)
  assert(buffer.slice(0,15).every(v=>v===0),'Tree contact shadow left behind')
  assert.notEqual(city.ray(o,down,21)?.id,hit.id)
  assert.equal(city.ray(new V(tree.x+.94,1.2,tree.z),new V(-1,0,0),2,.38),null)
}
assert.equal(city.parkStats.trees,25)
city.reset()
for(const {buffer,start} of spots)assert.deepEqual(buffer,start)

for(const q of [0,1,2,3]){
  const site=city.parks.find(a=>a.quarter===q)
  for(const [x,z] of [[17,-18],[0,31],[12,0],[21,10],[0,0]]){
    const center=world(site,x,0,z)
    const radius=5
    city.damage(center,radius,down)
    assert.equal(land.damage(center,radius),1)
    assert(land.ground(center.x,center.z)<-1)
    assert(Math.abs(land.ground(center.x+6,center.z))<1e-6)
    const tile=scene.children.find(m=>m.material===city.divot)
    assert(tile)
    const uv=tile.geometry.attributes.gardenCoord
    const index=105*(center.z-site.z+52)+(center.x-site.x+52)
    assert(Math.abs(uv.getX(index)-.5-x/76)<.001&&Math.abs(uv.getY(index)-.5+z/76)<.001)
    city.reset();land.reset()
    assert.equal(land.ground(center.x,center.z),0)
    for(let i=0;i<2;i++)assert.deepEqual(banks[i].geometry.index.array,intact[i])
  }
}
const origin=world(p,0,0,0)
city.damage(origin,51,down);land.damage(origin,51)
assert.equal(city.parkStats.broken,clean.props)
assert.equal(city.parkStats.trees,28)
for(const [,x,z] of targets)assert.equal(trace(p,x,z),null)
for(const r of radii)assert.equal(city.ray(world(p,0,9,0),down,14,r),null)
const fragments=scene.getObjectByName('Garden fragments')
for(let j=0;j<390;j++){
  city.update(1/30,j/30,land.ground)
  assert(city.parkStats.loose<=fragments.instanceMatrix.count)
  if(j===72){
    assert(fragments.visible&&fragments.count>30)
    for(let i=0;i<fragments.count;i++){
      const point=new V().fromArray(fragments.instanceMatrix.array,i*16+12)
      const floor=land.ground(point.x,point.z)
      assert(point.y>=floor-.001&&point.y<floor+1.6)
    }
  }
}
assert(!fragments.visible&&!city.parkStats.loose)
city.reset();land.reset()
assert.deepEqual(changed(),initial)
assert.deepEqual(city.parkStats,clean)
// Compare the local normal updates against Three's whole-tile method at
// actual corners, between two craters and across a road/park transition.
for(const [x,z,r] of [[-247,268,3.8],[-248,271,6.1],[-227,294,17],[0,300,9],[384,-127,3],[401,-118,23]]){
  land.damage(new V(x,0,z),r)
  for(const tile of scene.children.filter(m=>m.material===city.divot)){
    const reference=tile.geometry.clone()
    reference.computeVertexNormals()
    const a=tile.geometry.attributes.normal.array,b=reference.attributes.normal.array
    for(let i=0;i<a.length;i++)assert(Math.abs(a[i]-b[i])<1e-6,'Local normal disagrees with Three')
    reference.dispose()
  }
}
const bore=new V(-243,0,230)
for(let i=0;i<64;i++)if(!land.damage(bore,5.15))break
assert(Math.abs(land.ground(bore.x,bore.z)+9.65)<1e-5)
const tile=scene.children.find(m=>m.material===city.divot&&m.position.x===p.x&&m.position.z===p.z)
const version=tile.geometry.attributes.normal.version
assert.equal(land.damage(bore,5.15),0)
assert.equal(tile.geometry.attributes.normal.version,version,'Fully excavated ground reuploaded')
land.reset()
console.log('PARKS OK',clean.sites,'sites,',clean.props,'sections each, 4 rotations, ground, damage, LOD, shadows, debris and reset')
