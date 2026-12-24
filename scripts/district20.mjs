// From game root, node test/district20.mjs
import {strict as assert} from 'node:assert'
import {Scene, Vector3} from 'three'
import {createCity} from '../src/city.js'
import {model19} from '../src/assets19.js'
import {embed19} from '../scripts/embed19.mjs'

const models=model19('district20')
assert.deepEqual([...new Set(models.map(o=>o.name))].sort(),['Headhouse','Horologium','Lighterage'])
for(const {geometry:g} of models){
  assert(g.index.count>0 && g.index.count%3===0)
  assert(g.index.array.every(i=>i<g.attributes.position.count))
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
}
globalThis.__ASSETS19__=JSON.parse(embed19(['district20'],true).__ASSETS19__)
for(const query of ['pilot=0','district20=0','district20=1']){
  globalThis.location={search:'?'+query}
  const assets=await import('../src/assets19.js?case='+query)
  await assets.prepare19()
  assert.equal(assets.model19('district20').length,query.endsWith('1')?models.length:0)
}
delete globalThis.location
delete globalThis.__ASSETS19__

// Canvas readback consumes the road RNG before lot generation. Match its
// dimensions so that we exercise the real game footprints and street trees.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData(x,y,w,h){return {data:new Uint8Array(4*w*h)}}},{get:(target,k)=>target[k]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene)
const pieces={}
scene.traverse(o=>{if(o.geometry?.name.startsWith('Meridian / '))pieces[o.geometry.name.split(' / ')[1]]=o})
assert.equal(city.lots.filter(l=>l.x===-156&&l.z===144).length,1)
const down=new Vector3(0,-1,0),east=new Vector3(1,0,0),north=new Vector3(0,0,-1)
// Find the transit atlas through the first clock face. Only decals backed
// by this material belong to these three municipal models.
const labels=[]
scene.traverse(o=>{if(o.isInstancedMesh&&o.material.isMeshBasicMaterial&&o.material.map)labels.push(o)})
const clock=pieces.Horologium.instanceMatrix.array
const atlas=labels.find(o=>{
  const a=o.instanceMatrix.array
  return a[12]===clock[12]&&Math.abs(a[13]-11.536*clock[0])<.001&&Math.abs(a[14]-clock[14])<2
})?.material
assert(atlas,'missing clock face decal')
const decals=labels.filter(o=>o.material===atlas).map(o=>[o.instanceMatrix.array,o.instanceMatrix.array.slice()])
assert.equal(decals.reduce((sum,[a])=>sum+a.length/16,0),30)
let triangles=0
for(const [name,count] of Object.entries({Headhouse:3,Horologium:3,Lighterage:5})){
  const mesh=pieces[name],a=mesh.instanceMatrix.array,rest=a.slice()
  triangles+=mesh.geometry.index.count*mesh.count/3
  assert(mesh.isInstancedMesh)
  assert.equal(mesh.count,count)
  mesh.geometry.computeBoundingBox()
  const b=mesh.geometry.boundingBox
  assert(Math.abs(b.min.y)<.01)
  for(let i=0;i<mesh.count;i++){
    const x=a[i*16+12], z=a[i*16+14], scale=a[i*16]
    for(const l of city.lots)assert(!(Math.abs(x-l.x)<l.w*.5+b.max.x*scale &&
      z+b.max.z*scale>l.z-l.d*.5 && z+b.min.z*scale<l.z+l.d*.5),name+' overlaps building '+l.id)
    const p=new Vector3(x,23,z)
    const hit=city.ray(p,down,22)
    assert(hit && hit.point.y>5,name+' roof/foundation hit')
    city.damage(hit.point,.31,down)
    assert(city.ray(p,down,21.5),'single chip took down foundation')
    // The upper floors detach in stages. Aim each hit at the exposed
    // surface at the original XZ coordinates.
    for(let strike=0;strike<4;strike++){
      const target=city.ray(p,down,22)
      assert.equal(target?.id,hit.id,name+' lost its collidable surface before strike '+(strike+1))
      city.damage(target.point,4.5,down)
    }
    assert(a.slice(i*16,i*16+15).every(v=>v===0))
    assert(!city.ray(p,down,21.5),'hidden hull '+name)
    for(let j=0;j<mesh.count;j++)if(j!==i)assert.equal(a[j*16+12],rest[j*16+12])
    let removed=0
    for(const [current,initial] of decals)for(let k=0;k<initial.length;k+=16){
      const inFootprint=Math.abs(initial[k+12]-x)<=b.max.x*scale+.04&&Math.abs(initial[k+14]-z)<=b.max.z*scale+.04
      if(inFootprint){
        assert(current.slice(k,k+15).every(v=>v===0),'decal left floating')
        removed++
      }else assert.deepEqual(current.slice(k,k+16),initial.slice(k,k+16),'nearby decal changed')
    }
    assert.equal(removed,{Horologium:4,Headhouse:6,Lighterage:0}[name])
    city.reset()
    assert.deepEqual(a,rest)
    for(const [current,initial] of decals)assert.deepEqual(current,initial,'decal reset')
  }
}
assert(triangles<47000)
for(const radius of [0,.18,.38]){
  assert.equal(city.ray(new Vector3(0,3,313),north,85,radius),null,'launch lane')
  assert.equal(city.ray(new Vector3(-164,3,77),east,8,radius),null,'quay walkway')
  assert.equal(city.ray(new Vector3(-163,2,63),east,6,radius),null,'open river below jib')
  assert(city.ray(new Vector3(-163,14,67),east,6,radius),'solid jib')
}
assert.equal(city.damage(new Vector3(-160,3,77),.44,down),0,'hit under crane')
assert(city.ray(new Vector3(-163,14,67),east,6),'crane survived near miss')
for(let i=0;i<5;i++)city.damage(new Vector3(-160,14,67),4.1,down)
assert.equal(city.ray(new Vector3(-163,14,67),east,6),null,'jib removed')
assert.equal(city.ray(new Vector3(-163,10,59.37),east,6),null,'rope removed')
city.reset()
assert(city.ray(new Vector3(-163,10,59.37),east,6),'rope reset')
console.log('MERIDIAN OK | 11 instances, 30 decals, '+triangles+' tris, lots, roofs, lane, quay and crane damage/reset')
