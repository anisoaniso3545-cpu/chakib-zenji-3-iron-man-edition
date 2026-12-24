import assert from 'node:assert/strict'
import * as T from 'three'
import {createHero} from '../src/hero.js'
import {suits,finishes} from '../src/suits.js'

assert.equal(suits.length,27)
assert.equal(finishes.length,suits.length)
for(const kit of suits){
  assert(kit.title&&kit.spec)
  assert(kit.jet.length===3&&kit.jet.every(v=>Number.isFinite(v)&&v>0),kit.title+' drive signature')
  assert([kit.cruise,kit.boost,kit.damage,kit.charge].every(v=>Number.isFinite(v)&&v>0)&&kit.boost>kit.cruise,kit.title+' flight tuning')
}
for(const field of ['title','color','jet'])assert.equal(new Set(suits.map(s=>String(s[field]))).size,suits.length)
assert(finishes.every(p=>p.length===12&&p.every(Number.isInteger)))
const rig=createHero(new T.Scene())
const flight=new Set(),release=new Set(),silhouettes=new Set()
const sample=()=>rig.limbs.flatMap(l=>[l.arm.rotation.x,l.elbow.rotation.x,l.arm.rotation.z,l.knee.rotation.x,l.wrist.rotation.y,l.wrist.rotation.z])
const run=(suit,params,n)=>{
  const frames=[]
  for(let i=0;i<n;i++){
    rig.update(1/60,{time:i/60,suit,...params,phase:i/n})
    frames.push(...sample())
  }
  assert(frames.every(Number.isFinite))
  return frames.map(n=>n.toFixed(5)).join(',')
}
const variants=new Map(['punch','cross','uppercut','kick','parry','beam','salvo','flame','chest','sweep'].map(action=>[action,new Set()]))
const flash=()=>rig.palms.map(p=>p.children.some(m=>m.visible&&m.material?.name==='Drive ribbons'))
let maxTriangles=0
for(let suit=0;suit<suits.length;suit++){
  rig.setSuit(suit)
  run(suit,{showcase:true,statue:true},1)
  let count=0
  const shape=[]
  rig.root.traverseVisible(o=>{
    if(!o.isMesh)return
    assert(!o.material.transparent,'jet visible on a mannequin')
    if(!o.material.name.startsWith('SteelGear'))return
    assert.equal(o.material.name,'SteelGear'+suit)
    const g=o.geometry
    assert(g.getAttribute('position').count===g.getAttribute('color').count)
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
    assert(g.index.array.every(v=>v<g.attributes.position.count))
    count+=g.index.count/3
    shape.push(g.index.count,g.boundingSphere.radius.toFixed(4))
  })
  maxTriangles=Math.max(maxTriangles,count)
  silhouettes.add(shape.join(','))
  flight.add(run(suit,{fly:1,boost:.8,speed:41},43))
  let exhaust=0
  rig.root.traverseVisible(m=>{if(m.material?.name==='Ion plume')exhaust++})
  assert.equal(exhaust,4)
  run(suit,{showcase:true,statue:true},1)
  release.add(run(suit,{fly:0,grounded:true,fire:1,action:'pulse',hand:0},23))
  let charge=0
  rig.root.traverseVisible(m=>{if(m.material?.name==='Drive ribbons')charge++})
  assert.equal(charge,1)
  for(const [action,variations] of variants){
    run(suit,{showcase:true,statue:true},1)
    variations.add(run(suit,{action,grounded:true,fire:action==='beam'?1:0},36))
  }
  for(const [action,side] of [['punch',1],['cross',0],['uppercut',1],['pulse',null]])for(const hand of [0,1]){
    run(suit,{showcase:true,statue:true},1)
    rig.update(1/60,{time:.2,suit,action,phase:.48,grounded:true,hand})
    const index=side??hand
    assert.deepEqual(flash(),[index===0,index===1],suits[suit].title+' '+action+' after hand '+hand)
    if(action==='punch'||action==='cross'){
      const depth=rig.palms.map(p=>-p.getWorldPosition(new T.Vector3()).z)
      assert(depth[index]>depth[1-index]+.1,suits[suit].title+' '+action+' leads with the wrong arm')
    }
  }
  rig.root.clone(true)
}
for(const [action,variations] of variants)assert.equal(variations.size,suits.length,action+' suit trajectories')
for(const set of [silhouettes,flight,release])assert.equal(set.size,suits.length)
console.log('SUITS OK', {silhouettes:silhouettes.size,flight:flight.size,release:release.size,maxTriangles,attacks:variants.size})
