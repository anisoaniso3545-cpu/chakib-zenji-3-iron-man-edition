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
const p=new V(),v=new V()
function drive(n,dt){
  for(let i=0;i<n;i++)city.update(dt,0,land.ground,p,v)
  return city.trafficStats
}
// Drivers see an existing hole before the front tyres leave the bank.
for(const [x,z,sign,offset] of [[11,302,1,0],[-13,298,-1,0],[10,-1026,1,3.8],[-15,-1030,-1,-3.8]]){
  land.reset();city.reset()
  p.set(0,40,z)
  const lane=()=>city.trafficStats.filter(c=>c.moving&&c.z===z)
  const id=lane().filter(c=>sign*(x-c.x)>10).sort((a,b)=>sign*(b.x-a.x))[0].id
  assert(land.damage(new V(x,0,z+offset),offset?3.4:6))
  drive(700,.05)
  const queue=lane().filter(c=>Math.abs(c.speed)<.001)
  assert(queue.some(c=>c.id===id),'missed '+[x,z,id,queue.length])
  assert(queue.length>=2)
  for(const c of queue){
    assert(!c.toss&&!c.wreck&&Math.abs(c.y-c.height*.5)<.02)
    assert(land.ground(c.x+sign*c.width*.5,c.z)>-.1)
  }
  land.reset()
  const back=drive(90,.05).find(c=>c.id===id)
  assert.equal(back.speed,sign*10)
  console.log('Road',z,queue.length,'stopped, restart OK')
}
city.reset();land.reset()
const focus=new V(13,0,328)
function run(walks,player,car){
  const crowd=createCrowd(new Scene(),{walks,ground:city.ground})
  crowd.update(0,player)
  const subject=crowd.nearby(focus,1)[0]
  assert(subject)
  const sign=-subject.dir
  player.z=focus.z+sign*3.5
  if(car&&car===city.cargo){
    const dest=new V(13,car.h/2+.033,focus.z+sign*5)
    city.positionCargo(dest,0,0)
    drive(1,.02)
    city.releaseCargo(new V())
    drive(60,1/30)
    assert(Math.abs(car.x-dest.x)<.01&&Math.abs(car.z-dest.z)<.01)
  }else if(car){car.z=focus.z+sign*5;walks.refresh()}
  let nearest=99,furthest=0,last=subject,maxStep=0
  for(let i=0;i<320;i++){
    crowd.update(1/30,player)
    const a=crowd.nearby(focus,30).find(o=>o.start===subject.start&&o.block[0]===52&&o.block[1]===352)
    assert(a)
    maxStep=Math.max(maxStep,Math.hypot(a.x-last.x,a.z-last.z));last=a
    const gap=car?Math.max(Math.abs(a.x-car.x)-car.w/2,Math.abs(a.z-car.z)-car.d/2):Math.hypot(a.x-player.x,a.z-player.z)
    nearest=Math.min(nearest,gap)
    furthest=Math.max(furthest,(a.z-focus.z)*sign)
  }
  console.log(car?'vehicle':'player',{nearest,furthest,maxStep})
  assert(nearest>=(car?.30:.738))
  assert(furthest>6)
  assert(maxStep<.36,'teleport')
}
run(city.walks,new V(13,.02,0))
const parked={x:13,y:.78,z:340,w:1.94,h:1.56,d:4.6}
run(walkMap([], [parked]),new V(13,9,0),parked)
// The actual tree at (11.3,336) leaves a narrow pocket beside this car.
assert(city.grab(new V(-6.49,.72,359),new V(0,0,-1),()=>true))
run(city.walks,new V(13,9,0),city.cargo)
city.reset()
scene.userData.walks=city.walks
const pier=makePier(scene)
const view=new V(-154,1,-1070)
pier.update(.01,view,0)
const visitors=pier.guests.actors.filter(a=>a.ride==='swings'&&a.state==='line')
const hit=visitors[0].position.clone(),initial=visitors.map(a=>a.position.clone())
view.copy(hit)
pier.alarm(hit,25)
for(let i=0;i<30;i++)pier.update(1/30,view,0)
const left=visitors.filter((a,i)=>a.state==='flee'&&a.position.distanceTo(initial[i])>2)
console.log('Queue escape',left.length,visitors.length)
assert(left.length>=4)
for(const a of left)assert(a.position.distanceTo(view)>.73)
pier.reset();pier.update(.02,view,0)
assert.equal(pier.guests.stats().flee,0)
console.log('BEHAVIOR OK')
