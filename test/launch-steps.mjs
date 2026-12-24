// Verify the last runway stride without replacing the ordinary street gait.
import {strict as assert} from 'node:assert'
import {Scene,Vector3,MathUtils} from 'three'
import {createHero} from '../src/hero.js'
const h=createHero(new Scene()), point=new Vector3()
let bounds=0,worstSlip=0,steps=0,minToe=1,maxToe=0,peakYaw=0
for(const hz of [20,30,60,120])for(const abort of [false,true]){
  const dt=1/hz
  const pose=(t,state)=>h.update(dt,{...state,time:t,suit:0})
  h.root.position.set(0,0,0)
  pose(0,{showcase:true,statue:true})
  for(let i=0;i<12;i++)pose(i*dt,{grounded:true,ready:1})
  let travel=0,held=0,after=0
  for(let n=0;n<3.51*hz;n++){
    const t=(n+1)*dt,speed=Math.min(12.6,t*75)
    h.root.position.z=-(travel+=speed*dt)
    const assist=!abort||t<2.1
    const airborne=!abort&&t>2.7
    pose(t,{sprint:+assist,fly:+airborne,grounded:!airborne,speed,run:+!airborne,
       ready:1-MathUtils.smoothstep(travel,2,9),windup:+assist*MathUtils.smoothstep(travel,.6,12),
       runwayBound:+assist*MathUtils.smoothstep(travel,12,23)})
    const [left,right]=h.limbs
    for(const l of h.limbs)if(l.lock.on){
      const tip=l.lock.footRoll>0?.079:-.166
      point.set(0,-.141,tip).applyMatrix4(l.boot.matrixWorld)
      worstSlip=Math.max(worstSlip,Math.hypot(point.x-l.lock.x-tip*Math.sin(l.lock.axis),point.z-l.lock.z-tip*Math.cos(l.lock.axis),point.y))
      steps++
      if(t>2.5)after++
    }
    if(t>2&&assist&&!airborne){
      assert(!left.lock.on&&!right.lock.on)
      const toe=point.set(0,-.141,-.166).applyMatrix4(left.boot.matrixWorld).y
      minToe=Math.min(minToe,toe)
      maxToe=Math.max(maxToe,toe)
      const gap=left.boot.getWorldPosition(point).z-right.boot.getWorldPosition(new Vector3()).z
      assert(gap>.5&&gap<.95,'split stance')
      peakYaw=Math.max(peakYaw,h.hip.rotation.y)
      assert(h.hip.rotation.y>.24)
      held++
    }
    if(t>2.99)assert(Math.abs(h.hip.rotation.z)<.005)
  }
  assert(held>0)
  if(abort)assert(after>0,'boots must return to the deck after abort')
  bounds++
}
console.log('Runway step',{bounds,worstSlip,steps,minToe,maxToe,peakYaw})
assert(minToe>.025&&maxToe<.13)
assert(worstSlip<.008)
