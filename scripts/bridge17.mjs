import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createCity} from '../src/city.js'
import {harbor} from '../src/harbor.js'

const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene),port=harbor(scene)
const down=new V(0,-1,0),far=new V(400,60,600),still=new V()
const district=scene.getObjectByName('Harbour district')
const slabs=()=>district.children.filter(m=>m.name==='Fractured roadway')
const foam=scene.getObjectByName('Bridge impact foam')
const anchors=scene.getObjectByName('Pylon footing anchors')
const baseline=city.bridgeStats
const types=new Map()
for(const o of city.bridges)for(const {type} of o.parts)types.set(type,(types.get(type)||0)+1)
for(const [type,slots] of types){
  assert.equal(type.mesh.count,slots,'Bridge ranges must not include unrelated street furniture')
}
const clearRanges=()=>{for(const t of types.keys())t.mesh.instanceMatrix.clearUpdateRanges()}
const step=hz=>{city.update(1/hz,0);port.update(1/hz,far,still,false)}
function reset(){
  city.reset();port.reset()
  assert.deepEqual(city.bridgeStats,baseline)
  assert.equal(foam.count,0)
  assert.equal(slabs().length,0)
  for(const t of types.keys()){
    const buffer=t.mesh.instanceMatrix
    assert.deepEqual(buffer.array,t.base)
    assert.deepEqual(buffer.updateRanges,[{start:0,count:t.base.length}])
  }
  clearRanges()
}

const results=[]
let initial
for(const hz of [30,60,120]){
  city.damage(new V(0,14,0),21,down)
  const before=slabs()
  assert.equal(before.length,18)
  assert.equal(city.bridgeStats.splits,0)
  // Repeated bays and repeated play sessions reuse the same cut geometry.
  const geos=new Set(before.map(m=>m.geometry))
  assert(geos.size<=6)
  if(initial)assert.deepEqual([...geos].map(g=>g.id),initial)
  initial=[...geos].map(g=>g.id)
  for(const m of before){
    assert.equal(m.material,anchors.material)
    assert(m.material.map&&m.material.map===scene.userData.concreteMap)
    assert.equal(m.geometry.attributes.uv.count,m.geometry.attributes.position.count)
    assert(m.geometry.attributes.normal.normalized&&m.geometry.attributes.color.normalized)
    assert(m.geometry.attributes.normal.array instanceof Int8Array)
  }
  let firstWet=0,peakFoam=0,peakUpload=0,peakBodies=0
  for(let f=1;f<=hz*6;f++){
    step(hz)
    let bytes=0
    for(const t of types.keys()){
      const a=t.mesh.instanceMatrix
      assert(a.updateRanges.length<=1)
      if(!a.updateRanges.length)continue
      const {start,count}=a.updateRanges[0]
      assert(start>=0&&count>0&&start+count<=a.array.length)
      bytes+=count*a.array.BYTES_PER_ELEMENT
    }
    clearRanges()
    peakUpload=Math.max(peakUpload,bytes)
    const s=city.bridgeStats
    peakBodies=Math.max(peakBodies,s.active)
    if(s.river&&!firstWet)firstWet=f/hz
    if(foam.count){
      assert(s.river>0,'A wave appeared before water contact')
      assert(foam.count<=24&&foam.visible)
      peakFoam=Math.max(peakFoam,foam.count)
      for(let j=0;j<foam.count;j++){
        const a=foam.instanceMatrix.array
        assert(Math.abs(a[16*j+13]+5.02)<.12&&Math.abs(a[16*j+14])<72)
      }
    }
    if(f===hz*1.2){
      assert(s.splits>10&&s.girders>=4)
      assert(slabs().length>before.length)
      assert(before.every(m=>!m.parent))
      assert.equal(s.area,960,'Secondary fractures were charged as extra floor area')
    }
  }
  assert(peakUpload<96*1024,'A local collapse retransmitted a whole city buffer')
  assert(peakFoam>=4&&firstWet>1&&firstWet<2.1)
  assert(peakBodies<=152&&peakBodies>before.length*2)
  assert.equal(foam.count,0)
  assert.equal(city.bridgeStats.active,0)
  assert.equal(city.bridgeStats.rest,0)
  assert.equal(city.bridgeStats.land,0)
  results.push({hz,firstWet,peakFoam,peakUpload,peakBodies})
  reset()
}
assert(Math.max(...results.map(s=>s.firstWet))-Math.min(...results.map(s=>s.firstWet))<.06)

// Dry road pieces persist, shrink on staggered schedules, then release all
// their meshes and attached rails. Reload restores the exact original slots.
const dry=city.bridges.find(s=>s.slope!=null&&s.x===416&&Math.abs(s.z-109)<3)
let impacts=0
scene.userData.onFloorImpact=(p,width,dir,small,bridge)=>{
  assert(bridge&&small&&width>0&&Number.isFinite(dir.x))
  impacts++
}
city.damage(new V(dry.x,dry.y+1,dry.z),9,down)
for(let f=0;f<6*30;f++)step(30)
const pile=slabs()
assert(impacts>1&&pile.length>4&&city.bridgeStats.rest>=pile.length)
assert.equal(city.bridgeStats.river,0)
const [piece]=pile
for(let f=0;f<10*30;f++)step(30)
assert(pile.every(m=>m.parent===district&&m.scale.x===1))
let partial=false,stagger=false
for(let f=0;f<17*30;f++){
  step(30)
  const visible=pile.filter(m=>m.parent===district)
  if(visible.some(m=>m.scale.x>0&&m.scale.x<1))partial=true
  if(visible.length&&visible.length<pile.length)stagger=true
}
assert(partial&&stagger)
assert(!piece.parent&&!slabs().length&&!city.bridgeStats.rest&&!city.bridgeStats.active)
for(const {type,i} of dry.parts){
  const matrix=type.mesh.instanceMatrix.array
  assert.equal(matrix[i*16],0)
  assert.equal(matrix[i*16+5],0)
  assert.equal(matrix[i*16+10],0)
}
reset()

// Simultaneous hits on all three bridges stay bounded, and a reset followed
// immediately by a new hit still uploads pristine, untouched sections.
for(const x of [-416,0,416])city.damage(new V(x,14,0),62,down)
for(let i=0;i<240;i++){
  step(30)
  const s=city.bridgeStats
  assert(s.active<=152&&s.rest<=62&&s.foam<=24)
}
assert.equal(city.bridgeStats.active,0)
city.reset()
city.damage(new V(0,14,0),8,down)
for(const t of types.keys())assert.deepEqual(t.mesh.instanceMatrix.updateRanges,[{start:0,count:t.base.length}])
reset()
console.log('BRIDGE 17 OK',results,'bank',pile.length,'plates cleared')
