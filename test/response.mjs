import {strict as assert} from 'node:assert'
import {Scene,PerspectiveCamera,Vector3 as V} from 'three'
import {makeIncidents} from '../src/incidents.js'

// Use the runtime patrol pool, physics, hit dispatch and skinned rigs. No
// test-only pose controls. Only street height, particles and UI are stubbed.
const pos=new V(0,.024,0),forward=new V(0,0,-1),scene=new Scene()
let barrier=false
const trace=(o,d,m,r)=>{
 if(!barrier||d.z>=0)return null
 const distance=(-6+r-o.z)/d.z
 if(distance>=0&&distance<m)return {distance,normal:new V(0,0,1)}
 return null
}
const world=makeIncidents({scene,camera:new PerspectiveCamera(),trace,
  land:{ground:()=>0},sound:{},fx:{flash(){},hit(){}},hurt:()=>0})
function spawn(role='raider'){
 barrier=false;pos.y=.024
 world.start(pos,0)
 if(role==='wing'||role==='warden'){
   world.area(pos,40,1000,null,'shock')
   world.update(1/60,pos,0,false)
   if(role==='wing')pos.y=48
   for(let i=0;i<(role==='wing'?302:363);i++)world.update(1/60,pos,0,pos.y>1)
 }
 const target=world.stats().enemies.find(e=>e.type===role)
 const p=new V(...target.pos);p.y+=1.13
 const ray=world.ray(p.clone().add(new V(0,0,1.35)),forward,2)
 assert.equal(ray?.enemy.role,role)
 return ray.enemy
}
const at=o=>o.getWorldPosition(new V())
function play(type,hz,role='raider',side=0,height=1.1,incoming=forward,wall=false,amount=24){
 const e=spawn(role)
 const {scale,body,hips,chest,head,legs}=e.rig
 const target=e.p.clone().add(new V(side*scale,height*scale,0))
 barrier=wall
 const original=e.hp
 const times=[]
 let landedAt=0
 const before=incoming.clone()
 assert.equal(world.damage(e,amount,incoming,type,target),Math.min(original,amount))
 assert.equal(e.hp,Math.max(0,original-amount))
 assert(incoming.equals(before),'incoming vector changed in response animation')
 let lowest=Infinity,largest=0,stunned=0,previous=at(head)
 for(let i=1;i<=Math.ceil(hz*1.52);i++){
   const t=i/hz
   world.update(1/hz,pos,0,role==='wing')
   if(e.state==='stun')stunned=t
   if(e.landing&&!landedAt)landedAt=t
   body.skeleton.update()
   assert(body.skeleton.boneMatrices.every(Number.isFinite))
   const neck=at(head)
   const distance=neck.distanceTo(previous)
   largest=Math.max(largest,distance);previous=neck
   const boots=legs.map(({foot})=>at(foot))
   if(e.hp>0&&e.state==='stun'){
     for(const {foot} of legs){
       for(const x of [-.086,.086])for(const z of [-.081,.189]){
          const y=new V(x,-.1035,z).applyMatrix4(foot.matrixWorld).y
          lowest=Math.min(y,lowest)
       }
     }
   }
   times.push({t,x:chest.rotation.x,y:chest.rotation.y,z:chest.rotation.z,
      ankle:boots[0],head:neck,
      raised:Math.abs(boots[0].y-boots[1].y),height:e.p.y,base:hips.position.y,
      state:e.state})
 }
 return {times,lowest,largest,stunned,landedAt,read:t=>times[Math.round(hz*t)-1]}
}

