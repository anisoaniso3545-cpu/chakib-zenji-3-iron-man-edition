// Standalone Node regression. The browser test remains responsible for GPU compilation.
import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V, ShaderLib} from 'three'
import {pressureField} from '../src/attack34.js'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'

const scene=new Scene()
const field=pressureField(scene)
const mesh=scene.getObjectByName('Attack pressure')
const p=new V(),v=new V(2,.5,-230)
const shape=mesh.geometry
const counts=[]
for(const detail of [0,.49,.77,1]){
  field.strip(p,p,0xffffee,1,1,0,0,0,1)
  field.commit(detail)
  assert(!mesh.visible)
  for(let mode=0;mode<3;mode++)field.strip(p,v,0xff55ff,.24,.71,.29,1,mode,.87)
  field.commit(detail)
  assert(mesh.visible)
  assert.equal(shape.instanceCount,3)
  counts.push(shape.drawRange.count/3)
  for(let i=0;i<shape.instanceCount;i++){
    const a=shape.attributes.axisL
    const end=new V().fromBufferAttribute(a,i).multiplyScalar(a.getW(i))
    assert(end.distanceTo(v)<.0001)
    assert.equal(shape.attributes.timing.getZ(i),i)
  }
  for(const a of Object.values(shape.attributes))assert(a.array.every(Number.isFinite))
  for(let i=0;i<22;i++)field.strip(p,v,0xffffee,1,1,0,0,1,1)
  field.commit(detail)
  assert.equal(shape.instanceCount,16)
  field.clear()
  assert(!mesh.visible)
  assert.equal(shape.instanceCount,0)
}
assert(counts[0]<counts[1]&&counts[1]<counts[2]&&counts[2]===counts[3])
assert.equal(scene.children.length,1)
const hero=createHero(new Scene())
const shader={...ShaderLib.physical,uniforms:{}}
hero.material.onBeforeCompile(shader)
const flux=shader.uniforms.suitCurrent.value
const near=new V(),far=new V()
let minSwing=Infinity,minAim=1
for(let suit=0;suit<suits.length;suit++){
  const tick=(state={})=>hero.update(1/60,{suit,...state})
  tick({showcase:true})
  const pulse={action:'pulse',phase:.19,winding:true,hand:1,shotDelay:.009,time:0,sightPitch:0}
  tick(pulse)
  assert(hero.palms[1].userData.induction>.8)
  assert.equal(hero.palms[0].userData.induction,0)
  assert(flux.x>0)
  tick({...pulse,winding:false,phase:.37})
  assert(flux.y>.5)
  assert.equal(hero.palms[1].userData.induction,0)
  let swing=0
  for(let i=0;i<110;i++){
    tick({action:'beam',phase:Math.min(1,i/20),shotDelay:.022,sightPitch:.22,
      pitch:.22,time:i/60,aim:1,fire:1,fly:1,speed:45,pathPitch:0,pathYaw:0})
    if(i===46)hero.palms[1].getWorldPosition(near)
    if(i>=46){
      swing=Math.max(swing,hero.palms[1].getWorldPosition(far).distanceTo(near))
      if(suit!==26){
        const aim=new V(0,0,-1).transformDirection(hero.palms[1].matrixWorld)
        minAim=Math.min(minAim,aim.y*Math.sin(.22)-aim.z*Math.cos(.22))
      }
    }
  }
  minSwing=Math.min(minSwing,swing)
  tick({showcase:true})
  assert.equal(flux.x,0)
  assert.equal(flux.y,0)
}
assert(minSwing>.022,'held animation freezes at end of clip')
assert(minAim>.995,'palm reticle drift')
console.log('PASS attack34',{suits:suits.length,counts,minSwing,minAim})
