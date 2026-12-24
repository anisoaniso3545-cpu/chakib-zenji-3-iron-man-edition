import {strict as assert} from 'node:assert'
import * as T from 'three'
import {fleet33,fleetBay33,fleetSpine33} from '../src/fleet33.js'
import {readUnit} from '../src/fleet33-loader.js'
import {poseUnit,channelCount} from '../src/fleet33-models.js'

const V=T.Vector3,scene=new T.Scene(),eye=new V(),fleet=fleet33(scene)
const kinds=['spear','blade','archer','bike','fighter','capital']
const actors=[]
for(let k=0;k<6;k++){
  const kind=kinds[k],max=[8,8,8,6,5,2][k]
  for(let i=0;i<max;i++){
    actors.push({kind,pos:new V(i+1,0,k+2),speed:4,attack:0,pitch:.1,yaw:.14,roll:.13,damage:0,death:0,seed:i*1.17})
  }
  for(const fine of [true,false,'hero']){
    const {norm,idx,part,tint,pos}=readUnit(kind,fine)
    assert.equal(pos.length,norm.length)
    assert.equal(pos.length,tint.length)
    assert.equal(pos.length,part.length)
    assert.equal(idx.length%3,0)
    assert(idx.every(v=>v*3<pos.length))
    for(let i=0;i<part.length;i+=3){
      assert(part[i]>=0&&part[i]<channelCount)
      if(k<3&&part[i]===2)assert(pos[i+1]>1.9,'only head, helmet, collar move on neck')
      assert(part[i+1]>=0&&part[i+1]<=6)
      assert(part[i+2]>=0&&part[i+2]<=1)
      assert(Math.abs(Math.hypot(norm[i],norm[i+1],norm[i+2])-127)<1,kind+' normals')
    }
    const box=new T.Box3().setFromArray(pos)
    const dim=box.getSize(new V())
    const size=[2.6,2.6,2.6,4.6,13,76][k]
    const axis=k<3?dim.y:dim.z
    assert(axis>size*.88&&axis<size*1.18,kind+' size '+axis)
  }
}
function frame(q='ultra'){
 fleet.update(1/60,actors,eye,q)
 return fleet.stats()
}
const close=frame()
assert.equal(close.visible,37)
assert.equal(close.draws,7)
assert(close.triangles<205000)
const data=[]
for(const m of fleet.root.children){
  if(!m.geometry.attributes.riftPart)continue
  const fixture={...T.ShaderLib.standard,uniforms:{}}
  m.material.onBeforeCompile(fixture)
  assert(fixture.vertexShader.includes('ivec2(idx,gl_InstanceID)'))
  assert(fixture.fragmentShader.includes('diffuseColor.rgb*riftLight.x'))
  const tex=fixture.uniforms.riftBones.value
  assert(tex.isDataTexture)
  assert.equal(tex.image.width,3*channelCount)
  data.push(tex.image.data)
}
assert.equal(data.length,6)
const giant=actors.at(-1),start=fleetSpine33(giant,11)
const matrices=Array.from({length:channelCount},()=>new T.Matrix4)
const resetPose=()=>{for(const m of matrices)m.identity()}
for(const kind of ['spear','blade','archer']){
  for(let i=0;i<96;i++){
    resetPose()
    poseUnit(matrices,{kind,speed:4,attack:0},i/96,0,Math.PI*2*i/96)
    const soles=[8,15].map((j,k)=>new V(k?-.29:.29,0,.049).applyMatrix4(matrices[j]).y)
    assert(Math.abs(Math.min(...soles))<.003,'plant '+kind+' '+i)
    assert(Math.max(...soles)<.23,'heel '+kind+' '+i)
  }
}
let initial
for(let i=0;i<=100;i++){
  const unit=actors[0]
  unit.attack=i/100
  resetPose();poseUnit(matrices,unit,.5,0,.2)
  const tip=new V(.53,2.962,-.978).applyMatrix4(matrices[5])
  if(!i)initial=tip
  if(i===50)assert(tip.z<initial.z-.7,'thrust extends')
}
const startClock=performance.now()
for(let i=0;i<320;i++){
  for(const u of actors){
    u.damage=i/320
    u.attack=(i%60)/60
    u.flash=i%60===42?1:0
  }
  frame()
  if(i===302){
    const bank=data.at(-1)
    for(const j of [13,14])assert(Math.abs(bank[12*j])+Math.abs(bank[12*j+1])+Math.abs(bank[12*j+2])<.001,'helmet departed '+j)
  }
}
const elapsed=(performance.now()-startClock)/320
assert(data.every(b=>b.every(Number.isFinite)))
assert(start.distanceTo(fleetSpine33(giant,11))>2,'tail movement')
for(let bay=0;bay<3;bay++){
 const left=fleetBay33(giant,-1,bay),right=fleetBay33(giant,1,bay)
 assert(left.distanceTo(right)>14)
 assert(left.clone().lerp(right,.5).distanceTo(fleetSpine33(giant,3+2*bay))<2)
}
eye.set(0,0,350)
const far=frame('low')
assert.equal(far.visible,37)
assert(far.triangles<70000)
assert.equal(far.draws,6)
const display=kinds.map(k=>actors.find(u=>u.kind===k))
fleet.update(1/60,display,new V(),'ultra')
const inspection=fleet.stats()
assert.equal(inspection.visible,6)
assert.equal(inspection.draws,7)
assert(inspection.triangles>190000&&inspection.triangles<225000)
for(const m of fleet.root.children.filter(m=>m.visible&&m.geometry.attributes.riftPart)){
  assert(m.name.endsWith('inspection'))
  assert(m.material.isMeshPhysicalMaterial)
  const fixture={...T.ShaderLib.physical,uniforms:{}}
  m.material.onBeforeCompile(fixture)
  assert(fixture.uniforms.castGrain.value.isDataTexture)
  assert(fixture.vertexShader.includes('vBindMetal=position;'))
  assert(fixture.fragmentShader.includes('invBasis'))
  if(m.name.startsWith('capital'))assert(m.geometry.index.array instanceof Uint32Array)
}
fleet.update(1/60,display,new V(),'low')
assert(fleet.stats().triangles<51000)
eye.z=2700
assert.equal(frame().visible,0)
eye.z=0
for(const u of actors)u.death=1
assert.deepEqual(frame(),{draws:0,triangles:0,visible:0})
fleet.reset();assert(fleet.root.children.every(m=>!m.visible))
fleet.dispose();assert.equal(scene.children.length,0)
console.log({actors:actors.length,close,far,cpuMsPerUpdate:+elapsed.toFixed(3)})
