import assert from 'node:assert/strict'
import * as T from 'three'
import { carrier33 } from '../src/carrier33.js'
import { deck33 } from '../src/deck33.js'

const V=T.Vector3, scene=new T.Scene(), root=new T.Group()
scene.add(root)
root.position.set(-364,250,-242)
root.rotation.set(.145,.25,-.11)
let queries=0,dead=false,blocked=false,missing=()=>false
const carrier={
  root,
  deckAt(x,z){queries++;return Math.abs(x)<70&&Math.abs(z)<54&&!missing(x,z)},
  local:p=>root.worldToLocal(p.clone()),world:p=>root.localToWorld(p.clone()),
  ray:()=>blocked?{distance:1}:null,
  falling:false,wrecked:false
}
const notices=[],hits=[]
const deck=deck33(scene,carrier,{
  dead:()=>dead,notify:msg=>notices.push(msg),
  hurt:(amount,start,dir)=>{
    assert(start.isVector3&&amount>0)
    assert(Math.abs(dir.length()-1)<1e-6)
    hits.push(amount)
  }
})
const dt=1/60, up=new V(0,1,0)
const landing=new V(0,.05,12)
function run(n,local=landing) {
  const pos=carrier.world(local)
  for(let i=0;i<n;i++)deck.update(dt,pos)
}
const group=root.getObjectByName('Meridian · flight deck')
const far=new V(300,-160,80)
run(300,far)
assert(!deck.active&&!group.visible)
assert.equal(queries,0)
assert.equal(group.children.length,0)
run(1,new V(0,16,12))
assert(!deck.active&&group.visible&&!deck.stats().visited)
assert.equal(deck.stats().crew,6)
run(1,new V(0,-6,12))
assert(!deck.active&&!group.visible)
dead=true
run(15)
assert(!deck.stats().visited)
dead=false
run(1)
assert(deck.active)
assert.equal(deck.stats().enemies.length,5)
assert.equal(notices.length,1)
const crew=group.children.filter(c=>c.name.includes('crew'))
assert.equal(crew.length,6)
const initial=crew[0].position.clone()
run(90)
assert(crew[0].position.distanceTo(initial)>5)
const stats=deck.stats()
assert.equal(stats.enemies.filter(e=>e.type==='robot').length,2)
assert.equal(stats.enemies.filter(e=>e.type==='raider').length,3)
for(const enemy of stats.enemies) {
  const aim=new V(...enemy.aim)
  const origin=carrier.world(landing.clone().add(up))
  const dir=aim.clone().sub(origin).normalize()
  const hit=deck.ray(origin,dir,200)
  assert(hit&&hit.deckEnemy&&!('enemy' in hit))
  assert(hit.distance>0&&hit.distance<aim.distanceTo(origin))
  assert(hit.normal.dot(dir)<0)
  assert.equal(deck.ray(origin,dir,hit.distance-.001),null)
  assert(deck.ray(origin,dir,hit.distance-.001,.1))
}
scene.updateMatrixWorld(true)
let draws=0,triangles=0
group.traverseVisible(obj=>{
  if(!obj.isMesh)return
  draws++
  triangles+=obj.geometry.index.count/3*(obj.isInstancedMesh?obj.count:1)
  if(obj.isInstancedMesh){
    assert(obj.instanceMatrix.array.every(Number.isFinite))
    assert(obj.count<=obj.instanceMatrix.count)
  }
  if(obj.isSkinnedMesh){
    assert.equal(obj.skeleton.bones.length,15)
    for(const bone of obj.skeleton.bones)assert(bone.matrixWorld.elements.every(Number.isFinite))
    for(const prop of Object.values(obj.geometry.attributes))assert(prop.array.every(Number.isFinite))
  }
})
assert(draws<=15&&triangles<90000)
blocked=true
run(300)
assert.equal(hits.length,0)
blocked=false
run(280)
assert(hits.length>0)
const count=hits.length
run(140,new V(0,67,0))
assert(!deck.active)
dead=true
run(140)
dead=false
run(1,far)
const q=queries
run(500,far)
assert.equal(queries,q)
assert.equal(hits.length,count)
assert(!group.visible&&!deck.active)
assert.equal(deck.damage(carrier.world(landing),60,up),0)
assert.equal(deck.stats().enemies.length,5)
run(1)
assert.equal(notices.length,1)
root.rotation.set(-.19,.13,.06)
run(2)
let shots=0
while(deck.active&&shots++<30) {
  const aim=new V(...deck.stats().enemies[0].aim)
  const origin=carrier.world(landing.clone().add(up))
  const dir=aim.clone().sub(origin).normalize()
  const hit=deck.ray(origin,dir,200)
  assert(hit)
  assert(deck.damage(hit.point,3.8,dir)>0)
  run(1)
}
assert(shots<30&&shots>2)
assert(deck.stats().cleared&&!deck.active)
assert.equal(deck.stats().crew,6)
assert.equal(deck.stats().enemies.length,0)
run(100)
run(30,far)
run(300)
assert(!deck.active)
assert.equal(notices.length,2)
const objects=group.children.length
deck.reset()
assert(!deck.stats().visited&&!deck.stats().cleared)
run(100)
assert.equal(group.children.length,objects)
assert(deck.active)
const victim=carrier.local(new V(...deck.stats().enemies[0].aim))
missing=(x,z)=>Math.abs(x-victim.x)<1&&Math.abs(z-victim.z)<1
run(2)
assert(deck.stats().enemies.length<5)
carrier.falling=true
run(1)
assert(!deck.active&&!group.visible&&!deck.stats().cleared&&deck.stats().lost)
assert.equal(deck.stats().enemies.length,0)
carrier.falling=false
missing=(x,z)=>Math.abs(x)<14&&Math.abs(z)<18
deck.reset()
run(60)
assert(!deck.stats().visited)
run(100,new V(20,.04,24))
assert(deck.active)
for(const e of deck.stats().enemies) {
  const {x,z}=carrier.local(new V(...e.aim))
  assert(carrier.deckAt(x,z))
}
assert.equal(deck.stats().enemies.length,5)


