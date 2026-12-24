import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createBuildings} from '../src/buildings.js'
import {model19} from '../src/assets19.js'
import {skylineMap} from '../src/architecture21.js'

const pieces=model19('architecture21')
const sizes=new Map()
for(const {name,geometry:g} of pieces){
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),name)
  assert(g.index.array.every(v=>v<g.attributes.position.count))
  sizes.set(name,(sizes.get(name)||0)+g.attributes.position.count)
}
assert.deepEqual([...sizes.keys()].sort(),['AirBox','Balcony','Cistern','Condenser','Cupola','Escape','Mechanical','Pier'])

// Sample each street direction one cell outside a physical wall. Only changes
// in the silhouette should invalidate the field, not chipping a single window.
const lot={id:1,base:0,back:0,w:8,d:8,top:40,style:5,nx:2,nz:2}
const field=skylineMap([lot])
const {data,width:n}=field.texture.image
function pixel(x,z,face){
  const offset=(n*(n*face+n/2+52+z)+n/2+x)*4
  return [...data.slice(offset,offset+3)]
}
for(const [x,z,f] of [[-1,0,0],[2,1,1],[0,-1,2],[1,2,3]])assert.deepEqual(pixel(x,z,f),[2,20,5])
const coast=skylineMap([{...lot,back:-1220}])
assert.equal(coast.texture.image.width,544)
const north=(n*(n/2+52-305)+n/2-1)*4
assert.deepEqual([...coast.texture.image.data.slice(north,north+3)],[2,20,5])
coast.texture.dispose()
const version=field.texture.version
lot.grid=new Uint8Array(40).fill(1)
lot.grid[7]=0
field.mark(lot);field.flush()
assert.equal(field.texture.version,version)
lot.grid.fill(0,20)
field.mark(lot);field.flush()
assert.deepEqual(pixel(-1,0,0),[2,10,5])
lot.grid.fill(0)
field.mark(lot);field.flush()
assert.deepEqual(pixel(-1,0,0),[0,0,0])
field.texture.dispose()

const scene=new Scene()
const camera=scene.userData.crowdCamera={position:new V(1,9,306)}
const town=createBuildings(scene,[{id:612,x:32,z:304,w:32,d:32,floors:9,style:2,seed:4}])
const near=scene.children.filter(m=>m.name.startsWith('Westbank'))
const item=name=>near.find(m=>m.name.endsWith(' '+name))
const snapshot=()=>near.map(m=>[m.count,m.visible,m.instanceMatrix.array.slice(0,16*m.count)])
assert.equal(near.length,6)
assert.equal(item('Mechanical').count,1)
assert.equal(item('Condenser').count,3)
assert(item('Escape').count>0&&item('AirBox').count>0)
const initial=snapshot()

// A player crossing the distance threshold should not allocate new meshes.
camera.position.set(550,250,-420)
town.update(1/60)
assert(near.every(m=>!m.visible&&m.count===0))
camera.position.set(1,9,306)
town.update(1/60)
assert.deepEqual(snapshot(),initial)

const down=new V(0,-1,0),eye=new V(32+32*.335,70,304+32*.235)
const hit=()=>town.ray(eye,down,70)
const tank=hit()
assert.equal(tank.id,612)
assert(Math.abs(tank.point.y-43.88)<1e-4)
assert.equal(tank.normal.y,1)
assert(town.damage(tank.point,.45,down)>0)
assert.deepEqual(hit(),tank)
for(let i=0;i<4;i++)town.damage(tank.point,5,down)
assert(town.hardware().moving>0)
assert.equal(hit().point.y,36)
town.reset()
assert.deepEqual(hit(),tank)

// A shear under the roof should drop the actual Blender cistern as a load,
// then restore the ray target and every accessory matrix on reset.
assert(town.damage(new V(32,12,304),35,down)>0)
town.update(1/60);town.update(1/60)
assert(near.every(m=>!m.visible&&m.count===0))
const load=scene.children.find(m=>m.name==='Rooftop load 612'&&m.geometry.attributes.position.count===sizes.get('Cistern'))
assert(load)
town.reset()
assert(!scene.children.includes(load))
assert.deepEqual(hit(),tank)
assert.deepEqual(snapshot(),initial)
town.dispose()
assert(!scene.children.some(m=>near.includes(m)))
console.log('Westbank OK',sizes.size,'Blender modules, 4 reflection lanes, distance culling, support, roof collision, collapse and reset')
