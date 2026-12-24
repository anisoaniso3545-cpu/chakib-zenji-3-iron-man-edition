import {strict as assert} from 'node:assert'
import {Mesh,MeshLambertMaterial,PlaneGeometry,Scene,Vector3 as V} from 'three'
import {createBuildings} from '../src/buildings.js'
import {terrain} from '../src/terrain.js'

// Use the downtown hotel footprint so all strikes, including the second
// one made during free fall, go through the normal player targeting path.
const hotel={id:433,x:32,z:248,w:32,d:64,style:1,floors:10}
const scene=new Scene(),dir=new V(0,0,-1),down=new V(0,-1,0)
const world=createBuildings(scene,[hotel])
const intact=scene.children.length
const slabs=scene.getObjectByName('Fallen cornices')
const matrix=slabs.instanceMatrix
const position=i=>new V().fromArray(matrix.array,i*16+12)
const parts=()=>scene.children.filter(m=>m.name.startsWith('Falling masonry '))
const trace=y=>world.ray(new V(hotel.x,y,hotel.z+hotel.d/2+12),dir,110)
const contacts=[]
scene.userData.onFloorImpact=p=>contacts.push(p.y)
// Use the game's metre grid and real crater profile without any scenery.
const bank=new Mesh(new PlaneGeometry(1664,728),new MeshLambertMaterial())
bank.position.z=456
const land=terrain(new Scene().add(bank),{pavement:bank.material,ground:()=>0,parks:[]})
scene.userData.ground=land.ground
function tick(frames,hz=60){
  for(let f=0;f<frames;f++){
    world.update(1/hz)
    assert(slabs.count<=400)
    assert.equal(slabs.instanceMatrix,matrix)
  }
}
function collapse(y){
  const hit=trace(y)
  assert.equal(hit.id,hotel.id)
  assert(world.damage(hit.point,98,dir,hit)>0)
  assert(parts().length>=4)
}
function rest(){
  const a=matrix.array.slice()
  const version=matrix.version
  assert(a.every(Number.isFinite))
  assert.equal(scene.children.length,intact)
  tick(48)
  assert.equal(matrix.version,version,'resting pile requests another GPU upload')
  assert.deepEqual(matrix.array,a,'settled pieces still move')
}

// Compare the same branches with and without a second impact.
collapse(3)
tick(36)
const reference=parts().map(m=>m.position.clone())
world.reset()
collapse(3)
tick(24)
const pieces=parts(), second=trace(24)
assert.equal(second.id,hotel.id)
assert(world.damage(second.point,5.15,dir)>0)
tick(12)
assert.deepEqual(parts().map(m=>m.id),pieces.map(m=>m.id),'whole floors vanished on a small hit')
const offsets=pieces.map((m,i)=>m.position.distanceTo(reference[i]))
assert(offsets.some(d=>d>.15)&&offsets.some(d=>d<1e-6),'impulse must be local')
assert(slabs.count>0,'fresh fragments should be visible before touchdown')
tick(240)
rest()

// A near-ground follow-up strike re-launches nearby pieces only. Slabs
// must subsequently reach the floor of a new crater instead of y=0.
const count=slabs.count
assert(count>30)
const before=Array.from({length:count},(_,i)=>position(i))
const vertices=slabs.geometry.getAttribute('position')
for(let i=0;i<count;i++){
  const o=i*16,m=matrix.array
  let base=Infinity
  for(let j=0;j<vertices.count;j++){
    base=Math.min(base,m[o+1]*vertices.getX(j)+m[o+5]*vertices.getY(j)+m[o+9]*vertices.getZ(j)+m[o+13])
  }
  assert(base<=.001,'no corner touches the ground')
}
const crater=before.find(p=>p.distanceTo(new V(hotel.x,0,hotel.z))<12)
assert(crater)
assert(land.damage(crater,12)>0)
assert(world.damage(crater,12,down)>0)
tick(12)
const flying=before.filter((p,i)=>position(i).y>p.y+.15)
assert(flying.length>=2&&flying.length<count)
for(let i=0;i<count;i++)if(before[i].distanceTo(crater)>20)assert(position(i).equals(before[i]))
assert.equal(slabs.count,count)
tick(120,30)
rest()
let inside=0
for(let i=0;i<count;i++){
  const p=position(i),floor=land.ground(p.x,p.z)
  if(floor<-1)inside++
  assert(p.y>=floor&&p.y<floor+1,'floating or buried slab')
}
assert(inside>0)

// Remove the lower storeys before the detached cluster touches them.
// Contact particles and compression must follow the lower support too.
world.reset()
land.reset()
contacts.length=0
collapse(17)
tick(9)
const base=trace(2)
world.damage(base.point,98,dir,base)
tick(300)
rest()
assert(contacts.length>4&&contacts.every(y=>y<1),'contact registered on missing support')

// Fill and wrap the persistent ring without growing the render list.
world.reset()
collapse(3)
for(let i=0;i<32;i++){
  const hit=trace(18)
  if(hit)world.damage(hit.point,38,dir)
  tick(1)
}
tick(240,30)
rest()
const peak=slabs.count
assert.equal(peak,400)
world.reset()
assert.equal(slabs.count,0)
world.dispose()
assert.equal(scene.children.length,0)
console.log({branches:pieces.length,deflected:offsets.filter(d=>d>.15).length,count,relaunched:flying.length,inside,peak})
