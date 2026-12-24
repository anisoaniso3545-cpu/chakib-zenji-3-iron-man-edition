import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'
import {Scene,Vector3 as V} from 'three'
import {strict as assert} from 'node:assert'
const h=createHero(new Scene()),aim=new V(),a=new V(),b=new V(),hand=new V(),cp=new V()
const rows=[]
for(let suit=0;suit<suits.length;suit++){
  let minDot=1,minSweepDot=1,minWidth=100,minForward=100,armDot=1,maxSweepY=0
  for(const [yaw,pitch] of [[0,0],[.8,-.25],[-1.42,.24],[Math.PI,0]])for(const action of ['beam','flame','sweep']){
   const base={fly:1,boost:1,speed:suits[suit].boost,bank:.29,pathYaw:yaw,pathPitch:0,sightPitch:pitch,pitch}
   h.root.rotation.y=.35-yaw*.71
   const hz=30
   h.update(.1,{suit,showcase:true})
   for(let i=0;i<35;i++)h.update(1/hz,{...base,suit,time:i/hz,action:'idle'})
   for(let i=1;i<49;i++){
     const phase=Math.min(action==='flame'?.71:1,i/hz/({beam:.34,flame:.63,sweep:1.65}[action]))
     const sweep=action==='sweep'
     h.update(1/hz,{...base,suit,time:1+i/hz,phase,action,pathPitch:sweep?undefined:0,pathYaw:sweep?0:yaw,aim:+(action==='beam'),fire:+(action==='beam')})
     if(sweep){
       if(phase<.235||phase>.862)continue
       const l=h.palms[0].getWorldPosition(a),r=h.palms[1].getWorldPosition(b)
       minWidth=Math.min(minWidth,a.distanceTo(b))
       maxSweepY=Math.max(maxSweepY,Math.abs(a.y-b.y))
       aim.subVectors(a,b).setY(0).normalize()
       for(const [j,l] of h.limbs.entries()){
         const d=hand.set(0,0,-1).transformDirection(l.palm.matrixWorld).dot(new V().copy(aim).multiplyScalar(j?-1:1).setY(-.043).normalize())
         minSweepDot=Math.min(minSweepDot,d)
       }
     }else{
       aim.set(0,Math.sin(pitch),-Math.cos(pitch)).applyQuaternion(h.root.quaternion)
       if(i<30)continue
       for(const l of h.limbs){
         const d=hand.set(0,0,-1).transformDirection(l.palm.matrixWorld).dot(aim)
         minDot=Math.min(minDot,d)
         minForward=Math.min(minForward,cp.subVectors(l.palm.getWorldPosition(a),l.arm.getWorldPosition(b)).dot(aim))
         armDot=Math.min(armDot,cp.subVectors(l.palm.getWorldPosition(a),l.arm.getWorldPosition(b)).normalize().dot(aim))
       }
     }
   }
  }
  assert(minDot>.996&&armDot>.77&&minForward>.48&&minWidth>1.3&&maxSweepY<.1&&minSweepDot>.997,suits[suit].title)
  rows.push({suit,s:suits[suit].title,minDot,armDot:+armDot.toFixed(4),minForward:+minForward.toFixed(4),minSweepDot:+minSweepDot.toFixed(7),width:+minWidth.toFixed(4),deltaY:+maxSweepY.toFixed(4)})
}
console.table(rows)
assert.equal(rows.length,27)
