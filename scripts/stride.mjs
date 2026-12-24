// Run independently with node test/stride.mjs. Uses the production rig.
import {strict as assert} from 'node:assert'
import {Scene, Vector3} from 'three'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'

const h=createHero(new Scene()), point=new Vector3()
const stats={tracks:0,planted:0,slip:0,heightError:0,maxKneeStep:0}
let time=0
function step(dt,state){h.update(dt,{...state,time:time+=dt,suit:state.suit??0})}
for(const speed of [6.9,12.6]){
  for(const angle of [0,.62,Math.PI/2,2.4,Math.PI,-Math.PI/2]){
    stats.tracks++
    const dt=1/120
    let rise=0, contacts=0, crossed=0,opposed=0
    const knees=[null,null]
    for(let n=0;n<314;n++){
      h.root.position.x+=speed*dt*Math.sin(angle)
      h.root.position.z-=speed*dt*Math.cos(angle)
      step(dt,{speed,sprint:speed>8?1:0,grounded:true,run:1})
      if(n<107)continue
      for(const [index,l] of h.limbs.entries()){
        const {lock,knee,boot,sole,s}=l
        rise=Math.max(rise,sole.getWorldPosition(point).y)
        if(knees[index]!=null)stats.maxKneeStep=Math.max(stats.maxKneeStep,Math.abs(knees[index]-knee.rotation.x))
        knees[index]=knee.rotation.x
        // World space contact switches from the back to the front of the
        // rigid boot as the heel rises. Compare it to the original lock.
        if(lock.on){
          const tip=lock.footRoll>0?.079:-.166
          point.set(0,-.141,tip).applyMatrix4(boot.matrixWorld)
          const yaw=h.pivot.rotation.y-s*.032
          const x=lock.x+tip*Math.sin(yaw),z=lock.z+tip*Math.cos(yaw)
          stats.slip=Math.max(stats.slip,Math.hypot(point.x-x,point.z-z))
          stats.heightError=Math.max(stats.heightError,Math.abs(point.y))
          contacts++
        }
      }
      if(angle===0){
        const dz=h.feet[0].getWorldPosition(point).z-h.feet[1].getWorldPosition(point).z
        const wrist=h.palms[0].getWorldPosition(point).z-h.palms[1].getWorldPosition(point).z
        if(Math.abs(dz)>.25){crossed++;if(wrist*dz<0)opposed++}
      }
    }
    assert(contacts>22&&rise>.19)
    if(angle===0)assert(opposed/crossed>.82,'fists should counter the leading foot')
    stats.planted+=contacts
  }
}
assert(stats.slip<.003,'plant drift at constant velocity')
assert(stats.heightError<.003,'support foot lost ground contact')
assert(stats.maxKneeStep<.31,'sudden knee snap')
const phase=h.stridePhase
for(let n=0;n<60;n++)step(1/60,{speed:12,run:1,grounded:true})
assert.equal(h.stridePhase,phase,'blocked movement advances the step cycle')

const actions=['idle','pulse','beam','punch','cross','kick','uppercut','chest','salvo','flame','sweep','backroll','hurt','block','parry','shock','fracture','dodge','launch','slam','lift','carry','throw','ko']
for(let i=0;i<suits.length;i++){
  h.setSuit(i)
  for(const action of actions){
    for(const phase of [.05,.22,.48,.73,1]){
      step(.05,{suit:i,action,phase,grounded:true,stance:.65})
      for(const p of [h.chest,...h.shoulders,...h.feet,...h.palms]){
        assert(p.matrixWorld.elements.every(Number.isFinite),suits[i].title+' '+action)
      }
      if(i===0&&phase===.48){
        if(action==='kick')assert(h.feet[1].getWorldPosition(point).y>.86)
        if(action==='carry')for(const hand of h.palms)assert(hand.getWorldPosition(point).y>2.1)
        if(action==='punch'||action==='cross'){
          const hand=h.palms[+(action==='punch')]
          assert(hand.getWorldPosition(point).z<h.root.position.z-.71)
        }
      }
    }
  }
  for(const pitch of [-1.12,0,1.05]){
    for(let n=0;n<30;n++){
      step(1/60,{suit:i,speed:80,boost:.79,pitch,fly:1,bank:.36,roll:2*Math.PI*n/30,drift:.38})
      for(const f of h.feet)assert(f.matrixWorld.elements.every(Number.isFinite))
    }
  }
}
assert(h.root.clone(true).children.length)
console.log('STRIDE OK',{...stats,suits:suits.length,actions:actions.length})
