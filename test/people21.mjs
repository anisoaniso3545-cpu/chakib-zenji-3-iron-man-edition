// Run from the game root. This checks production models, including all
// mirrored limbs, every wardrobe combination, distance tiers and rig slots.
import {strict as assert} from 'node:assert'
import {statSync} from 'node:fs'
import * as T from 'three'
import {model19} from '../src/assets19.js'
import {makeIncidents} from '../src/incidents.js'
import {createCrowd} from '../src/pedestrians.js'

const scene=new T.Scene(),pos=new T.Vector3(0,0,320),forward=new T.Vector3(0,0,-1)
const bytes=statSync('models/glb/people21.glb').size
assert(bytes<1_300_000)
const modules=new Set(model19('people21').map(q=>q.name))
assert(modules.size>=50)
const crowd=createCrowd(scene,{ground:()=>0})
crowd.update(1/60,pos)
const root=scene.getObjectByName('Pedestrians')
const layer=name=>root.getObjectByName(name)
assert.equal(root.children.length,11)
let triangles=0
function checkGeometry(g){
  assert(g.name.startsWith('Meridian · '),g.name)
  const n=g.attributes.position.count
  assert(g.index.count>0&&g.index.count%3===0)
  assert(g.index.array.every(v=>v<n))
  for(const a of Object.values(g.attributes)){
    assert(a.array.every(Number.isFinite),g.name)
    if(!a.isInstancedBufferAttribute)assert.equal(a.count,n)
  }
  return g.index.count/3
}
for(const o of root.children){
  if(o.name==='Contact shadows')continue
  assert(o.isInstancedMesh)
  assert(o.count>0&&o.count<=o.instanceMatrix.count,o.name)
  assert(o.instanceMatrix.array.every(Number.isFinite))
  triangles+=o.count*checkGeometry(o.geometry)
  const rule=o.geometry.attributes.dyeRule
  for(let i=0;i<rule.count;i++){
    assert(rule.getX(i)>=0&&rule.getX(i)<=5)
    assert(rule.getY(i)>=0&&rule.getY(i)<=256)
  }
}
assert(triangles<240_000)
assert(layer('Coats').count>40)
assert(layer('Faces').count<layer('Coats').count)
for(const name of ['Hair','Garment details'])assert.equal(layer('Faces').count,layer(name).count)
assert.equal(layer('Trousers').count,layer('Shins').count)
assert.equal(layer('Shoes').count,layer('Shins').count)
// Two bus shelters at the launch intersection used to clip the outside
// lane. Check both panels and a protruding retail pier against actual coats.
const coat=layer('Coats'),mat=new T.Matrix4(),point=new T.Vector3()
for(const [x,z,half] of [[11.5,346,.94],[-11.6,358,.94],[14,328,.46]]){
  let clearance=Infinity
  for(let i=0;i<coat.count;i++){
    coat.getMatrixAt(i,mat)
    point.setFromMatrixPosition(mat)
    if(Math.abs(point.z-z)<3.6)clearance=Math.min(clearance,Math.abs(point.x-x)-half)
  }
  assert(clearance>.37&&clearance<1)
}
const variants=new Set()
for(let z=-320;z<=320;z+=40){
  pos.z=z
  crowd.update(1/30,pos)
  const hair=layer('Hair'),detail=layer('Garment details')
  for(let i=0;i<hair.count;i++){
    const style=hair.geometry.attributes.shirt.getW(i)
    assert.equal(style,detail.geometry.attributes.shirt.getW(i))
    variants.add(style)
  }
}
assert.deepEqual(variants,new Set([1,2,4,8,16,32,64,128]))
const world=makeIncidents({scene,camera:new T.PerspectiveCamera(),trace:()=>null,
 land:{ground:()=>0},sound:{},fx:{flash(){},hit(){}},hurt:()=>0})
const roles={}
// A fixed encounter roll after wave one gives the Warden hunt on land.
const random=Math.random
try{
  Math.random=()=>.468
  for(const role of ['raider','enforcer','wing','warden']){
    pos.set(0,.024,0)
    world.start(pos,0)
    const air=role==='wing'
    if(air||role==='warden'){
      world.area(pos,40,1000,null,'shock')
      world.update(1/60,pos,0,false)
      if(air)pos.y=48
      for(let i=0;i<(air?302:363);i++)world.update(1/60,pos,0,air)
    }
    const target=world.stats().enemies.find(e=>e.type===role)
    const p=new T.Vector3(...target.pos).add(new T.Vector3(0,1.13,1.35))
    const e=world.ray(p,forward,2).enemy
    assert.equal(e.role,role)
    const {body}=e.rig,g=body.geometry
    assert(body.isSkinnedMesh)
    assert.equal(g.name,'Meridian · '+role)
    roles[role]=checkGeometry(g)
    const indices=g.attributes.skinIndex,weights=g.attributes.skinWeight
    const bones=new Set()
    for(let i=0;i<indices.count;i++){
      assert.equal(weights.getX(i),1)
      bones.add(indices.getX(i))
    }
    assert.equal(body.skeleton.bones.length,15)
    assert.deepEqual(bones,new Set(body.skeleton.bones.map(b=>b.slot)))
    const pose=body.skeleton.bones.map(b=>b.quaternion.clone())
    for(let i=0;i<10;i++)world.update(1/60,pos,0,air)
    assert(body.skeleton.bones.some((b,i)=>b.quaternion.angleTo(pose[i])>.001))
  }
}finally{Math.random=random}
assert.equal(new Set(Object.values(roles)).size,4)
assert(Object.values(roles).reduce((a,b)=>a+b)<55_000)
console.log({bytes,modules:modules.size,variants:variants.size,triangles,roles})
