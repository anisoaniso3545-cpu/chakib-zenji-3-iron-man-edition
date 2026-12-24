import {strict as assert} from 'node:assert'
import {Color,Raycaster,Scene,Vector3 as V} from 'three'
import {createBuildings} from '../src/buildings.js'

// Inspect the packed render mesh, then verify its decorative fragments
// against the same support geometry used for flight and targeting.
const scene=new Scene()
const hotel={id:433,x:32,z:248,w:32,d:64,style:1,floors:10}
const world=createBuildings(scene,[hotel])
const intact=scene.children.length
const structure=()=>scene.getObjectByName('Damaged structure '+hotel.id)
const concrete=[0x725f52,0xc0ad98,0x8c8274,0xb7ac9a,0x4f453e,0xdac6a6]
const iron=0x875b43,lights=[0x886039,0x576b74]
const colors=new Set([...concrete,iron,...lights,0x494954])
const directions=[new V(1,0,0),new V(-1,0,0),new V(0,0,1),new V(0,0,-1)]
const p=new V(),c=new Color(),n=new V()
let closeups=0,flights=0,maxDetail=0,maxReach=0
function inspect(){
  const mesh=structure()
  assert(mesh)
  // No extra draw per rib, light, exposed storey or room.
  assert.equal(scene.children.length,intact+2)
  const {attributes:a,index}=mesh.geometry
  let triangles=0,facets=0,rods=0,lamps=0,chips=0
  const seen=new Set()
  for(let j=0;j<index.count;j+=3){
    const color=c.fromBufferAttribute(a.color,index.getX(j)).getHex()
    if(!colors.has(color))continue
    triangles++
    if(concrete.includes(color))facets++
    if(color===0xdac6a6)chips++
    if(color===iron)rods++
    if(lights.includes(color))lamps++
    for(let k=j;k<j+3;k++){
      const i=index.getX(k)
      p.fromBufferAttribute(a.position,i)
      const key=p.toArray().join()
      assert(p.toArray().every(Number.isFinite))
      assert(Math.abs(n.fromBufferAttribute(a.normal,i).length()-1)<1e-4)
      if(lights.includes(color))assert.equal(a.skinUVW.getZ(i),-2)
      if(seen.has(key))continue
      seen.add(key)
      const reach=Math.min(...directions.map(dir=>world.ray(p,dir,.38)?.distance??Infinity))
      assert(reach<.38,'unattached detail outside the moving suit margin at '+key)
      maxReach=Math.max(maxReach,reach)
    }
  }
  assert(facets>34&&rods>0&&lamps>0)
  assert(chips>0&&chips<=128)
  assert(triangles<=64*(34+12+24)+128*3,'exposed floor budget exceeded')
  maxDetail=Math.max(maxDetail,triangles)
  return mesh
}
for(const dir of directions){
  const origin=new V(hotel.x,17.4,hotel.z)
  const depth=dir.x?hotel.w:hotel.d
  origin.addScaledVector(dir,-depth/2-6)
  if(dir.x)origin.z-=.7
  else origin.x-=.7
  const punch=r=>{
    const first=world.ray(origin,dir,depth+12)
    assert.equal(first.id,hotel.id)
    assert(world.damage(first.point,r,dir)>0)
  }
  punch(3.8)
  const before=inspect().geometry.attributes.position.array.slice()
  world.reset()
  assert(!structure())
  assert.equal(scene.children.length,intact)
  punch(3.8)
  assert.deepEqual(structure().geometry.attributes.position.array,before)
  closeups++
  let count=0
  while(world.ray(origin,dir,depth+12)){
    assert(++count<30,'impact did not advance')
    punch(5.15)
  }
  const mesh=inspect()
  for(const height of [-.61,0,.56]){
    const through=origin.clone()
    through.y+=height
    assert(!world.ray(through,dir,depth+12,.4),'flight path is blocked')
    assert.equal(new Raycaster(through,dir,0,depth+12).intersectObject(mesh).length,0,'visible obstruction in clear air')
    flights++
  }
  world.reset()
  assert(!structure())
  assert.equal(scene.children.length,intact)
}
world.dispose()
assert.equal(scene.children.length,0)
console.log('INTERIOR OK',{closeups,flights,maxDetail,maxReach})
