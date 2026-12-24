import {strict as assert} from 'node:assert'
import {Scene, Vector3} from 'three'
import {readFileSync} from 'node:fs'
import {embed19} from '../scripts/embed19.mjs'
import {model19,parse19} from '../src/assets19.js'
import {createCity} from '../src/city.js'

const files=['titan','astoria','street','tower','wardrobe','district20','architecture21','vehicles21','people21','rig23']
for(const type of files){
  const parts=model19(type)
  assert(parts.length>0)
  assert.strictEqual(parts,model19(type))
  for(const {geometry:g,name,color} of parts){
    assert(name && color.isColor && g.index.count%3===0)
    assert.equal(g.attributes.normal.count,g.attributes.position.count)
    assert(g.index.array.every(i=>i<g.attributes.position.count))
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
  }
}
assert.throws(()=>parse19(readFileSync('models/glb/street.glb').subarray(0,40)))
for(const key of [...files,'pilot']){
  globalThis.location={search:'?'+key+'=0'}
  globalThis.__ASSETS19__=JSON.parse(embed19(files,true).__ASSETS19__)
  const loader=await import('../src/assets19.js?case='+key)
  await loader.prepare19()
  for(const type of files){
    const show=key!=='pilot' && key!==type && !(key==='astoria' && type==='street') && !(key==='wardrobe' && type==='rig23')
    assert.equal(loader.model19(type).length,show?model19(type).length:0)
  }
}
delete globalThis.location
delete globalThis.__ASSETS19__
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData(){return {data:[]}}},{get:(target,k)=>target[k]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene)
const parts={}
scene.traverse(o=>{if(o.geometry?.name.startsWith('Astoria / '))parts[o.geometry.name.split(' / ')[1]]=o})
assert.deepEqual(Object.keys(parts).sort(),['Local','Piazza','Roastery'])
const down=new Vector3(0,-1,0),origin=new Vector3()
for(const [key,mesh] of Object.entries(parts)){
  const a=mesh.instanceMatrix.array
  const rest=a.slice()
  assert.equal(mesh.count,key==='Piazza'?3:1)
  for(let i=0;i<mesh.count;i++){
    origin.fromArray(a,i*16+12);origin.y=5
    const hit=city.ray(origin,down,6)
    assert(hit && hit.distance<2.32,key+' hit')
    for(let k=0;k<2;k++)city.damage(hit.point,3.6,down)
    const chipped=city.ray(origin,down,6)
    assert(chipped&&chipped.distance>hit.distance,'upper trim should detach')
    city.damage(chipped.point,3.6,down)
    const low=city.ray(origin,down,6)
    console.log(key,hit.distance,chipped?.distance,low?.distance);assert(!low||low.distance>=chipped.distance,'upper clearance cannot shrink')
    for(let k=0;k<2;k++)city.damage(low?.point??new Vector3(origin.x,.3,origin.z),3.6,down)
    assert.equal(city.ray(origin,down,6),null,'fixture should clear')
    assert(a.slice(i*16,i*16+15).every(v=>v===0))
    for(let j=0;j<mesh.count;j++)if(j!==i)
      assert.equal(a[j*16+12],rest[j*16+12],'neighbour still visible')
    city.reset()
    assert.deepEqual(a,rest)
  }
}
for(const radius of [0,.18,.38]){
  const front=new Vector3(20.6,.53,287),back=new Vector3(0,0,-1)
  const hit=city.ray(front,back,4.3,radius)
  assert(hit&&hit.distance<2,'counter must stop body, camera and shots')
  city.damage(hit.point,4,back)
  assert(city.ray(front,back,4.3,radius),'counter must remain after canopy strike')
  city.damage(hit.point,7,back)
  assert.equal(city.ray(front,back,4.3,radius),null,'invisible counter remained solid')
  city.reset()
  assert(city.ray(new Vector3(8,1.56,242),new Vector3(1,0,0),4.3,radius)?.distance<3,'shelter end panel')
  assert.equal(city.ray(new Vector3(8,1.8,239),new Vector3(1,0,0),2.88,radius),null,'shelter entrance')
}
console.log('GLB OFFLINE OK | flags, finite arrays, compressed assets, bounds, street hits and reset')
