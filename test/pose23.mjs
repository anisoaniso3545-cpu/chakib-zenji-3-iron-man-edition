// Run the production suit pose, including its accessory offsets, then inspect
// actual rendered emitters. Normals are transformed from the gloves and
// soles independently of the exhaust groups to catch a shifted parent axis.
import {strict as assert} from 'node:assert'
import {Scene, Vector3 as V} from 'three'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'

const h=createHero(new Scene()),a=new V(),b=new V(),drift=new V()
const summary={runs:0,samples:0,maxPalmDegrees:0,maxBootDegrees:0,minFootGap:Infinity,maxPivotRate:0,footSlip:0}
const pose=(l,hand)=>{
  const o=hand?l.palm:l.sole
  const jet=o.children[0]
  assert(jet?.visible&&jet.children.length,'missing active exhaust group')
  const normal=a.set(0,hand?0:-1,hand?-1:0).transformDirection(o.matrixWorld)
  const plume=b.set(0,-1,0).transformDirection(jet.matrixWorld)
  const angle=normal.angleTo(plume)*180/Math.PI
  assert(Number.isFinite(angle))
  summary.samples++
  if(hand)summary.maxPalmDegrees=Math.max(summary.maxPalmDegrees,angle)
  else summary.maxBootDegrees=Math.max(summary.maxBootDegrees,angle)
}
for(const [id,kit] of suits.entries()){
  for(const hz of [20,60]){
    const dt=1/hz
    h.update(dt,{suit:id,showcase:true})
    h.root.rotation.y=id*.315
    const before=h.pivot.quaternion.clone()
    const sample=(n,state)=>{
      h.update(dt,{time:n*dt,suit:id,fly:1,grounded:false,pathYaw:0,pathPitch:0,...state})
      if(n>0)summary.maxPivotRate=Math.max(summary.maxPivotRate,before.angleTo(h.pivot.quaternion)*hz)
      before.copy(h.pivot.quaternion)
      for(const l of h.limbs){pose(l,true);pose(l,false)}
      const distance=h.feet[0].getWorldPosition(a).distanceTo(h.feet[1].getWorldPosition(b))
      summary.minFootGap=Math.min(summary.minFootGap,distance)
      assert(distance>.159,kit.title+' boots overlap '+distance)
      return h.head.getWorldPosition(a).sub(h.hip.getWorldPosition(b)).normalize().y
    }
    let y
    for(let i=0;i<3*hz;i++){
      const t=i*dt
      const speed=t<.42?0:t<1.38?kit.cruise*(1-Math.exp(-7*(t-.42))):kit.boost-(kit.boost-kit.cruise)*Math.exp(-kit.throttle*(t-1.38))
      const bank=t<1.8?0:.5*Math.sin(6*(t-1.8))
      y=sample(i,{speed,boost:+(t>=1.38),bank,strafe:bank*.6})
      if(t>.26&&t<.42)assert(y>.96,kit.title+' must hover upright')
      if(t>1.3)assert(Math.abs(y)<.34,kit.title+' must reach horizontal flight '+y)
    }
    summary.runs++
  }
}
assert(summary.maxPalmDegrees<5)
assert(summary.maxBootDegrees<4)
assert(summary.maxPivotRate<11)
const comet=suits.findIndex(s=>s.title==='Comet')
assert(comet>=0)
for(const speed of [suits[comet].run,suits[comet].sprint]){
  const dt=1/120
  h.root.rotation.y=0
  h.update(dt,{suit:comet,showcase:true})
  let steps=0
  for(let n=0;n<274;n++){
    h.root.position.z-=speed*dt
    h.update(dt,{time:n*dt,suit:comet,run:1,sprint:+(speed>8),grounded:true,speed})
    if(n<100)continue
    for(const l of h.limbs){
      if(!l.lock.on)continue
      const {x,z,axis,footRoll}=l.lock
      const tip=footRoll>0?.079:-.166
      a.set(0,-.141,tip).applyMatrix4(l.boot.matrixWorld)
      drift.set(x+tip*Math.sin(axis),0,z+tip*Math.cos(axis))
      summary.footSlip=Math.max(summary.footSlip,a.distanceTo(drift))
      steps++
    }
  }
  assert(steps>24&&summary.footSlip<.003,'Comet stance contact must remain fixed')
}
console.log('FLIGHT POSES OK',summary)

