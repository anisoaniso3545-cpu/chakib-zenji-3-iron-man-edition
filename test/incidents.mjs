import {strict as assert} from 'node:assert'
import * as T from 'three'
import {createCity} from '../src/city.js'
import {createBuildings} from '../src/buildings.js'
import {makeIncidents} from '../src/incidents.js'
import {pilotActions} from '../src/pilot-actions.js'

const V=T.Vector3,gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,getImageData:()=>({data:[]})},
 {get:(target,k)=>target[k]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),city=createCity(scene)
const blocks=createBuildings(scene,city.lots)
delete globalThis.document

const trace=(a,d,m,r)=>{
 const wall=blocks.ray(a,d,m,r)
 return city.ray(a,d,wall?.distance??m,r)??wall
}
const pos=new V(0,.021,320),yaw=-.575,heading=new V(-Math.sin(yaw),0,-Math.cos(yaw))
const damage=[],alerts=[],notices=[]
const fx={flash(){},hit(){}},sound={}
const patrol=makeIncidents({scene,camera,fx,land:city,trace,sound,notify:t=>notices.push(t),
 alarm:(p,r)=>alerts.push(r),hurt:(amount,dir)=>{assert(dir.length()>.91);damage.push(amount);return amount}})
const group=scene.getObjectByName('Patrol')
function validate(){
 const stats=patrol.stats()
 assert.equal(stats.active,patrol.active)
 assert.equal(stats.enemies.length,stats.alive)
 assert(stats.enemies.every(e=>e.hp>0&&e.pos.every(Number.isFinite)))
 group.updateMatrixWorld(true)
 group.traverseVisible(o=>{
  assert(o.matrixWorld.elements.every(Number.isFinite))
  if(o.isSkinnedMesh){
   o.skeleton.update()
   assert(o.skeleton.boneMatrices.every(Number.isFinite))
   const b=new T.Box3()
   o.computeBoundingBox();b.copy(o.boundingBox)
   const size=b.getSize(new V())
   assert(size.length()>1&&size.length()<4.5,'plausible bind pose')
  }
 })
 return stats
}
const advance=(n,p=pos,dt=1/60)=>{
 for(let i=0;i<n;i++){
  patrol.update(dt,p,yaw,p.y>1)
  city.update(dt,i*dt)
 }
 return validate()
}
assert(!patrol.active&&!group.visible)
patrol.start(pos,yaw)
const initial=validate()
console.log('First wave',initial)
assert.equal(initial.alive,3)
assert(alerts.length>=1)
assert(initial.enemies.some(e=>e.type==='enforcer'))
const aim=patrol.target(pos,heading,6)
assert(aim)
const eye=pos.clone().add(new V(0,1.08,0))
const direction=aim.clone().sub(eye).normalize()
const ray=()=>patrol.ray(eye,direction,10)
assert(ray()?.enemy)
assert(ray().distance<5.6)
assert(!patrol.ray(eye,direction.clone().negate(),10))
assert.equal(patrol.damage(ray().enemy,24,direction,'punch'),24)
assert.equal(validate().enemies[0].state,'stun')
assert.equal(validate().enemies[0].hp,48)
advance(1)
assert.equal(patrol.damage(ray().enemy,24,direction,'uppercut'),24)
assert(advance(19).enemies[0].pos[1]>1.2)
patrol.clear()
assert.equal(validate().alive,0)
assert.equal(ray(),null)
assert(!group.visible)
patrol.start(pos,yaw)
advance(45)
assert.equal(damage.length,0)
advance(390)
console.log('Incoming damage',damage)
assert(damage.length>0)
const engaged=validate()
assert(engaged.enemies.every(e=>new V(...e.pos).distanceTo(pos)<17))
const down=patrol.area(eye,30,500,direction,'shock')
assert.equal(down,3)
const won=advance(1)
assert.equal(won.alive,0)
assert.equal(won.kills,3)
assert.equal(won.clears,1)
assert(won.countdown>4)
assert.equal(patrol.area(eye,30,500,direction,'shock'),0)
advance(180)
const air=new V(0,48,320)
const sky=advance(150,air)
console.log('Sky',sky)
assert.equal(sky.event,'sky')
assert.equal(sky.alive,3)
assert.equal(sky.wave,2)
const before=damage.length
advance(330,air)
assert(damage.length>before)
patrol.area(new V(0,49,320),100,500,direction,'shock')
assert.equal(advance(1,air).clears,2)
const random=Math.random
try{
 Math.random=()=>.31
 const relay=advance(166,pos,1/30)
 assert.equal(relay.event,'hold')
 assert.equal(relay.alive,4)
 assert.equal(relay.relayHP,100)
 const underAttack=advance(186,pos,1/30)
 assert(underAttack.relayHP<100)
 console.log('Relay health',underAttack.relayHP)
 assert.equal(patrol.area(eye,90,600,direction,'slam'),4)
 assert.equal(advance(1).clears,3)
 Math.random=()=>.42
 const boss=advance(168,pos,1/30)
 assert.equal(boss.event,'hunt')
 const leader=boss.enemies.find(e=>e.type==='warden')
 assert(leader)
 const center=new V(...leader.pos).add(new V(0,1.42,0))
 assert(patrol.area(center,.45,500,direction,'parry')>=1)
 assert.equal(advance(1).clears,4)
 Math.random=()=>.92
 const heavy=advance(175,pos,1/30)
 assert.equal(heavy.event,'siege')
 assert.equal(heavy.alive,3)
 console.log('Elite pursuit',heavy)
}finally{Math.random=random}
patrol.clear()
assert(!patrol.active)
assert.equal(patrol.stats().kills,0)
const other=new V(-310,0,-300)
patrol.start(other,yaw)
assert(validate().alive>=1)
patrol.clear()

