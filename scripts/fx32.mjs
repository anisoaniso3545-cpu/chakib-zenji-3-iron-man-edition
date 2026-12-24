// CPU-side regressions for pooled FX. Rendering/driver checks belong to the game smoke run.
import assert from 'node:assert/strict'
import * as T from 'three'
import {showParticle} from '../src/fx32.js'
import {effects} from '../src/effects.js'
import {specials} from '../src/specials.js'
import {suits} from '../src/suits.js'

const V=T.Vector3,scene=new T.Scene(),camera=new T.PerspectiveCamera()
const target=new V(-1,5,-27),heading=new V(0,0,-1),normal=new V(0,0,1)
camera.position.set(0,2,4)
function node(x,y){
  const n=new T.Object3D()
  n.position.set(x,y,0)
  return n
}
const hero={palms:[node(-.87,1.61),node(.87,1.61)],feet:[node(-.2,.03),node(.2,.03)],
  shoulders:[node(-.45,1.65),node(.45,1.65)],chest:node(0,1.42)}
// Only the two baked radial masks require a canvas.
globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})}
const fx=effects(scene,hero)
delete globalThis.document
const hits=[]
const skills=specials({scene,hero,fx,sound:{combat(){}},
  assist:()=>null,hit:h=>hits.push([h.type,h.damage,h.radius]),
  trace:(a,d,length)=>length<11?null:{point:a.clone().addScaledVector(d,11),distance:11,normal}})
