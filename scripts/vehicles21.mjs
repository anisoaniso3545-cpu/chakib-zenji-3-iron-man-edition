import {strict as assert} from 'node:assert'
import {Scene,PerspectiveCamera,Group,Vector3 as V,Matrix4,MeshStandardMaterial} from 'three'
import {model19} from '../src/assets19.js'
import {aircraft21,geometry21} from '../src/vehicles21.js'
import {createFleet} from '../src/fleet.js'

// Exercise the same packed vertex buffers used by the offline browser build.
const models=model19('vehicles21')
assert.equal(models.length,68)
assert.equal(new Set(models.map(m=>m.name)).size,models.length)
const costs={}
for(const kind of ['sedan','sable','atlas','rescue','skyline']){
  const air=kind==='rescue'||kind==='skyline'
  const labels=air?['body','glass','lamps','rotor','fan']:['paint','trim','glass','lamps','wheels']
  if(kind==='sedan')labels.push('taxi')
  const tiers=costs[kind]=[]
  for(let level=0;level<(air?2:3);level++){
    const parts=geometry21(kind,level)
    assert.equal(parts,geometry21(kind,level))
    assert.deepEqual(Object.keys(parts).sort(),[...labels].sort())
    let triangles=0
    for(const [key,g] of Object.entries(parts)){
      const {position,normal,color}=g.attributes
      assert.equal(position.count,normal.count)
      assert.equal(position.count,color.count)
      assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
      assert.ok(color.normalized&&color.itemSize===4)
      assert.equal(g.index.count%3,0)
      assert.ok(g.index.array.every(i=>i<position.count))
      triangles+=g.index.count/3*(key==='wheels'?2:1)
      g.computeBoundingBox()
    }
    if(!air){
      const size=parts.paint.boundingBox.getSize(new V())
      assert.ok(size.z>=4.5&&size.z<5&&size.x>=1.9&&size.x<2.35)
      const wheels=parts.wheels.boundingBox
      assert.ok(Math.abs(wheels.min.y)<.005)
      const center=wheels.getCenter(new V())
      assert.ok(Math.abs(center.z+1.44)<.001)
      assert.ok(Math.abs(center.y-(kind==='atlas'?.368:.345))<.001)
    }
    assert.ok(triangles>0&&triangles<(air?[16500,4500]:[21000,7250,1200])[level])
    if(level)assert.ok(triangles<tiers[level-1]*.45)
    tiers.push(triangles)
  }
}

const scene=new Scene(),group=new Group()
scene.add(group)
const cars=['sedan','sedan','atlas','sable'].map((coach,i)=>({
  coach,model:i>1?coach:undefined,taxi:!i,id:i,x:(i-1.5)*2.5,y:.8,z:0,w:1.94,d:4.6,h:1.6,
  speed:0,moving:false,turn:0,heading:0,paint:0xffbc28
}))
const camera=scene.userData.crowdCamera=new PerspectiveCamera(65,1.66,.1,1800)
const fleet=createFleet(scene,group,cars,[],0,new MeshStandardMaterial(),new MeshStandardMaterial())
const batch=(kind,label,key)=>group.getObjectByName([kind,label,key].join(' · '))
const view=dist=>{
  camera.position.set(0,2,dist)
  camera.lookAt(0,1,0)
  fleet.update(.016,.016,()=>0)
}
const m=new Matrix4()
for(const [level,dist,label] of [[0,10,'local'],[1,67,'street'],[2,164,'traffic']]){
  view(dist)
  for(const kind of ['sedan','sable','atlas']){
    const count=kind==='sedan'?2:1
    const paint=batch(kind,label,'paint'),axles=batch(kind,label,'wheels')
    assert.equal(paint.geometry,geometry21(kind,level).paint)
    for(const key of ['glass','trim','lamps']){
      const finish=batch(kind,label,key)
      assert.equal(finish.count,count)
      assert.equal(finish.instanceMatrix,paint.instanceMatrix)
    }
    assert.equal(paint.count,count)
    assert.equal(axles.count,count*2)
    assert.equal(batch(kind,label,'glass').material.transparent,level===0)
    for(let i=0;i<2;i++){
      axles.getMatrixAt(i,m)
      const p=axles.geometry.boundingBox.getCenter(new V()).applyMatrix4(m)
      assert.ok(Math.abs(p.z-(i?1.44:-1.44))<.001)
    }
  }
  assert.equal(batch('sedan',label,'taxi').count,1)
  assert.equal(group.children.filter(o=>o.isInstancedMesh&&o.visible).length,16)
}
view(15)
cars[1].turn=1.5
cars[0].wreck={}
view(15)
assert.equal(batch('sedan','local','taxi').count,0)
assert.equal(batch('sedan','local','paint').count,1)
batch('sedan','local','wheels').getMatrixAt(0,m)
assert.ok(Math.abs(m.elements[5]-Math.cos(1.5))<.0001)
cars[1].heading=Math.PI*.5
cars[1].toss={yaw:.22,tilt:.47}
view(15)
const posed=new Matrix4()
batch('sedan','local','paint').getMatrixAt(0,posed)
for(let i=0;i<2;i++){
  const wheels=batch('sedan','local','wheels')
  wheels.getMatrixAt(i,m)
  const p=wheels.geometry.boundingBox.getCenter(new V()).applyMatrix4(m)
  assert.ok(p.distanceTo(new V(0,.345,i?1.44:-1.44).applyMatrix4(posed))<.001)
}
view(-20)
camera.lookAt(0,2,-40)
fleet.update(.016,.016,()=>0)
assert.equal(group.children.filter(o=>o.isInstancedMesh&&o.visible).length,0)

for(const kind of ['rescue','skyline']){
  const h=aircraft21(kind)
  h.rotor.rotation.y=.742
  h.fan.rotation.x=-1.24
  for(const [z,level] of [[3,0],[150,1],[130,1],[110,0],[130,0]]){
    camera.position.set(0,0,z)
    h.detail(camera)
    assert.equal(h.rotor.geometry,geometry21(kind,level).rotor)
    assert.equal(h.fan.geometry,geometry21(kind,level).fan)
    assert.equal(h.root.getObjectByName('Panoramic cockpit').material.transparent,level===0)
    assert.equal(h.rotor.rotation.y,.742)
    assert.equal(h.fan.rotation.x,-1.24)
  }
}
console.log('Blender traffic, damage handoff, rotor pivots and LODs passed',costs)

