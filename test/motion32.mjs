import {strict as assert} from 'node:assert'
import {performance} from 'node:perf_hooks'
import {gzipSync} from 'node:zlib'
import {Scene,Vector3 as V} from 'three'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'
import {makeMotionLayers} from '../src/motion32.js'
import {motionData} from '../models/generated/motion32-clips.js'

// Verify action routing as well as export integrity. Shield and tether
// are events layered over idle, and Barrage has two dedicated gestures.
const standard=['pulse','beam','chest','salvo','flame','sweep','shock','fracture',
  'punch','cross','kick','uppercut','block','parry','hurt','dodge','launch','slam',
  'lift','carry','throw','airdrop']
const variants=['orb','rotary','twin']
const names=[...standard,...variants,'cycle','shield','tether','glide','hover']
assert.deepEqual(Object.keys(motionData).sort(),[...names].sort())
const bytes=gzipSync(JSON.stringify(motionData)).length
assert(bytes<24000,'packed motion should stay inexpensive to download')
const bind=name=>name==='rotary'?'beam':name==='orb'||name==='twin'?'pulse':name
const costume=name=>name==='twin'?11:variants.includes(name)?26:0
const actor=makeMotionLayers()
const sample=(name,p,hand=1,extra={})=>{
  const state={time:p,twinPulse:name==='twin',shotDelay:.052,...extra}
  return actor.update(1/60,state,costume(name),{a:bind(name),p,hand},false,0,0,false)
}
let frames=0
for(const name of names){
  const [steps]=motionData[name]
  frames+=steps+1
  if(!standard.includes(name)&&!variants.includes(name))continue
  const arm=new Set()
  for(let i=0;i<=steps;i++){
    const pose=sample(name,i/steps)
    assert.equal(pose.name,name)
    assert(pose.pose.every(Number.isFinite))
    assert(pose.weight>=0&&pose.weight<=1)
    arm.add(pose.pose[pose.right].toFixed(4))
  }
  assert(arm.size>3,'static arm track in '+name)
}
assert.equal(sample('pulse',.21,0).left,6)
assert.equal(sample('pulse',.21,1).right,6)
assert.equal(sample('cross',.48).left,6)
assert.equal(sample('dodge',.24,1,{dodgeSide:-1}).left,6)
assert(sample('chest',.25).tilt<-.16)
assert(sample('chest',.49).tilt>.22)
assert(sample('fracture',.30).pose[9]<.20)
assert(sample('fracture',.38).pose[9]>.56)
assert(sample('orb',.44).pose[9]>sample('pulse',.44).pose[9]+.5)
const rotary=sample('rotary',1,1,{shotDelay:.073}).pose[14]
assert(sample('rotary',1,1,{shotDelay:.060}).pose[14]<rotary-.006)
for(let i=0;i<6;i++){
  const pose=sample('salvo',.37+i*.066).pose
  assert((pose[14]-pose[24])*(i%2?-1:1)>.007,'alternate shoulder load '+i)
}
for(let i=0;i<18;i++)sample('idle',0,1,{shieldLife:3.2-i/60})
assert.equal(actor.name,'shield')
assert(actor.weight>.93)
for(let i=0;i<65;i++)sample('idle',0,1,{shieldLife:2.9-i/60})
assert.equal(actor.weight,0,'a sustained field should free the hands')
for(let i=0;i<12;i++)sample('idle',0,1,{tetherTarget:new V(5,2,-14)})
assert.equal(actor.name,'tether')
assert(actor.weight>.9)
actor.update(1/60,{},0,{a:'idle',p:0},true,0,0,true)
assert.equal(actor.weight,0,'reset animation on hangar entry')

// Exercise the actual production armature, including per-suit secondary
// motion and visor, with a moving camera pitch and both flight blends.
const h=createHero(new Scene()),dt=1/60
let ticks=0,aimMin=1,contactMin=1
const a=new V(),b=new V(),aim=new V()
for(let suit=0;suit<suits.length;suit++){
  for(const name of [...standard,...variants.filter(n=>costume(n)===suit)]){
    const action=bind(name)
    h.update(dt,{suit,showcase:true})
    for(const phase of [.05,.16,.25,.35,.45,.48,.56,.67,.72,.84,.93,.99]){
      const fly=+(action==='beam'||action==='flame'||action==='airdrop'||action==='launch')
      const pitch=.2*Math.sin(phase*Math.PI)
      h.update(dt,{time:phase,suit,action,phase,fly,speed:45*fly,hand:1,
        pitch,sightPitch:pitch,pathPitch:fly?0:undefined,pathYaw:0,
        aim:+(action==='beam'),fire:+(action==='beam'||action==='pulse'),
        twinPulse:name==='twin',shotDelay:.052})
      for(const limb of h.limbs){
        assert(limb.palm.matrixWorld.elements.every(Number.isFinite),suit+' '+name)
        assert(limb.sole.matrixWorld.elements.every(Number.isFinite),suit+' '+name)
        if(phase>.65&&phase<.75&&(action==='beam'&&suit!==26||action==='flame')){
          aim.set(0,Math.sin(pitch),-Math.cos(pitch))
          aimMin=Math.min(aimMin,a.set(0,0,-1).transformDirection(limb.palm.matrixWorld).dot(aim))
        }
      }
      if(phase===.48&&(name==='punch'||name==='cross')){
        const limb=h.limbs[+(name==='punch')]
        contactMin=Math.min(contactMin,limb.arm.getWorldPosition(a).z-limb.palm.getWorldPosition(b).z)
      }
      ticks++
    }
  }
}
assert(aimMin>.995,'airborne reticle drift '+aimMin)
assert(contactMin>.42,'short strike at hit frame '+contactMin)

// Bound hand travel at action edges. One-frame snaps are easiest to miss
// on a pilot in full horizontal flight when the user releases the trigger.
let rise=0,release=0
for(const action of ['beam','flame','block','pulse']){
  const base={fly:1,suit:0,pathPitch:0,pathYaw:0,speed:45,pitch:0,sightPitch:0,hand:1,shotDelay:.036}
  h.update(dt,{...base,showcase:true})
  const frames=Math.ceil(60*({beam:.34,flame:.63,block:.35,pulse:.244})[action])
  for(let i=-45;i<frames+30;i++){
    const prev=h.palms[1].getWorldPosition(a)
    const active=i>=0&&i<frames
    const attack=(k,r)=>i<0?0:active?1-Math.exp(-k*i*dt):Math.exp(-r*(i-frames+1)*dt)
    h.update(dt,{...base,time:(i+45)*dt,aim:action==='beam'?attack(13,13):0,
      fire:action==='beam'||action==='pulse'?attack(42,9):0,
      action:active?action:'idle',phase:active?Math.min(i/frames,action==='flame'?.71:1):0})
    const step=prev.distanceTo(h.palms[1].getWorldPosition(b))
    if(i<0)continue
    if(i<6)rise=Math.max(rise,step)
    if(i>=frames)release=Math.max(release,step)
  }
}
assert(rise<.64&&release<.34,JSON.stringify({rise,release}))
const run=(n)=>{
  const state={time:0,shotDelay:0},act={a:'beam',p:.7,hand:1}
  for(let i=0;i<n;i++){
    state.time=i*dt
    act.a=i%2?'beam':'idle'
    actor.update(dt,state,0,act,false,i%2?0:1,.45,false)
  }
}
run(3000)
const start=performance.now()
run(50000)
const samplerUs=(performance.now()-start)/50
console.log('Motion rig OK',{actions:names.length,frames,bytes,suits:suits.length,ticks,aimMin,contactMin,rise,release,samplerUs})
