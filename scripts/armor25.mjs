import {strict as assert} from 'node:assert'
import {Box3,Scene,Triangle,Vector3} from 'three'
import {model19} from '../src/assets19.js'
import {armor25} from '../src/armor25.js'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'

const base=model19('titan'),parts=armor25()
assert.equal(armor25(),parts,'build the fittings once')
assert.equal(suits.length,27)
const bounds=new Map(),tracks=new Set(),details=new Set()
for(const {name,geometry} of base){
  const [joint,track]=name.split('__')
  if(!bounds.has(joint))bounds.set(joint,new Box3())
  bounds.get(joint).union(new Box3().setFromBufferAttribute(geometry.attributes.position))
  tracks.add(joint+'/'+track)
}
const lenses=[-1,1].map(s=>new Box3().setFromPoints([
  new Vector3(s*.021,.1036,-.18),new Vector3(s*.0596,.1257,-.1156)
]))
const t=new Triangle(),v=new Vector3()
for(const {name,material,geometry:g} of parts){
  const [joint,track,tier]=name.split('__')
  assert(tracks.has(joint+'/'+track),'no base assembly panel '+name)
  assert(tier==='1'||tier==='2','statues must use only the original geometry')
  assert(/^(?:[0-9]|1[01])$/.test(material))
  details.add(joint+'/'+track)
  const {position:p,normal:n}=g.attributes
  const limit=bounds.get(joint).clone().expandByScalar(joint==='guard'?.016:.012)
  assert.equal(p.count,n.count)
  for(let i=0;i<p.count;i++){
    assert(limit.containsPoint(v.fromBufferAttribute(p,i)),'outline '+name)
    assert(Math.abs(v.fromBufferAttribute(n,i).length()-1)<1e-5,'normal '+name)
  }
  const a=g.index.array
  for(let i=0;i<a.length;i+=3){
    t.setFromAttributeAndIndices(p,a[i],a[i+1],a[i+2])
    assert(t.getArea()>1e-12,'degenerate face '+name)
    if(joint==='head')for(const lens of lenses)assert(!lens.intersectsTriangle(t),'blocked visor')
  }
}
for(const id of ['head/fixed','spine/chest','spine/rear','guard/shoulder','arm/fixed',
  'elbow/wristBack','scoop/fixed','thigh/thigh','thigh/thighBack','knee/shin','knee/calf'])assert(details.has(id),id)

function count(items,level) {
  let total=0
  for(const {name,geometry} of items) {
    const [joint,,tier]=name.split('__')
    if(joint==='hatch'||level<(tier==='1'?2:tier==='2'?1:0))continue
    const copies=joint==='head'||joint.startsWith('collar')?1:2
    total+=copies*geometry.index.count/3
  }
  return total
}
const gameCost=count(parts,1),hangarCost=count(parts,2)
assert.equal(count(parts,0),0)
assert(gameCost>0&&gameCost<=2500)
assert(hangarCost>gameCost&&hangarCost<=3600)
const hero=createHero(new Scene())
const body=[hero.head,hero.spine,...hero.limbs.flatMap(l=>[l.arm,l.guard,l.elbow,l.thigh,l.knee])]
const shell=()=>body.map(j=>j.children.find(o=>o.material===hero.material&&o.visible).geometry)
function pose(suit,state) {
  hero.update(1,{suit,time:1,...state})
  let draws=0,triangles=0
  hero.root.traverseVisible(m=>{
    if(!m.isMesh||m.material!==hero.material)return
    const g=m.geometry
    assert(m.matrixWorld.elements.every(Number.isFinite))
    triangles+=Math.min(g.index.count,g.drawRange.count)/3
    draws++
  })
  return {draws,triangles}
}
const buffers=shell()
for(let i=0;i<suits.length;i++) {
  const far=pose(i,{showcase:true,statue:true})
  const game=pose(i,{fly:1,speed:91,boost:1})
  // The original flight fins also deploy during a bank.
  const bank=pose(i,{fly:1,speed:91,boost:1,bank:.35})
  assert(bank.draws>=game.draws)
  assert.deepEqual(pose(i,{fly:1,speed:91,boost:1}),game)
  const show=pose(i,{showcase:true})
  if(i===0) {
    assert.equal(far.triangles,count(base,0))
    assert.equal(far.draws,29)
  }
  assert.equal(game.draws,far.draws)
  assert.equal(show.draws,far.draws)
  assert.equal(game.triangles-far.triangles,count(base,1)-count(base,0)+gameCost)
  assert.equal(show.triangles-far.triangles,count(base,2)-count(base,0)+hangarCost)
  for(const l of hero.limbs){
    assert.deepEqual(l.palm.position.toArray(),[0,-.058,-.048])
    assert.deepEqual(l.sole.position.toArray(),[0,-.14,0])
  }
  pose(i,{showcase:true,assembly:.7})
  assert(hero.assembly.active)
  pose(i,{showcase:true,assembly:1.75})
  assert.deepEqual(pose(i,{showcase:true}),show)
  assert(!hero.assembly.active)
  shell().forEach((g,j)=>assert.equal(g,buffers[j],'swap allocated new geometry'))
}
console.log('ARMOR 25 OK',{suits:suits.length,tracks:details.size,gameCost,hangarCost,statueCost:0})

