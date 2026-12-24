import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createCity} from '../src/city.js'
import {harbor} from '../src/harbor.js'

const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene),port=harbor(scene)
const down=new V(0,-1,0),far=new V(400,60,600),still=new V()
const street=(x,z)=>city.ray(new V(x,35,z),down,60)
const origin=city.bridges.length,clean=city.bridgeStats
const inspect=name=>scene.getObjectByName('Harbour district').children.filter(m=>m.name===name)
const slabs=()=>inspect('Fractured roadway')
const step=hz=>{city.update(1/hz,0);port.update(1/hz,far,still,false)}
let impacts=0,wet=0
scene.userData.onBridgeImpact=(p,span,water)=>{
  assert(span>0&&Number.isFinite(p.x+p.y+p.z))
  assert.equal(water,Math.abs(p.z)<72)
  assert.equal(p.y,water?-5.02:0)
  if(water)wet++
  impacts++
}
const reset=()=>{
  city.reset();port.reset()
  assert.equal(slabs().length,0)
  assert.equal(inspect('Torn bridge edge').length,0)
  assert.equal(inspect('Bridge impact').length,0)
  assert.equal(city.bridges.length,origin)
  assert.deepEqual(city.bridgeStats,clean)
  assert.equal(street(0,0).point.y,15)
  impacts=wet=0
}
assert.equal(street(0,0).point.y,15)
city.damage(new V(0,15,0),14,down)
assert(!street(0,0),'Released panel still occupies the deck')
reset()
const results=[]
for(const hz of [30,60,120]){
  const capture=new V(0,15,12)
  city.damage(capture,3.8,down)
  assert(city.bridgeStats.cracks===1&&city.bridgeStats.active===0)
  assert.equal(street(0,12).point.y,15)
  assert.equal(inspect('Bridge impact').length,1)
  city.damage(capture,11,down)
  assert.equal(city.bridgeStats.cuts,3)
  assert.equal(city.bridgeStats.cracks,0)
  assert.equal(city.bridgeStats.lips,2)
  assert.equal(slabs().length,9)
  assert.equal(city.bridgeStats.area,480)
  assert(!street(0,12)&&street(0,28))
  const center=slabs().find(m=>Math.abs(m.position.x)<4&&m.position.z>8&&m.position.z<16)
  const arr=center.geometry.attributes.position
  const zz=new Set()
  for(let i=0;i<arr.count;i++)zz.add(+arr.getZ(i).toFixed(2))
  assert(zz.size>16,'Flat box edge')
  const h=center.position.y
  let maxSpray=0,first=0
  for(let k=0;k<hz*5;k++){
    step(hz)
    if(k===hz*.5-1){
      assert(h-center.position.y>.8)
      assert(Math.abs(center.rotation.x)>.15)
      const hit=street(center.position.x,center.position.z)
      assert(hit?.bridgePart&&hit.point.y<15)
      assert(city.damage(hit.point,.7,new V(1,0,0))>0)
      assert.equal(wet,0)
      results.push([hz,center.position.y])
    }
    if(!first&&wet)first=(k+1)/hz
    maxSpray=Math.max(maxSpray,port.stats.spray)
  }
  assert(first>1&&first<2.1)
  assert(wet>=7&&maxSpray>60)
  assert.equal(slabs().length,0)
  assert.equal(city.bridgeStats.active,0)
  assert.equal(city.bridgeStats.land,0)
  assert.equal(inspect('Torn bridge edge').length,2)
  results.at(-1).push(first,maxSpray)
  reset()
  const p=new V(416,street(416,109).point.y,109)
  city.damage(p,7,down)
  for(let k=0;k<hz*5;k++)step(hz)
  assert(city.bridgeStats.rest>=6&&city.bridgeStats.active===0)
  assert(city.bridgeStats.land>0&&city.bridgeStats.marks>=3)
  assert.equal(city.bridgeStats.river,0)
  assert.equal(city.bridgeStats.marks,inspect('Bridge impact').length)
  assert(impacts>0&&wet===0)
  for(const s of slabs()){
    s.updateMatrixWorld(true)
    const v=new V(),a=s.geometry.attributes.position
    assert(s.userData.support.length<a.array.length*.8)
    let low=Infinity
    for(let i=0;i<a.count;i++)low=Math.min(low,v.fromBufferAttribute(a,i).applyMatrix4(s.matrixWorld).y)
    assert(Math.abs(low)<.025,'Suspended roadway or clipping through shore')
  }
  const settled=slabs()[0].position.clone()
  city.damage(settled,3,new V(1,0,0))
  assert(city.bridgeStats.active>0,'A second impact failed to move loose material')
  reset()
}
// A pylon has a delayed secondary failure of the supported deck. Its footings
// remain in the water and its upper truss moves sideways instead of blinking.
const tower=city.bridges.find(o=>o.x===10.8&&o.z===52)
const pos=i=>new V().fromArray(tower.parts[i].type.mesh.instanceMatrix.array,16*tower.parts[i].i+12)
const foot=pos(0),upper=pos(tower.cablesAt-4)
city.damage(new V(10.8,27,52),9,down)
assert.equal(city.bridgeStats.knocked,1)
assert(city.bridgeStats.cuts>1)
for(let k=0;k<36;k++)step(30)
assert.deepEqual(foot,pos(0))
assert(pos(tower.cablesAt-4).x>upper.x+4)
for(let k=0;k<240;k++)step(30)
assert(city.bridgeStats.river>0)
assert.equal(city.bridgeStats.active,0)
reset()
assert.deepEqual(pos(tower.cablesAt-4),upper)
// In a successive breach, both ends of a road island lose their load path.
city.damage(new V(0,15,12),11,down)
for(let i=0;i<13;i++)step(30)
assert(street(0,36))
city.damage(new V(10.8,27,52),9,down)
assert(!street(0,36))
for(let i=0;i<260;i++)step(30)
assert.equal(city.bridgeStats.active,0)
assert(pos(tower.cablesAt).y<0,'Severed backstay still projecting over bridge')
assert(city.bridgeStats.cuts>=7)
assert.equal(slabs().length,0)
reset()
assert(Math.max(...results.map(a=>a[1]))-Math.min(...results.map(a=>a[1]))<.05)
console.log('BRIDGE FALL OK',results)