const saved=Math.random
try{
 Math.random=()=>.468
 const roles=['raider','enforcer','wing','warden']
 let tested=0,minSole=Infinity,latest=0,staggerGap=Infinity,knees=Infinity,slide=0
 for(const role of roles)for(const hz of [20,30,60,120]){
   const jab=play('punch',hz,role),cross=play('cross',hz,role)
   const kick=play('kick',hz,role),upper=play('uppercut',hz,role)
   const guard=play('parry',hz,role)
   const punchDuration=role==='raider'?.32:.217
   for(const [result,duration] of [[jab,punchDuration],[cross,punchDuration],[kick,.567],[upper,.79],[guard,1.29]]){
     tested++
     assert(result.stunned>duration-1/hz-.001&&result.stunned<=duration+.001,'stun timing changed')
     assert(result.lowest>-.01,'boot clipped the street '+[role,hz,result.lowest])
     assert(result.largest*hz<21,'neck teleport')
     assert(result.read(1.48).state!=='stun')
     minSole=Math.min(minSole,result.lowest)
   }
   if(role==='raider')for(const move of [jab,cross]){
     const origin=move.times[0].ankle
     for(const sample of move.times.filter(item=>item.t<=.15)){
       slide=Math.max(slide,sample.ankle.distanceTo(origin))
     }
     assert(slide<.003,'rear foot skated during recoil '+[hz,slide])
   }
   const turn=jab.read(.1).y-cross.read(.1).y
   staggerGap=Math.min(staggerGap,turn)
   assert(turn>.39,'jab and cross must twist opposite shoulders '+[role,turn])
   assert(kick.read(.1).x-upper.read(.1).x>.48,'kick should fold the chest, uppercut should open it')
   assert(guard.read(.8).x>.25,'parried target did not stay bowed')
   assert(upper.read(.25).height>upper.read(.05).height+.55)
   if(role!=='wing'){
     assert(upper.landedAt>.76&&upper.landedAt<.96,'missing landing '+[hz,role,upper.landedAt])
     const compression=upper.read(upper.landedAt+.1).base
     assert(compression<.78,'failed to absorb landing '+compression)
     latest=Math.max(latest,upper.landedAt)
   }else{
     assert(!upper.landedAt)
     const flex=Math.max(...upper.times.map(a=>a.raised))
     knees=Math.min(knees,flex)
     assert(flex>.14,'airborne legs moved in lockstep')
   }
 }
 // The same impulse must differ by which shoulder was contacted, whether
 // the contact was above or below the belt and which way the actor moved.
 const left=play('pulse',60,'raider',-.31,1).read(.10)
 const right=play('pulse',60,'raider',.31,1).read(.10)
 const high=play('pulse',60,'raider',0,1.63).read(.10)
 const low=play('pulse',60,'raider',0,.49).read(.10)
 const starboard=play('pulse',60,'raider',0,1.11,new V(1,0,0)).read(.10)
 const port=play('pulse',60,'raider',0,1.11,new V(-1,0,0)).read(.10)
 assert(right.y-left.y>.56&&low.x-high.x>.27&&port.z-starboard.z>.8)
 const wall=play('kick',60,'raider',0,1,forward,true)
 assert(wall.read(.1).x>play('kick',60,'raider',0,1).read(.1).x+.25,'no wall recoil')
 assert(wall.times.every(p=>p.head.z>-5.89))

 // Interrupt in mid-pose, then verify the exact original gameplay state
 // and timing on a follow-up that did not break the enemy's poise.
 const e=spawn('enforcer')
 world.damage(e,39,forward,'parry')
 for(let i=0;i<23;i++)world.update(1/60,pos,0,false)
 const before=e.rig.chest.quaternion.clone()
 world.damage(e,8,forward,'pulse')
 world.update(1/60,pos,0,false)
 assert(e.state==='stun'&&Math.abs(e.age-.4)<.001&&e.duration===1.29)
 assert(before.angleTo(e.rig.chest.quaternion)<.05,'glancing hit reset the parry')
 const past=e.rig.arms.map(a=>at(a.fist))
 world.damage(e,51,forward,'kick')
 world.update(1/120,pos,0,false)
 assert(e.rig.arms.every((a,k)=>at(a.fist).distanceTo(past[k])<.13),'new impact reset the winding arm')
 assert(!spawn('enforcer').response,'pooled rig retained the previous reaction')

 // Check the final skinned vertices of street opponents on the floor,
 // not just the root capsule. Include the Warden's backpack and jet fins.
 const resting=[]
 for(const role of roles){
   const enemy=spawn(role)
   world.damage(enemy,500,new V(1,0,0),'kick')
   for(let i=0;i<150;i++)world.update(1/60,pos,0,pos.y>1)
   const {body,head,hips}=enemy.rig
   body.computeBoundingBox()
   const bottom=body.boundingBox.clone().applyMatrix4(body.matrixWorld).min.y
   assert(bottom>-.002&&bottom<.023,'actor settling height '+[role,bottom])
   assert(at(head).x>at(hips).x+.47,'fall does not point in impact direction')
   resting.push(+bottom.toFixed(4))
 }
 console.log('RESPONSE OK',{tested,minSole,staggerGap,knees,latest,resting,slide})
}finally{
 world.clear()
 Math.random=saved
}
