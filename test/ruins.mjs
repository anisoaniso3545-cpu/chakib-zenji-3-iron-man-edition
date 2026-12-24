import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V,Matrix4} from 'three'
import {createBuildings} from '../src/buildings.js'

const lot={id:433,x:32,z:248,w:32,d:64,style:1,floors:10}
const scene=new Scene(),world=createBuildings(scene,[lot])
const groups=['Shattered aggregate','Column stumps','Crushed frames'].map(k=>scene.getObjectByName(k))
const moving=scene.getObjectByName('Fallen cornices')
const counts=()=>groups.map(m=>m.count)
const dir=new V(0,0,-1),down=new V(0,-1,0)
const trace=y=>world.ray(new V(lot.x,y,302),dir,100)
const tick=n=>{for(let i=0;i<n;i++)world.update(1/30)}
const anchor=(m,i)=>new V().fromArray(m.instanceMatrix.array,16*i+12)
function clean(){
  world.reset()
  for(const m of groups){
    assert(!m.visible&&m.count===0)
    assert(m.isInstancedMesh)
    assert(m.material===moving.material,'concrete should share its texture')
    assert(m.geometry.attributes.position.array.every(Number.isFinite))
  }
}
function strike(y,staged=false){
  const hit=trace(y)
  assert.equal(hit.id,lot.id)
  if(staged){
    for(let i=0;i<8;i++){
      world.damage(hit.point,6+i*11,dir,hit)
      tick(3)
    }
  }else assert(world.damage(hit.point,98,dir,hit)>0)
  tick(180)
}
function checkSupport(level){
  const matrix=new Matrix4(),sample=new V()
  let triangles=0
  for(const m of groups){
    assert(m.visible&&m.count)
    const vert=m.geometry.attributes.position
    triangles+=vert.count/3*m.count
    for(let i=0;i<m.count;i++){
      const origin=anchor(m,i)
      assert.equal(origin.y,level)
      if(level>0)assert.equal(world.ray(origin.clone().add(new V(0,.1,0)),down,.2)?.point.y,level)
      m.getMatrixAt(i,matrix)
      let min=Infinity
      for(let j=0;j<vert.count;j++){
        sample.fromBufferAttribute(vert,j).applyMatrix4(matrix)
        assert(scene.userData.ground(sample.x,sample.z)>-4.9,'edge of rubble hangs over water')
        min=Math.min(min,sample.y-level)
      }
      assert(min<=.001&&min>-.15,'a cluster missed its supporting surface')
    }
  }
  assert(triangles<38000,'detail budget for one hotel')
  const versions=groups.map(m=>m.instanceMatrix.version)
  tick(90)
  assert.deepEqual(groups.map(m=>m.instanceMatrix.version),versions,'static chips woke up')
  return triangles
}
scene.userData.ground=()=>0
clean()
strike(9,true)
const raised=counts(),cost=checkSupport(4)
const upper=scene.getObjectByName('Damaged structure '+lot.id).geometry.attributes
let dusty=0
for(let i=0;i<upper.position.count;i++){
  const p=upper.position
  if(p.getX(i)<16||p.getX(i)>48||p.getZ(i)<216||p.getZ(i)>280)continue
  if(upper.skinUVW.getZ(i)===15&&upper.normal.getY(i)>.99&&p.getY(i)===4)dusty++
}
assert(dusty>=4,'exposed floor lost its damaged face')
assert(raised[0]>=100,'rubble confined to the last surviving wall')
const near=anchor(groups[0],Math.floor(groups[0].count/2))
assert(world.damage(near,3.8,down)>0)
assert(groups[0].count<raised[0]&&groups[0].count>raised[0]/2,'secondary blast was not local')
const first=trace(2)
assert(first)
world.damage(first.point,98,dir,first)
tick(180)
for(const m of groups)for(let i=0;i<m.count;i++)assert(anchor(m,i).y<.01,'orphaned detail')
for(let i=0;i<moving.count;i++)assert(anchor(moving,i).y<1,'suspended slab')
clean()

strike(2,true)
const ground=counts()
checkSupport(0)
clean()
scene.userData.ground=(_,z)=>z>248?-5:0
strike(2)
const shore=counts()
assert(shore[0]<ground[0])
checkSupport(0)
clean()
scene.userData.ground=()=>-5
strike(2)
assert.deepEqual(counts(),[0,0,0])
assert(!scene.getObjectByName('Impact traces').visible)
clean()
world.dispose()
assert.equal(scene.children.length,0)
console.log('RUINS OK',{raised,ground,shore,triangles:cost})
