import {strict as assert} from 'node:assert'
import * as T from 'three'
import {createCity} from '../src/city.js'
import {createCrowd} from '../src/pedestrians.js'

// Stub only the painting operations. Block placement and coordinate queries use
// the production city so a change of footprint or bank width breaks this test.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData(){return {data:[]}}},{get:(target,k)=>target[k]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new T.Scene(),city=createCity(scene),crowd=createCrowd(scene,city)
delete globalThis.document
const start=new T.Vector3(0,0,320),targets=[start,new T.Vector3(22,4,280),new T.Vector3(32,4,248)]
const root=scene.getObjectByName('Pedestrians')
const coats=root.getObjectByName('Coats')
function positions(batch=coats){
  const arr=batch.instanceMatrix.array
  return Array.from({length:batch.count},(_,i)=>new T.Vector3().fromArray(arr,i*16+12))
}
function frame(dt,p=start){
  crowd.update(dt,p,city.ground)
  const stats=crowd.stats()
  assert.equal(stats.visible,coats.count)
  for(const node of root.children){
    assert(node.count<=node.instanceMatrix.count,node.name+' capacity')
    assert(node.instanceMatrix.array.subarray(0,node.count*16).every(Number.isFinite),node.name+' matrices')
    assert(node.instanceColor.array.subarray(0,node.count*3).every(Number.isFinite),node.name+' colours')
  }
  return stats
}
function streets(){
  const list=positions()
  for(const v of list){
    assert.equal(city.ground(v.x,v.z),0,'pedestrian entered water')
    for(const lot of city.lots){
      assert(Math.abs(v.x-lot.x)>lot.w/2+.18||Math.abs(v.z-lot.z)>lot.d/2+.18,'entered building '+lot.id)
    }
  }
}
function centreDistance(p,t){return Math.hypot(p.x-t.x,p.z-t.z)}
console.log('First junction',frame(0))
const initial=positions()
streets()
assert(initial.length>35&&crowd.stats().running===0)
assert.equal(crowd.alarm(new T.Vector3(0,200,320),24),0)
for(const [i,t] of targets.entries()){
  crowd.reset()
  frame(0)
  assert.deepEqual(initial,positions())
  const n=crowd.alarm(t,[23,47,63][i])
  assert(n>0)
  for(let k=0;k<60;k++)crowd.update(1/60,start,city.ground)
  const alarmed=frame(.01)
  assert.equal(alarmed.alerted,n)
  assert.equal(alarmed.running,n)
  const now=positions()
  // On the side of a block, fleeing along the curb can be almost tangent
  // to the blast. Measure both travel distance and change of distance to it.
  const moved=initial.filter((p,j)=>centreDistance(now[j],p)>2)
  const away=initial.filter((p,j)=>centreDistance(now[j],p)>2&&centreDistance(now[j],t)>centreDistance(p,t))
  console.log('Event',t.toArray(),{alarmed,fast:moved.length,away:away.length})
  assert.equal(moved.length,n)
  assert.equal(away.length,n)
  streets()
  for(let k=0;k<12;k++)crowd.alarm(t,52)
  for(let k=0;k<300;k++){
    crowd.update(1/25,start,city.ground)
    if(k%28===0)streets()
  }
  assert.equal(crowd.stats().running,0)
  assert.equal(crowd.stats().alerted,0)
}
// Read the actual joints from the instance data. The same pedestrian starts
// on the near curb, looking towards the event and turning away from it.
function reaction(x,radius,hz,repeated=false){
  crowd.reset()
  frame(0)
  const point=new T.Vector3(x,0,320)
  const nearest=(batch,origin)=>positions(root.getObjectByName(batch)).reduce((a,b)=>
    a.distanceToSquared(origin)<b.distanceToSquared(origin)?a:b)
  let prev=new T.Vector3(13.3,1,318)
  const poses={}
  if(radius)assert(crowd.alarm(point,radius)>0)
  for(let f=1;f<=hz;f++){
    if(repeated)crowd.alarm(point,radius)
    crowd.update(1/hz,start,city.ground)
    const ticks=20*f/hz
    if(!Number.isInteger(ticks))continue
    const hips=positions()
    const hip=hips.reduce((a,b)=>a.distanceToSquared(prev)<b.distanceToSquared(prev)?a:b)
    assert(hip.distanceTo(prev)<.42)
    prev=hip
    const head=nearest('Faces',hip),arm=nearest('Sleeves',head)
    const trunk=new T.Matrix4()
    coats.getMatrixAt(hips.indexOf(hip),trunk)
    trunk.invert()
    const acrossBrow=positions(root.getObjectByName('Facial details and accessories')).some(v=>{
      v.applyMatrix4(trunk)
      return Math.abs(v.x)<.09&&v.y>.685&&v.y<.82&&v.z>.16&&v.z<.26
    })
    poses[ticks]={head:head.y,hip:hip.y,arm:head.distanceTo(arm),acrossBrow,z:hip.z}
  }
  return poses
}
const walking=reaction(8,0,60),edge=reaction(-6,22,60),weak=reaction(8,6,60)
for(const hz of [20,60]){
  const near=reaction(8,22,hz)
  assert(Math.abs(near[1].head-walking[1].head)<.005,'no flinch before the reaction delay')
  assert(near[3].head+.06<edge[3].head&&near[3].head+.06<weak[3].head,'response to distance and force')
  assert(near[7].hip<near[1].hip-.14&&near[7].head<near[1].head-.2,'duck under fragments')
  assert(near[7].acrossBrow&&near[11].acrossBrow&&near[11].arm<.24,'forearm guards face through first strides')
  assert(!near[19].acrossBrow&&near[19].arm>.3&&near[19].z<315,'release to running swing')
}
const sustained=reaction(8,22,60,true)
assert(sustained[7].acrossBrow&&!sustained[19].acrossBrow&&sustained[19].z<315,'damage ticks do not reset the flinch')

