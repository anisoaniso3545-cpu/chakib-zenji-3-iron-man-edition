import {Scene,Vector3} from 'three'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'
import assert from 'node:assert/strict'
const h=createHero(new Scene()),aim=new Vector3(),palm=new Vector3()
let worst=1,arms=0,worstRate=0,transitions=0
for(let suit=0;suit<suits.length;suit++){
  for(const [action,pathYaw,pitch,hand] of [['flame',Math.PI,0,1],['beam',-1.6,.38,0],['pulse',2.45,-.26,1],['pulse',-2.7,.34,0]]){
    h.update(.016,{showcase:true,suit})
    aim.set(0,Math.sin(pitch),-Math.cos(pitch))
    for(let i=0;i<42;i++){
      h.update(1/30,{suit,time:i/30,speed:28,pathYaw,fly:1,action,phase:action==='pulse'?.38:.71,pathPitch:0,sightPitch:pitch,pitch,hand,fire:1,aim:+(action==='beam')})
      if(i<30)continue
      for(const [idx,l] of h.limbs.entries()){
        if(action==='pulse'&&hand!==idx)continue
        const score=palm.set(0,0,-1).transformDirection(l.palm.matrixWorld).dot(aim)
        worst=Math.min(score,worst)
        arms++
      }
    }
  }
}
for(const hz of [20,30,60,120])for(const action of ['punch','block','dodge','chest'])for(const yaw of [-Math.PI,Math.PI]){
   const dt=1/hz
   h.update(dt,{showcase:true,suit:0})
   const flying={pathYaw:yaw,fly:1,sightPitch:0,pitch:0,aim:1}
   for(let f=0;f<hz;f++)h.update(dt,{...flying,time:f*dt,speed:16,action:'beam',phase:1,pathPitch:0,fire:1})
   const q=h.pivot.quaternion.clone()
   for(let n=1;n<=Math.ceil(hz*.4);n++){
     const t=n*dt
     h.update(dt,{...flying,time:1+t,speed:15,pathYaw:yaw*Math.exp(-12*t),action,phase:Math.min(t/.365,1),fire:Math.exp(-9*t)})
     worstRate=Math.max(worstRate,q.angleTo(h.pivot.quaternion)/dt)
     q.copy(h.pivot.quaternion)
   }
   transitions++
}
console.log({worst,arms,worstRate,transitions})
assert(arms===suits.length*6*12&&worst>.996)
assert(worstRate<20&&transitions===32)
console.log('HAND AIM OK',suits.length,'suits')
