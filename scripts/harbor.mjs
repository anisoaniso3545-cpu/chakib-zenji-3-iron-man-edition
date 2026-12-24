import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V,Matrix4} from 'three'
import {harbor} from '../src/harbor.js'

const world=new Scene(),port=harbor(world)
const empty=new V(),home=new V(125,40,0),down=new V(0,-1,0),idle=port.stats
const meshSnapshot=()=>world.children.map(m=>[m.geometry.uuid,m.material.uuid,m.instanceMatrix])
const original=meshSnapshot()
function tick(n,dt=1/30,p=home,v=empty,air=false){
  for(let i=0;i<n;i++)port.update(dt,p,v,air)
}
function hit(x,y,z,dx,dy,dz,maxDistance=40,radius=0){
  return port.ray(new V(x,y,z),new V(dx,dy,dz).normalize(),maxDistance,radius)
}
function inspect(){
  for(const mesh of world.children){
    assert(mesh.count<=mesh.instanceMatrix.count)
    assert(mesh.instanceMatrix.array.every(Number.isFinite),mesh.name+' matrix')
    if(mesh.instanceColor)assert(mesh.instanceColor.array.every(Number.isFinite),mesh.name+' colors')
  }
}
function matrices(mesh){
  return Array.from({length:mesh.count},(_,i)=>{
    const m=new Matrix4()
    mesh.getMatrixAt(i,m)
    return new V().setFromMatrixPosition(m)
  })
}
assert.equal(idle.fleet.length,8)
assert.equal(idle.wakes,8)
assert.equal(idle.spray,0)
assert(world.children.length<=10)
const triangles=world.children.reduce((n,m)=>n+m.count*(m.geometry.index?.count||m.geometry.getAttribute('position').count)/3,0)
assert(triangles<17000)
inspect()

// All ferries can be reached from both banks and the air. Expanded
// volumes move the point of contact toward the approaching pilot.
for(const boat of idle.fleet){
  for(const s of [-1,1]){
    const q=[boat.x,-2.5,boat.z+s*22,0,0,-s]
    const center=hit(...q)
    assert(center.vessel&&center.id===boat.id)
    assert(center.distance>19&&center.distance<20.5)
    assert(center.normal.z*s>.98)
    assert(!hit(...q,center.distance-.01))
    const shell=hit(...q,22,.38)
    assert(Math.abs(center.distance-shell.distance-.38)<.003)
  }
  const roof=hit(boat.x+2*Math.sign(boat.speed),15,boat.z,0,-1,0)
  assert(roof.normal.y>.98&&roof.point.y>.32&&roof.point.y<.94)
  assert(!hit(boat.x,6,boat.z,0,0,-1))
}
assert(!hit(-895,-2.4,0,1,0,0,1790,2.4))
assert(!hit(200,-3,44,-1,0,0,1790))
assert.equal(port.damage(new V(-200,31,-12),12,down),0)

// Travel through both full routes past the three bridges and across
// the off-camera seam. Neither lane crosses a tower or the gate line.
let wraps=0,previous=idle.fleet
for(let i=0;i<2700;i++){
  tick(1,.1)
  const {fleet}=port.stats
  for(const [j,ship] of fleet.entries()){
    if(Math.abs(ship.x-previous[j].x)>1000)wraps++
    const abs=Math.abs(ship.z)
    assert(abs>9&&abs<42)
    assert(Math.abs(ship.x)<=1050.001)
    for(let k=j+1;k<fleet.length;k++){
      const other=fleet[k]
      assert(Math.abs(ship.x-other.x)>30||Math.abs(ship.z-other.z)>16)
    }
  }
  previous=fleet
}
assert.equal(wraps,8)
port.reset();assert.deepEqual(port.stats,idle)
const stop=new V(48,-3.1,-17)
tick(142,1/30,stop,empty,true)
const passed=port.stats.fleet[0]
assert(Math.abs(passed.x-stop.x)<1&&Math.abs(passed.z-stop.z)>7)
assert(!port.ray(stop.clone().add(new V(0,20,0)),down,32))

