import {strict as assert} from 'node:assert'
import {Scene,Box3,Vector3} from 'three'
import {createHero} from '../src/hero.js'
import {model19} from '../src/assets19.js'
import {suits} from '../src/suits.js'

const h=createHero(new Scene()),v=new Vector3()
const schedule={
  MantaHub:'spine',MantaSpar:'spine',MantaAileron:'spine',MantaFlap:'spine',
  CitadelRam:'elbow',CitadelGuard:'wrist',CitadelKnuckle:'knuckles',
  CometBaffle:'knee',CometTurbine:'knee',CometHeel:'boot'
}
const groups=model19('rig23')
assert.deepEqual(new Set(groups.map(g=>g.name)),new Set(Object.keys(schedule)))
const parts=()=>{
  const meshes=[]
  h.root.traverseVisible(m=>{if(m.userData.attachment23)meshes.push(m)})
  return meshes
}
const tags=name=>parts().filter(n=>n.userData.attachment23===name)
function pose(suit,state,frames=1){
  for(let f=0;f<frames;f++)h.update(1/60,{time:f/60,suit,...state})
}
function extent(list){
  const box=new Box3()
  for(const m of list){
    const p=m.geometry.getAttribute('position')
    for(let i=0;i<p.count;i++)box.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m.matrix))
  }
  return box
}
const span=()=>extent(parts()).getSize(v).x
for(let suit=0;suit<suits.length;suit++){
  pose(suit,{showcase:true,statue:true})
  const keys=Object.keys(schedule).filter(k=>k.startsWith(suits[suit].title))
  assert.equal(parts().length,keys.length*2,suits[suit].title)
  for(const name of keys){
    const pair=tags(name),joint=schedule[name]
    assert.equal(pair.length,2)
    assert.deepEqual(new Set(pair.map(m=>m.parent)),new Set(joint==='spine'?[h.spine]:h.limbs.map(l=>l[joint])))
    const prim=groups.filter(g=>g.name===name)
    assert(new Set(prim.map(g=>g.material)).size>=4)
    for(const mesh of pair){
      const g=mesh.geometry
      assert.equal(g.index.count,prim.reduce((a,x)=>a+x.geometry.index.count,0))
      assert(g.index.array.every(i=>i<g.attributes.position.count))
      for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
      assert(g.boundingSphere.radius>0)
    }
    const [a,b]=pair.map(o=>o.geometry.attributes.position)
    for(let j=0;j<a.count;j++){
      assert(Math.abs(a.getX(j)+b.getX(j))<1e-6)
      assert.equal(a.getY(j),b.getY(j));assert.equal(a.getZ(j),b.getZ(j))
    }
  }
  if(keys.length){
    const bind=parts().map(m=>m.position.clone())
    pose(suit,{showcase:true,assembly:suit===20?.23:.32})
    parts().forEach((m,j)=>assert(m.position.distanceTo(bind[j])>(suit===20?.075:.18),m.userData.attachment23+' missing lift'))
    pose(suit,{showcase:true,statue:true})
    parts().forEach((m,j)=>assert(m.position.distanceTo(bind[j])<1e-5))
  }
}
pose(18,{showcase:true,statue:true})
const folded=span()
pose(18,{showcase:true,inspection:1})
const staged=span()
pose(18,{fly:1,speed:0},60)
const hover=span()
pose(18,{fly:1,speed:47},60)
const open=span()
assert(folded<.89&&staged>folded+.2&&hover>staged&&open>2.42)
pose(18,{fly:1,speed:133,bank:.8,boost:1},44)
const boost=span()
assert(boost>2&&boost<open)
const [l,r]=tags('MantaFlap')
assert(Math.abs(l.rotation.x-r.rotation.x)>.08)
pose(18,{grounded:true},80)
assert(Math.abs(span()-folded)<.01)
pose(19,{grounded:true})
const ram=extent(tags('CitadelRam')).getSize(new Vector3())
assert(ram.x>.32&&ram.z>.25&&ram.y>.30)
const rest=tags('CitadelRam')[0].position.y
pose(19,{action:'punch',phase:.58,grounded:true},12)
assert(tags('CitadelRam')[0].position.y<rest-.01)
pose(20,{grounded:true})
const heel=extent(tags('CometHeel'))
assert(heel.min.y>-.14)
for(const [i,turbine] of tags('CometTurbine').entries()){
  const limb=h.limbs.find(l=>l.knee===turbine.parent)
  const tip=extent([turbine])
  assert(Math.abs(tip.min.y+.370)<1e-5&&tip.max.x*limb.s>0)
}
pose(20,{fly:1,boost:1,speed:174},35)
assert(tags('CometTurbine').every(t=>t.position.y<-.02&&t.position.z>.007))
for(const m of tags('CometTurbine')){
  const nozzle=m.getObjectByName('Comet afterburner')
  assert(nozzle?.visible)
  assert.equal(nozzle.parent,m)
  assert(Math.abs(Math.abs(nozzle.position.x)-.094)<1e-5&&Math.abs(nozzle.position.y+.370)<1e-5&&Math.abs(nozzle.position.z-.058)<1e-5)
  const plume=nozzle.children[0]
  assert(plume.visible&&plume.children[0].material.name==='Comet turbine plume')
  assert(new Vector3(0,-1,0).transformDirection(plume.matrixWorld).dot(new Vector3(0,-1,0).transformDirection(m.matrixWorld))>.999)
}
pose(20,{grounded:true})
assert(tags('CometTurbine').every(m=>!m.getObjectByName('Comet afterburner').visible))
pose(0,{showcase:true})
assert.equal(parts().length,0)
console.log('FORGE23 OK', {folded,staged,hover,open,boost,ram:ram.toArray()})
