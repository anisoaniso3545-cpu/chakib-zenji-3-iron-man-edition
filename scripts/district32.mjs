// Run from the game root: node test/district32.mjs
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {Scene, Vector3 as V} from 'three'
import {createCity} from '../src/city.js'

// Only the canvas paint calls are stubbed. Geometry, decals, collision rays,
// live instance buffers, partial destruction and reset all use createCity.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({measureText:()=>({width:88}),createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene)
const batches=scene.getObjectByName('Harbour district').children.filter(o=>o.isInstancedMesh)
const fixtures=batches.filter(m=>m.geometry.name.startsWith('Crosstown / '))
assert.equal(fixtures.length,2)
const down=new V(0,-1,0),a=new V(),b=new V(),c=new V()
const close=(x,y)=>Math.abs(x-y)<1e-4
let triangles=0,bytes=0

function checkMesh(mesh){
  const g=mesh.geometry,{position,normal,color}=g.attributes
  assert(mesh.material.vertexColors)
  assert.equal(g.groups.length,0)
  assert.equal(normal.count,position.count)
  assert.equal(color.count,position.count)
  assert(color.normalized)
  assert(g.index.array instanceof Uint16Array)
  bytes+=g.index.array.byteLength
  for(const attr of Object.values(g.attributes))bytes+=attr.array.byteLength
  triangles+=mesh.count*g.index.count/3
  for(let i=0;i<position.count;i++){
    assert(close(a.fromBufferAttribute(normal,i).length(),1),'non-unit normal')
  }
  for(let i=0;i<g.index.count;i+=3){
    a.fromBufferAttribute(position,g.index.getX(i))
    b.fromBufferAttribute(position,g.index.getX(i+1))
    c.fromBufferAttribute(position,g.index.getX(i+2))
    assert(b.sub(a).cross(c.sub(a)).lengthSq()>1e-12,'invalid triangle')
  }
  g.computeBoundingBox()
  return g.boundingBox
}

for(const [name,count,box,target,radius,heights] of [
  ['metro',59,[1.26,3.28,3.43],[-11.6,358],4.6,[3.14,2.3236,1.1304,0]],
  ['corner',6,[.67,1.50,.37],[13.8,289.44],3.88,[1.492,1.1642,.7619,0]]
]){
  const mesh=fixtures.find(m=>m.geometry.name==='Crosstown / '+name)
  assert.equal(mesh.count,count)
  const {min,max}=checkMesh(mesh)
  assert(min.y>=0&&min.y<.01&&max.y<box[1]&&max.y>box[1]-.05,'fixture height')
  assert(Math.max(-min.x,max.x)<box[0]&&Math.max(-min.z,max.z)<box[2],'fixture footprint')
  const matrices=mesh.instanceMatrix.array,rest=matrices.slice()
  const labels=[]
  for(let i=0;i<matrices.length;i+=16){
    const x=matrices[i+12],z=matrices[i+14]
    const facing=matrices[i+10]
    assert.equal(facing,Math.sign(x),'street-facing orientation')
    // Verify signs on both sides of the street, including the two inner maps.
    const found=[]
    for(const entry of batches){
      if(!entry.material.map||!entry.material.isMeshBasicMaterial)continue
      const data=entry.instanceMatrix.array
      for(let j=0;j<data.length;j+=16){
        const dx=data[j+12]-x,dy=data[j+13],dz=data[j+14]-z
        const plate=name==='metro'
          ?close(dx,0)&&close(dy,1.62)&&(close(Math.abs(dz),2.99)||close(Math.abs(dz),3.15))
          :close(dx,-.342*facing)&&close(dy,.814)&&close(dz,.283*facing)
            ||close(dx,.342*facing)&&close(dy,.972)&&close(dz,.296*facing)
        if(!plate)continue
        const expected=name==='metro'?Math.sign(dz)*(Math.abs(dz)>3.07?1:-1):facing
        assert.equal(Math.sign(data[j+10]),expected,'flipped decal')
        found.push([data,j,data.slice(j,j+16)])
      }
    }
    assert.equal(found.length,name==='metro'?4:2)
    if(close(x,target[0])&&close(z,target[1]))labels.push(...found)
  }
  assert(labels.length)
  const [x,z]=target
  const height=()=>city.ray(new V(x,4,z),down,4)?.point.y??0
  assert(close(height(),heights[0]))
  const originalIndex=mesh.geometry.index.array.slice()
  for(let stage=1;stage<=3;stage++){
    city.damage(new V(x,.3,z),radius,down)
    assert(close(height(),heights[stage]),name+' stage '+stage)
    assert.deepEqual(mesh.geometry.index.array,originalIndex,'shared geometry modified')
    for(let i=0;i<matrices.length;i+=16){
      if(close(rest[i+12],x)&&close(rest[i+14],z)){
        assert(matrices.slice(i,i+15).every(v=>v===0),'intact fixture still visible')
      }else assert.deepEqual(matrices.slice(i,i+16),rest.slice(i,i+16),'another instance was damaged')
    }
    const survivor=scene.children.find(m=>m.geometry?.name===mesh.geometry.name)
    assert(survivor)
    assert.equal(survivor.visible,stage<3)
    if(stage<3){
      const live=survivor.geometry.index.array
      assert(live.includes(0)&&live.some((v,i)=>!v&&originalIndex[i])&&live.some(v=>v>0))
    }
  }
  for(const [data,j] of labels)assert(data.slice(j,j+15).every(v=>!v),'floating decal')
  city.reset()
  assert(close(height(),heights[0]))
  assert.deepEqual(matrices,rest)
  assert(!scene.children.some(m=>m.geometry?.name===mesh.geometry.name),'lingering damage mesh')
  for(const [data,j,base] of labels)assert.deepEqual(data.slice(j,j+16),base,'decal reset')
  console.log(name,count,'instances',mesh.geometry.index.count/3,'triangles each')
}
const payload=statSync(new URL('../models/generated/district32-data.js',import.meta.url)).size
assert(payload<46000&&triangles<35000&&bytes<85000)
console.log('DISTRICT OK',{batches:fixtures.length,triangles,geometryBytes:bytes,sourceBytes:payload})
