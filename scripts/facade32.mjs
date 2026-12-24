import {strict as assert} from 'node:assert'
import {Raycaster,Scene,Triangle,Vector3 as V} from 'three'
import {enabled19} from '../src/assets19.js'
import {createBuildings} from '../src/buildings.js'

// Probe the closest drawn surface, including the first frame after a beam hit.
// Testing only the final mesh misses windows that disappear while firing.
assert(enabled19('astoria'),'Run with Node 22+ from the game root with models/glb/astoria.glb')
const hotel={id:433,x:32,z:248,w:28,d:64,style:1,floors:10,seed:554563628}
const scene=new Scene()
const blocks=createBuildings(scene,[hotel])
const frontage=scene.getObjectByName('Astoria • Hotel')
const pristine=frontage.geometry.index.array.slice()
const glass=10,stone=-6
const reach=6.1 // camera is six metres outside the wall, exclude the room behind it

function surface(origin,dir){
  const cast=new Raycaster(origin,dir,0,reach)
  const meshes=scene.children.filter(m=>m.visible&&m.isMesh&&m.geometry.attributes.skinUVW)
  const hit=cast.intersectObjects(meshes,false)[0]
  if(!hit)return null
  const {a,b,c}=hit.face
  const uv=hit.object.geometry.attributes.skinUVW
  const sample=Triangle.getInterpolatedAttribute(uv,a,b,c,hit.barycoord,new V())
  sample.z=Math.round(sample.z) // Discrete texture layer, apart from interpolation error.
  return sample
}

for(const [side,origin,dir,delay] of [
  ['front',(u,y)=>new V(32+u,y,286),new V(0,0,-1),5],
  ['west',(u,y)=>new V(12,y,250+u),new V(1,0,0),12]
]){
  const center=origin(-.7,17.4)
  const pier=origin(2,22)
  const windows=[origin(4,22),origin(4,14),origin(-4,22)]
  function prepare(){
    scene.updateMatrixWorld()
    frontage.onBeforeRender(null,scene,{position:center})
  }
  prepare()
  assert.equal(surface(pier,dir)?.z,stone)
  const original=windows.map(p=>surface(p,dir))
  for(const sample of original)assert.equal(sample?.z,glass)
  assert.equal(surface(center,dir)?.z,glass)
  function check(phase,stands){
    prepare()
    for(let i=0;i<stands;i++){
      const uv=surface(windows[i],dir)
      const location=side+' '+phase+' at '+windows[i].toArray()
      assert.equal(uv?.z,glass,location+' lost the window layer')
      assert(uv.distanceTo(original[i])<1e-4,location+' shifted window UVs')
    }
    assert.equal(surface(pier,dir)?.z,stone,side+' '+phase+' lost the stone pier')
    assert.equal(blocks.ray(center,dir,reach),null,side+' blocked collision opening')
    assert.equal(surface(center,dir),null,side+' covered the visible opening')
  }
  for(const [p,stands] of [[center,3],[origin(-6,18),2]]){
    const hit=blocks.ray(p,dir,reach)
    assert.equal(hit?.id,hotel.id)
    assert(blocks.damage(hit.point,5.15,dir,null,true)>0)
    check('impact',stands)
    // Strike again both before refinement starts and during a staged bake.
    for(let i=0;i<delay;i++)blocks.update(1/60)
    check('between hits',stands)
  }
  for(let i=0;i<60;i++)blocks.update(1/60)
  check('settled',2)
  frontage.onBeforeRender(null,scene,{position:new V(-510,60,510)})
  assert.equal(surface(center,dir),null,side+' distant LOD covered the opening')
  blocks.reset()
  assert.deepEqual(frontage.geometry.index.array,pristine,side+' left a stale mask')
  prepare()
  assert.equal(surface(center,dir)?.z,glass)
  assert.equal(surface(pier,dir)?.z,stone)
  assert.equal(blocks.ray(center,dir,reach)?.id,hotel.id)
}
// The undamaged roof remains in the static batch through a wall hit. Verify
// that a subsequent rooftop hit still releases it, and reset restores it.
const north=new V(0,0,-1)
blocks.damage(new V(31.3,17.4,280),5.15,north,null,true)
const above=new V(32,52,248),down=new V(0,-1,0)
scene.updateMatrixWorld()
assert(blocks.ray(above,down,reach))
assert(surface(above,down))
for(let i=0;i<6;i++)blocks.damage(new V(32,44,248),5,north,null,true)
scene.updateMatrixWorld()
const batchHit=new Raycaster(above,down,0,reach).intersectObject(frontage,false)
assert.equal(batchHit.length,0,'released plant remained in static batch')
assert(blocks.hardware().released>0)
blocks.reset()
assert.deepEqual(frontage.geometry.index.array,pristine)
blocks.dispose()
console.log('FACADE OK • front and west, repeated beam, window UVs, stone, opening, recovery, reset')
