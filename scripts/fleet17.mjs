import {strict as assert} from 'node:assert'
import {Scene,PerspectiveCamera,Vector3 as V,Matrix4} from 'three'
import {createCity} from '../src/city.js'
import {fillTraffic} from '../src/fleet.js'

// Exercise actual Three.js transforms, collisions and routes without a GPU.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene)
const before=city.fleetStats,{vehicles,helicopters}=before
assert.equal(before.added,72)
assert(vehicles.length>before.added)
assert.equal(helicopters.length,2)
assert.deepEqual(new Set(vehicles.map(c=>c.kind)),new Set(['atlas','sable']))
const loop=[{x:-810,z:302,moving:true,speed:10},{x:782,z:302,moving:true,speed:10}]
assert.equal(fillTraffic(loop,(x,z,axis,s,moving)=>loop.push({x,z,moving,speed:s*10})),3)
for(const a of loop)for(const b of loop)if(a!==b){
  const gap=Math.abs(a.x-b.x)
  assert(Math.min(gap,1664-gap)>=16&&a.speed===b.speed)
}
const core=new V(0,0,0),down=new V(0,-1,0)
const step=(n,dt=1/60)=>{for(let i=0;i<n;i++)city.update(dt)}
const parked=vehicles.filter(c=>!c.speed)
assert.equal(parked.length,4)
for(const c of parked){
  const cast=()=>city.ray(new V(c.x,3,c.z),down,4)
  const hit=cast()
  assert.equal(hit.id,c.id)
  assert(Math.abs(hit.point.y-c.y*2)<.01)
  assert.equal(city.damage(hit.point,1,down),1)
  step(2)
  assert.equal(city.wreckStats.total,1)
  assert.equal(city.wreckStats.wheels,1)
  assert(city.fleetStats.vehicles.find(v=>v.id===c.id).wreck)
  // The GT has two long doors. The wagon has four and a separate high roof.
  for(let i=0;i<2;i++){
    assert.equal(city.damage(new V(c.x,.6,c.z),1,down),1)
    step(2)
  }
  assert.equal(city.wreckStats.doors,c.kind==='sable'?2:4)
  assert.equal(city.wreckStats.wheels,4)
  city.reset()
  assert.deepEqual(cast(),hit)
}
const carrier=parked[0]
const from=new V(carrier.x,.8,carrier.z+5),ahead=new V(0,0,-1)
assert(city.grab(from,ahead,()=>true))
assert.equal(city.cargo.id,carrier.id)
city.positionCargo(new V(-4,7,345),.34,.4)
step(1)
assert(city.fleetStats.vehicles.some(c=>c.id===carrier.id&&c.y===7))
city.releaseCargo(new V(8,3,7))
step(250)
assert(city.wreckStats.total>0)
city.reset()
const camera=scene.userData.crowdCamera=new PerspectiveCamera(65,1.64,.1,1800)
const testCar=vehicles.find(c=>Math.abs(c.x)<100&&c.z===302)
assert(testCar)
camera.position.set(testCar.x,3.8,310)
camera.lookAt(testCar.x,1,302)
step(1)
const wheels=scene.getObjectByName(testCar.kind+' · local · wheels')
assert(wheels&&wheels.count>=2)
const wheelPos=new Matrix4(),next=new Matrix4()
wheels.getMatrixAt(0,wheelPos)
step(1)
wheels.getMatrixAt(0,next)
assert.notEqual(wheelPos.elements[5],next.elements[5],'Wheel did not spin')
camera.position.y=200
camera.lookAt(testCar.x,.8,302)
step(1)
assert.equal(wheels.count,0)
assert(scene.getObjectByName(testCar.kind+' · traffic · wheels').count>=2)
city.reset()
const bodies=['Harbor Rescue','Skyline News'].map(name=>scene.getObjectByName(name))
const [h,s]=bodies
let minClearance=Infinity,minVertical=Infinity
let last=helicopters.map(a=>new V(...a.position))
for(let i=0;i<520;i++){
  // Sampling more than a full circuit of both aircraft at quarter seconds.
  step(1,.25)
  for(const [j,obj] of bodies.entries()){
    const p=obj.position
    assert(p.distanceTo(last[j])<8,'Aircraft teleported')
    const movement=core.copy(p).sub(last[j]).normalize()
    assert(obj.getWorldDirection(new V()).dot(movement)>.87,'Aircraft flew backwards')
    last[j].copy(p)
    for(const l of city.lots){
      const dx=Math.max(0,Math.abs(l.x-p.x)-l.w*.5),dz=Math.max(0,Math.abs(l.z-p.z)-l.d*.5)
      minClearance=Math.min(minClearance,Math.hypot(dx,dz))
    }
    if(Math.abs(p.x-Math.round(p.x/416)*416)<14&&Math.abs(p.z)<79)
      minVertical=Math.min(minVertical,p.y-69)
    const theta=obj.getObjectByName('Main rotor').rotation.y
    assert(theta>i*5,'Main rotor stopped')
    assert(obj.getObjectByName('Tail rotor').rotation.x< -i*16,'Tail rotor stopped')
  }
  assert(h.position.distanceTo(s.position)>15,'Routes overlap')
}
assert(minClearance>8&&minVertical>8)
city.reset()
assert.deepEqual(city.fleetStats,before)
const events=[]
scene.userData.onRiverImpact=p=>events.push(['water',p.y])
scene.userData.onFloorImpact=p=>events.push(['street',p.y])
for(const a of helicopters){
  const center=new V(...a.position),start=center.clone().add(new V(0,10,0))
  const hit=city.ray(start,down,12)
  for(const clearance of [.38,.4]){
    const body=city.ray(start,down,12,clearance)
    assert(body&&body.id===hit.id&&body.distance<hit.distance&&body.normal.y>0)
  }
  assert.equal(hit?.id,a.id)
  assert.equal(city.damage(hit.point,.5,down),1)
  assert.equal(city.fleetStats.helicopters.find(h=>h.id===a.id).health,3)
  assert.equal(city.damage(hit.point,5,down),1)
  assert.equal(city.ray(start,down,12),null)
}
step(420)
assert(city.fleetStats.helicopters.every(a=>a.landed))
assert.deepEqual(events,[['water',-5],['street',0]])
step(720)
assert(city.fleetStats.helicopters.every(a=>!a.visible))
city.reset()
assert.deepEqual(city.fleetStats,before)
console.log('FLEET OK',{added:before.added,total:before.total,moving:before.moving,newModels:vehicles.length,
    minClearance,minVertical,events})