// Several new alarms interrupt evacuations, including U-turns just as two
// pedestrians are abreast. Check the actual horizontal torso separation.
crowd.reset()
frame(0)
let clearance=Infinity
for(let f=0;f<42*20;f++){
  if(f%19===0)crowd.alarm(new T.Vector3(f*131%219-107,0,320+f*173%199-100),68)
  crowd.update(.05,start,city.ground)
  const list=positions()
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j]
    if(Math.abs(a.x-b.x)<1)clearance=Math.min(clearance,centreDistance(a,b))
  }
  if(f%61===0)streets()
}
assert(clearance>.53,'pedestrians overlapped during a reversal')
console.log('Cover, escape, sustained alarm and turning checks passed. Minimum spacing',clearance.toFixed(3),'m')
crowd.reset()
let fewest=Infinity,most=0
for(let x=-780;x<820;x+=104)for(let z=144;z<819;z+=104)for(const sign of [-1,1]){
  const n=frame(1/30,new T.Vector3(x,0,z*sign)).visible
  fewest=Math.min(fewest,n)
  most=Math.max(most,n)
  assert(n>0);streets()
}
console.log('Visible at block centres',{fewest,most})
assert.equal(frame(.1,new T.Vector3(0,180,320)).visible,0)
crowd.reset()
frame(0)
assert.deepEqual(initial,positions())
const begin=performance.now()
for(let i=0;i<600;i++)crowd.update(1/60,start,city.ground)
const elapsed=performance.now()-begin
const triangles=root.children.reduce((sum,node)=>sum+node.geometry.index.count/3*node.count,0)
assert(root.children.length<=11,'draw call budget')
console.log('Frame cost',(elapsed/600).toFixed(2),'ms',triangles,'triangles in',root.children.length,'batches')
console.log('CROWD OK')