// Use the production input and AI code together. Only the DOM, render loop
// and physics integration below are stand-ins for browser services.
const nop=()=>{},ui={style:{},lastElementChild:{},classList:{add:nop,remove:nop,toggle:nop}}
globalThis.document={body:ui,getElementById:id=>id==='hud'?null:ui}
function airCombo(fps,uppercut,obstacle){
 const dt=1/fps,p=new V(0,.021,320),forward=new V(0,0,-1),velocity=new V()
 let wall=false
 function sceneTrace(o,d,len,r){
   if(wall&&d.z<0){
     const distance=(310+r-o.z)/d.z
     if(distance>=0&&distance<=len)return {point:o.clone().addScaledVector(d,distance),normal:new V(0,0,1),distance}
   }
   return null
 }
 const keys=new Set(),audio=[]
 const pilot=pilotActions({scene:new T.Scene(),camera,fx:{...fx,wave:nop},land:{ground:()=>0},trace:sceneTrace,
   sound:{combat:k=>audio.push(k),impact:nop,trick:nop},notify:nop,alarm:nop,city:{},hero:{palms:[],feet:[new T.Group(),new T.Group()]},
   pos:p,vel:velocity,heading:forward,lateral:new V(1,0,0),eye:()=>p.clone().add(new V(0,1.03,0)),
   pressed:k=>keys.has(k),breakAt:()=>false,debris:{},kick:nop,knocked:()=>assert.fail('unexpected KO')})
 const state={kit:{damage:1,color:0xbbccff},flying:true,yaw:0,pitch:0},at=[]
 let peak=0,catchup=0,prep=0,bounce=0,back=0
 function physics(){
   pilot.update(dt,state)
   forward.set(-Math.sin(state.yaw)*Math.cos(state.pitch),Math.sin(state.pitch),-Math.cos(state.yaw)*Math.cos(state.pitch))
   let remaining=dt
   while(remaining>1e-6){
     const t=Math.min(remaining,1/60),dest=forward.clone().multiplyScalar(keys.has('KeyW')?35:0)
     const old=p.clone()
     pilot.move(dest,t)
     assert.deepEqual(p.toArray(),old.toArray(),'no position changes outside collision sweep')
     velocity.lerp(dest,1-Math.exp(-t*(dest.lengthSq()<.01?6.6:5.8)))
     p.addScaledVector(velocity,t)
     peak=Math.max(peak,velocity.length());back=Math.max(back,-forward.dot(velocity))
     remaining-=t
   }
   pilot.render(dt,state.yaw)
   const m=pilot.stats()
   catchup=Math.max(catchup,m.airDrive);prep=Math.max(prep,m.airWind);bounce=Math.max(bounce,m.airReturn)
   if(m.airHits>at.length)at.push(m.action)
   return m
 }
 pilot.start(0)
 pilot.incidents.area(p,40,1000,null,'shock')
 p.y=48
 for(let i=0;i<5.13*fps;i++)physics()
 assert.equal(pilot.stats().patrol.event,'sky')
 assert(!pilot.incidents.intercept(p,forward.clone().negate()))
 const lock=pilot.incidents.intercept(p,forward)
 assert(lock&&lock.point.distanceTo(p)>14)
 wall=obstacle==='before'
 if(wall)assert(!pilot.incidents.intercept(p,forward))
 keys.add('KeyJ');pilot.input('KeyJ',0)
 let s
 for(let i=0;i<2.58*fps;i++){
   if(obstacle==='during'&&i>=.16*fps)wall=true
   if(obstacle==='cancel'&&i===Math.ceil(.17*fps)){
     assert(pilot.state.airDrive>.9)
     keys.clear();pilot.input('KeyL',0)
     assert.equal(pilot.state.action,'dodge')
     assert.equal(pilot.state.airDrive,0)
   }
   if(uppercut&&pilot.state.action==='cross')keys.add('KeyW')
   if(pilot.state.action==='kick'||pilot.state.action==='uppercut')keys.delete('KeyJ')
   s=physics()
   if(s.airHits>=3)keys.delete('KeyW')
 }
 assert(peak<42)
 if(obstacle){
   assert.equal(s.airHits,0);assert.equal(bounce,0);assert(p.z>310)
   if(obstacle==='before')assert.equal(catchup,0)
 }else{
   console.log('Air combo',fps,at.join('/'),'approach',peak.toFixed(2),'rebound',back.toFixed(2))
   assert.deepEqual(at,['punch','cross',uppercut?'uppercut':'kick'])
   assert.equal(s.patrol.kills,4)
   assert(prep>.82&&catchup>.98&&bounce>.92&&peak>28&&back>3.5)
   assert.equal(audio.filter(a=>a==='hit').length,3)
 }
 pilot.clear()
 assert.equal(pilot.stats().airHits,0)
 assert.equal(pilot.state.airReturn,0)
}
try{
 Math.random=()=>.4
 for(const fps of [20,30,60,120])for(const uppercut of [false,true])airCombo(fps,uppercut,null)
 airCombo(60,false,'before')
 airCombo(60,false,'during')
 airCombo(60,false,'cancel')
}finally{Math.random=random;delete globalThis.document}
console.log('INCIDENTS OK')
