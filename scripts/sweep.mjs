import {strict as assert} from 'node:assert'
import {Scene,Ray,Sphere,Vector3 as V} from 'three'
import {createHero} from '../src/hero.js'
import {specials} from '../src/specials.js'
import {suits} from '../src/suits.js'

const scene=new Scene(),hero=createHero(scene),ray=new Ray()
const wall=new Sphere(new V(8,1.63,0),2)
const enemies=[...Array.from({length:11},(_,i)=>{
  const a=.39+i*.545
  const r=i===1?4:i===8?14:31.7
  return new Sphere(new V(r*Math.cos(a),1.94-.043*(r-.89),r*Math.sin(a)),.231)
}),new Sphere(new V(16,1.28,0),.24)]
const hits=[],flashes=[]
let probes=0,frame=0
function trace(o,d,m,r,terrain){
  probes++
  assert.equal(terrain,true);assert.equal(m,32)
  assert(Math.abs(d.length()-1)<1e-7&&Math.abs(d.y+.043)<.0001)
  assert(o.y>1.55&&o.y<2.1&&Math.hypot(o.x,o.z)>.65)
  ray.set(o,d)
  let nearest=null
  for(const s of [wall,...enemies]){
    const point=ray.intersectSphere(new Sphere(s.center,s.radius+r),new V())
    if(!point)continue
    const distance=o.distanceTo(point)
    if(distance>m)continue
    nearest={point,distance,enemy:s===wall?undefined:s}
    m=distance
  }
  return nearest
}
const effects=specials({scene,hero,trace,fx:{flash(p){flashes.push({frame,p:p.clone()})}},hit:h=>{
  assert.equal(h.type,'sweep')
  assert.equal(h.damage,47)
  assert.equal(h.radius,2.4)
  hits.push(h)
}})
const rods=[0,1].map(i=>scene.getObjectByName('Sweep '+i))
function update(phase,suit,dt,action='sweep'){
  const state={action,phase,suit,kit:suits[suit],time:phase*1.65,grounded:true}
  hero.update(dt,state)
  hero.root.updateMatrixWorld(true)
  effects.update(dt,state)
  const lit=phase>=.235&&phase<=.862&&action==='sweep'
  assert(rods.every(o=>o.visible===lit))
  if(!lit)return
  const hands=hero.palms.map(o=>o.getWorldPosition(new V()))
  rods.forEach((rod,i)=>{
    const dir=new V(0,1,0).applyQuaternion(rod.quaternion)
    const base=rod.position.clone().addScaledVector(dir,-rod.scale.y/2)
    assert(base.distanceTo(hands[i])<1e-6,'beam left its palm')
    assert(dir.dot(hands[i].clone().sub(hands[1-i]).normalize())>.99,'inward beam')
    assert(rod.scale.y>0&&rod.scale.y<=32.00001)
  })
}
let cases=0,lo=Infinity,hi=0
for(const fps of [15,20,30,60,120])for(let suit=0;suit<suits.length;suit++){
  effects.reset();flashes.length=hits.length=probes=0
  hero.update(0,{showcase:true,suit})
  const n=Math.ceil(1.65*fps)
  for(frame=0;frame<=n;frame++){
    const phase=Math.min(1,frame/(1.65*fps))
    update(phase,suit,1/fps)
    if(phase<.235)assert(!probes,'hit during preparation')
  }
  const stats=effects.stats()
  assert.equal(stats.sweep,1)
  assert(flashes[0].frame<.235*n,'missing charge')
  const counts=enemies.map(e=>hits.filter(h=>h.enemy===e).length)
  assert.deepEqual(counts,[...Array(11).fill(2),0],'miss, duplicate or unoccluded hit at '+fps+' fps, suit '+suit)
  assert.equal(stats.sweepHits,22)
  assert(stats.sweepCuts>0&&stats.sweepCuts<=6)
  assert.equal(hits.length,stats.sweepHits+stats.sweepCuts)
  lo=Math.min(lo,probes);hi=Math.max(hi,probes);cases++
}
effects.reset()
update(.49,0,1/30)
assert.equal(effects.stats().sweep,1)
update(0,0,1/30,'idle')
assert(rods.every(r=>!r.visible))
update(.51,0,1/30)
assert.equal(effects.stats().sweep,2)
effects.reset()
assert(rods.every(r=>!r.visible))
assert.equal(effects.stats().sweep,0)
assert.equal(effects.stats().sweepHits+effects.stats().sweepCuts,0)
console.log('Sweep:',cases,'suit/frame rate pairs, 22 direct contacts each, occlusion and reset OK, traces per sweep',lo,hi)