// The production carrier changes its transform during thrust loss. Verify
// support, hit tests, opponent sight lines and resets on the actual model.
const sky=new T.Scene(), actual=carrier33(sky)
let dealt=0
const raid=deck33(sky,actual,{hurt:amount=>{dealt+=amount}})
let passenger=actual.world(landing)
function flight(n) {
  while(n--) {
    actual.update(dt,passenger,true)
    raid.update(dt,passenger)
  }
}
function fan(id){
  const pt=new V(...actual.stats().fans[id].point)
  for(let n=0;n<8&&actual.stats().fans[id].active;n++)actual.damage(pt,10,up)
}
passenger=actual.world(new V(210,5,0))
flight(15)
assert(!raid.active&&!raid.stats().visible)
passenger=actual.world(new V(0,98,0))
flight(1)
let lod=0
actual.root.getObjectByName('Meridian · flight deck').traverseVisible(obj=>{
  if(obj.isSkinnedMesh)lod+=obj.geometry.index.count/3
})
assert(lod<2000&&lod>0)
passenger=actual.world(landing)
for(let i=0;i<300;i++) {
  flight(1)
  if(raid.stats().enemies.some(e=>e.charging))break
}
assert(raid.stats().enemies.some(e=>e.charging))
passenger=actual.world(new V(13,.03,8))
flight(36)
assert.equal(dealt,0)
flight(300)
assert(dealt>0)
fan(0)
flight(180)
assert.equal(actual.stats().activeFans,3)
assert(Math.abs(actual.stats().roll)>.01)
assert(raid.active)
const goal=new V(...raid.stats().enemies[0].aim)
const eye=passenger.clone().add(up), direction=goal.clone().sub(eye).normalize()
const deckHit=raid.ray(eye,direction,100)
assert(deckHit?.deckEnemy)
assert.equal(actual.ray(eye,direction,deckHit.distance),null)
assert(raid.damage(deckHit.point,4,direction)>0)
fan(1)
flight(1)
assert(actual.falling&&!raid.active&&raid.stats().lost)
raid.reset()
actual.reset()
passenger=actual.world(landing)
flight(90)
assert(raid.active&&raid.stats().crew===6&&raid.stats().enemies.length===5)
console.log('PASS deck33',{draws,triangles,lod,shots,attacks:count,dealt})