// The first hit removes the wheelhouse. Repeated hits shed the
// passenger deck and then break the hull, which floats before sinking.
// Check the roof surface clears the cabin even without a second hit.
port.reset()
const roofHit=hit(86,7,-17,0,-1,0)
assert.equal(port.damage(roofHit.point,3.88,down),1)
const top=world.getObjectByName('Water taxi wheelhouse'),matrix=new Matrix4(),sample=new V()
for(let i=0;i<42;i++){
  tick(1)
  top.getMatrixAt(0,matrix)
  const {x,z}=port.stats.fleet[0]
  const points=top.geometry.getAttribute('position')
  for(let j=0;j<points.count;j++){
    sample.fromBufferAttribute(points,j).applyMatrix4(matrix)
    if(Math.abs(sample.x-x)<6.8&&Math.abs(sample.z-z)<2.35)
      assert(sample.y> -1.42,'detached canopy has crossed the intact seating deck')
  }
}
port.reset()
let fragments=0
for(let i=0;i<3;i++){
  const ship=port.stats.fleet[0]
  const picked=hit(ship.x+2*Math.sign(ship.speed),7,ship.z,0,-1,0)
  assert(picked)
  assert.equal(port.damage(picked.point,3.88,down),1)
  tick(5)
  const {fleet,broken,spray}=port.stats
  assert.equal(fleet[0].hp,2-i)
  assert.equal(fleet[0].visible,4)
  assert.equal(broken,[1,2,4][i])
  assert(spray>0)
  fragments=broken
  assert(fleet.slice(1).every(o=>o.hp===3))
  inspect()
}
const lost=port.stats.fleet[0]
assert(!hit(lost.x,7,lost.z,0,-1,0))
assert.equal(port.damage(new V(lost.x,0,lost.z),12,down),0)
tick(30)
const stern=matrices(world.getObjectByName('Water taxi stern'))[0]
const bow=matrices(world.getObjectByName('Water taxi bow'))[0]
assert(stern.distanceTo(bow)>14)
tick(350)
assert.equal(port.stats.fleet[0].visible,0)
assert.equal(port.stats.wakes,7)
assert.equal(port.stats.spray,0)
inspect()
port.reset()
assert.deepEqual(port.stats,idle)
assert.equal(port.damage(new V(86,-3,-17),12,down),1)
assert.equal(port.stats.fleet[0].hp,0)

// Spray is limited to open water and fades out on its own. Paired
// streams leave the center clear at representative playback rates.
const samples=[]
for(const hz of [20,30,60,120]){
  port.reset()
  const origin=new V(144,-2.8,-7),v=new V(-92,0,0)
  for(let i=0;i<hz;i++){
    origin.addScaledVector(v,1/hz)
    port.update(1/hz,origin,v,true)
  }
  const m=world.getObjectByName('Jet spray')
  samples.push(m.count)
  const centers=matrices(m)
  assert(centers.some(q=>q.z>origin.z+.4)&&centers.some(q=>q.z<origin.z-.4))
  assert(m.count>60&&m.count<=480)
  inspect()
  tick(2*hz,1/hz,new V(21,8,7),v,true)
  assert(!port.stats.spray)
  tick(hz,1/hz,new V(12,.1,203),v,true)
  assert(!port.stats.spray)
  tick(hz,1/hz,new V(12,1,1),v,false)
  assert(!port.stats.spray)
}
assert(Math.max(...samples)<Math.min(...samples)*1.25)
port.reset();inspect()
assert.deepEqual(port.stats,idle)
for(const [i,row] of meshSnapshot().entries())for(const [j,item] of row.entries())assert.equal(item,original[i][j])
console.log('HARBOR OK',{boats:idle.fleet.length,wraps,fragments,samples,triangles,batches:world.children.length})

// Independent support across all lanes, hull types and simulation rates.
for(const hz of [20,60,120])for(const ship of idle.fleet){
 port.reset()
 const roof=hit(ship.x+2*Math.sign(ship.speed),6,ship.z,0,-1,0,20,.38)
 const p=roof.point.clone();p.y+=.019-.39
 const anchor=p.clone().applyMatrix4(roof.part.inverse)
 for(let j=0;j<hz*4;j++){
   port.update(1/hz,p,empty,false,true)
   assert(p.clone().applyMatrix4(roof.part.inverse).distanceTo(anchor)<1e-6)
 }
 assert(Math.abs(p.x-roof.point.x-ship.speed*4)<.2)
 const leave=p.clone()
 port.update(1/hz,p,empty,true,false)
 assert(p.equals(leave)&&port.carry.lengthSq()===0)
 port.damage(p,12,down)
 assert(port.stats.fleet.find(b=>b.id===ship.id).hp===0)
 port.update(1/hz,p,empty,false,true)
 assert(p.equals(leave)&&port.carry.lengthSq()===0)
}
port.reset()
console.log('PASS boat transport and release, 8 hulls at 20/60/120 Hz')