const lookup=name=>scene.getObjectByName(name)
const collect=()=>{const out=[];scene.traverse(o=>out.push(o));return out}
const pool=collect(),dt=1/60
const pulse=lookup('Pulse 0'),glows=lookup('Impact glows')
const arc=lookup('Core induction'),core=lookup('Core beam')
const fire=lookup('Fire jet eddies'),vapor=lookup('Salvo wakes'),fan=lookup('Sweep afterimage')
function endpoints(mesh,a,b){
  assert(mesh.visible)
  const half=new V(0,.5*mesh.scale.y,0).applyQuaternion(mesh.quaternion)
  assert(mesh.position.clone().sub(half).distanceTo(a)<1e-6)
  assert(mesh.position.clone().add(half).distanceTo(b)<1e-6)
}
for(const [i,kit] of suits.entries()){
  fx.tint(i?kit.color:null,kit)
  fx.laserTo(target)
  for(const [j,hand] of hero.palms.entries()){
    const beam=lookup('Palm beam '+j),u=beam.material.uniforms
    endpoints(beam,hand.position,target)
    assert.equal(u.ink.value.getHex(),i?kit.color:0xff401e)
    assert.equal(u.drive.value.x,2.9/kit.jet[1])
    assert.equal(u.flow.value.w,-1)
  }
  fx.laserTo(hero.palms[0].position)
  assert(!lookup('Palm beam 0').visible)
  fx.laserTo(null)
  assert(!lookup('Palm beam 1').visible)
  for(let k=0;k<10;k++)fx.shot(hero.palms[0].position,target,false)
  fx.update(dt,camera,0)
  endpoints(pulse,hero.palms[0].position,target)
  assert.equal(pulse.material.uniforms.ink.value.getHex(),i?kit.color:0x25d6ff)
  assert.equal(pulse.material.uniforms.flow.value.w,0)
  fx.update(dt,camera,0)
  assert(pulse.material.uniforms.flow.value.w>0)
  for(let k=0;k<10;k++)fx.update(dt,camera,0)
  assert(!pulse.visible)
  fx.clear()
}
let time=0
function frame(action='',phase=0){
  skills.update(dt,{action,phase,camera,heading,kit:suits[2],time:time+=dt})
  fx.update(dt,camera,1)
}
const qualityProfiles={}
for(const quality of ['ultra','high','medium','low']){
  skills.reset();fx.clear();hits.length=0
  fx.quality(quality)
  const samples=Array.from({length:12},(_,i)=>i).filter(i=>showParticle(i,fx.detail))
  assert(Math.abs(samples.filter(i=>i%2).length-samples.length*.5)<=.5)
  const low=quality==='low'
  frame('chest',.23)
  assert(arc.visible&&!core.visible)
  assert.equal(arc.material.uniforms.release.value,0)
  frame('chest',.51)
  assert(arc.visible&&core.visible)
  assert(arc.material.uniforms.release.value>=1)
  assert.equal(core.material.uniforms.ink.value.getHex(),suits[2].color)
  assert(Math.abs(core.scale.y-11)<1e-6)
  assert.equal(skills.stats().chest,1)
  frame('salvo',.75)
  assert(!arc.visible&&!core.visible)
  assert.equal(skills.stats().active,6)
  frame('salvo',.76)
  assert.equal(vapor.visible,!low)
  if(!low)assert.equal(vapor.geometry.drawRange.count,6*6)
  for(let j=0;j<90;j++)frame()
  assert.equal(skills.stats().active,0)
  assert(!vapor.visible&&!lookup('Salvo jet 0').visible)
  frame('sweep',.37)
  hero.palms[0].position.z-=.16
  hero.palms[1].position.z+=.16
  frame('sweep',.39)
  hero.palms[0].position.z+=.16
  hero.palms[1].position.z-=.16
  assert.equal(fan.visible,!low)
  assert(lookup('Sweep 0').visible)
  for(let j=0;j<24;j++)frame('flame',.2+j/60)
  assert(!fan.visible&&!lookup('Sweep 0').visible)
  assert(fire.visible&&lookup('Fire jet 0').visible)
  fire.onBeforeRender({getRenderTarget:()=>({height:720})})
  assert.equal(fire.material.uniforms.scale.value,360)
  fire.onBeforeRender({getRenderTarget:()=>null,getDrawingBufferSize:s=>s.set(1600,900)})
  assert.equal(fire.material.uniforms.scale.value,450)
  for(const foot of hero.feet)foot.position.z-=1.7
  frame()
  assert.equal(lookup('Boost wake').visible,!low)
  assert(!lookup('Fire jet 0').visible&&fire.visible)
  for(let j=0;j<55;j++){fx.wave(target,9);fx.hit(target,normal);fx.flash(target,0xffffff,1,.1)}
  frame()
  assert.equal(glows.geometry.instanceCount,128)
  const smoke=pool.filter(o=>o.isSprite&&o.visible).length
  assert.equal(pool.filter(o=>o.name==='Pressure front'&&o.visible).length,3)
  qualityProfiles[quality]={smoke,embers:fire.geometry.drawRange.count}
  for(let j=0;j<120;j++)frame()
  assert(!fire.visible&&!glows.visible)
  assert.deepEqual(hits.map(h=>h[0]),['chest',...Array(6).fill('salvo'),'sweep','sweep',...Array(4).fill('flame')])
  if(quality==='ultra')qualityProfiles.hits=hits.slice()
  else assert.deepEqual(hits,qualityProfiles.hits)
  frame('chest',.65);frame('salvo',.77);frame('flame',.2)
  skills.reset();fx.clear()
  assert(pool.every(o=>!o.material||!o.visible))
  assert.deepEqual(collect().map(o=>o.id),pool.map(o=>o.id))
  for(const obj of pool){
    const attrs=obj.geometry?.attributes??{}
    for(const a of Object.values(attrs))assert(a.array.every(Number.isFinite),obj.name)
  }
}
delete qualityProfiles.hits
assert(qualityProfiles.low.smoke<qualityProfiles.medium.smoke)
assert(qualityProfiles.medium.smoke<qualityProfiles.high.smoke)
assert(qualityProfiles.high.smoke<qualityProfiles.ultra.smoke)
assert(qualityProfiles.low.embers<qualityProfiles.medium.embers)
assert(qualityProfiles.medium.embers<qualityProfiles.high.embers)
assert(qualityProfiles.high.embers<qualityProfiles.ultra.embers)
console.log('FX pools, palm alignment, skill timing, collision parity and LOD OK',suits.length,qualityProfiles)
