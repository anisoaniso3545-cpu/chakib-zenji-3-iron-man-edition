// Ordered floor removal, settled debris and the waterfront launch canopy.
import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V,PerspectiveCamera,Matrix4} from 'three'
import {createBuildings} from '../src/buildings.js'
import {aftermath} from '../src/aftermath.js'
import {runway} from '../src/runway.js'
import {rubbleScale} from '../src/ruins.js'

const hotel={id:433,x:32,z:248,w:32,d:64,style:1,floors:10}
const deck={id:393,x:runway.x,z:runway.z,w:48,d:52,style:0,floors:runway.top/4}
const cottage={id:435,x:56,z:350,w:12,d:16,style:2,floors:3}
const scene=new Scene(),world=createBuildings(scene,[hotel,deck,cottage])
const camera=new PerspectiveCamera()
camera.position.set(-5,12,315)
const dir=new V(0,0,-1),roof=new V(0,-1,0)
const ground=()=>0
scene.userData.ground=ground
const sounds=[]
const debris=aftermath(scene,{ground},world,{impact:(big,kind)=>sounds.push(kind),collapse(){}},{gust(){}})
const get=name=>scene.getObjectByName(name)
const slabs=get('Fallen cornices'),walls=get('Torn curtain walls'),chips=get('Impact chips')
const groups=[slabs,walls,chips,get('Shattered aggregate'),get('Column stumps'),get('Crushed frames')]
const counts=()=>groups.map(m=>m.count)
const geometry=groups.map(m=>m.geometry)
const awake=()=>scene.children.filter(m=>m.name==='Falling masonry '+hotel.id)
const tops=()=>scene.children.filter(m=>m.name==='Rooftop load '+hotel.id)
const tick=dt=>{world.update(dt);debris.update(dt,camera)}
const reset=()=>{
  world.reset();debris.reset()
  assert(!awake().length&&!tops().length)
  groups.forEach((m,i)=>{
    assert.equal(m.geometry,geometry[i])
    assert.equal(m.count,0)
    assert(m.instanceColor,'shader variant unavailable before first hit')
  })
}
reset()
// A blast below the projecting launch ramp can hit its broad phase but
// nothing solid. It must not split off the 200k+ index ramp into a new mesh.
const staticSkin=scene.children.filter(m=>m.geometry?.attributes.skinUVW)
const version=staticSkin.map(m=>m.geometry.index.version)
const aim=new V(-1,-.2,0)
for(const z of [0,-46,42,18]){
  assert.equal(world.damage(new V(deck.x,14,z),z===0?21:15,aim),0)
  assert.deepEqual(staticSkin.map(m=>m.geometry.index.version),version)
  assert(!get('Damaged structure '+deck.id))
}
const strike=world.ray(new V(deck.x,runway.top+3,42),roof,10)
assert(strike?.id===deck.id)
assert(world.damage(strike.point,3.8,roof)>0)
reset()

// A wide opening receives its detail in batches. The game must use the
// final hit field immediately, even if a second blast interrupts that work.
const facade=()=>get('Fractured masonry '+hotel.id)
const rim=()=>{
  const depths=[]
  for(let y=1;y<38;y+=2)for(let x=16.5;x<48;x+=2){
    depths.push(world.ray(new V(x,y,292),dir,100)?.distance??null)
  }
  return depths
}
const wide=()=>world.damage(new V(32,16,280),21,dir)
assert(wide()>0)
// Probe before ANY update. Collision must already reflect the final hit.
// The original draw can stay up until all cut panes are ready to swap.
const field=rim()
let wait=0
while(wait<16&&!facade()){
  wait++
  assert.equal(world.backlog.surfaces,1)
  tick(1/60)
  assert.deepEqual(rim(),field)
}
assert(facade(),'first cut facade missing after 16 updates')
assert.equal(world.backlog.surfaces,0)
const quick=facade().geometry.index.count
for(let i=wait;i<60;i++)tick(1/60)
assert(facade().geometry.index.count>quick)
assert.deepEqual(rim(),field)
reset()
wide()
for(let i=0;i<4;i++)tick(1/60)
assert(world.damage(new V(32,16,261),8,dir)>0)
const extended=rim()
assert.notDeepEqual(extended,field)
for(let i=0;i<70;i++)tick(1/60)
assert.deepEqual(rim(),extended)
reset()
wide()
tick(1/60)
reset()
for(let i=0;i<75;i++)tick(1/60)
assert(!facade(),'stale refinement brought back damage after reset')

const outcomes=[]
for(const hz of [30,60,120]){
  const h=world.ray(new V(32,3,300),dir,35)
  assert(h?.id===hotel.id)
  const first=new Map()
  let split=0,bands=0,stages=0,maxBranches=0,wallMoved=false
  const p=new V(),q=new V(),pose=new Matrix4()
  for(let n=0;n<hz*9;n++){
    if(n<hz*.8&&n%(hz/10)===0)world.damage(h.point,6+n/(hz/10)*11,dir,h)
    tick(1/hz)
    if(n>hz*4)continue
    const active=awake()
    maxBranches=Math.max(maxBranches,active.length)
    split=Math.max(split,tops().length)
    for(const mesh of active){
      assert.deepEqual(mesh.scale.toArray(),[1,1,1],'storeys compressed as sheets')
      const g=mesh.geometry,start=g.drawRange.start,prev=first.get(mesh)
      if(!prev){
        const {position,normal,color}=g.attributes
        assert.equal(position.count,normal.count)
        assert.equal(position.count,color.count)
        assert(normal.normalized&&color.normalized)
        assert(g.index.array.every(i=>i<position.count))
        first.set(mesh,{start})
      }else if(start!==prev.start){
        assert(start>prev.start)
        assert.equal(start+g.drawRange.count,g.index.count)
        if(g.drawRange.count>0)bands++
        stages++
        prev.start=start
      }
    }
    if(walls.count){
      walls.getMatrixAt(0,pose)
      q.setFromMatrixPosition(pose)
      if(p.y>1&&p.distanceToSquared(q)>.001)wallMoved=true
      p.copy(q)
    }
  }
  assert(bands>=5&&stages>bands,'sequential plate loss never occurred')
  assert(split>=3&&maxBranches<=12,'rooftop sections or rigid draw budget')
  assert(!awake().length&&!tops().length&&wallMoved)
  assert.equal(world.stats.collapses,1)
  assert.equal(world.stats.area,hotel.w*hotel.d*hotel.floors)
  assert(!world.ray(new V(32,12,300),dir,110))
  const peak=counts()
  assert(peak[0]>35&&peak[1]>14&&peak[2]>100)
  assert(peak.every(n=>n>0))
  const sleeping=groups.map(m=>m.instanceMatrix.version)
  for(let j=0;j<hz*4;j++)tick(1/hz)
  assert.deepEqual(groups.map(m=>m.instanceMatrix.version),sleeping,'resting pile requests uploads')
  let shrinking=false,retired=false
  const matrix=walls.instanceMatrix.array
  const startScale=Math.hypot(matrix[0],matrix[1],matrix[2])
  for(let j=0;j<hz*23;j++){
    tick(1/hz)
    if(walls.count===peak[1]){
      const current=Math.hypot(matrix[0],matrix[1],matrix[2])
      if(current<startScale-.02&&current>startScale*.05)shrinking=true
    }
    if(walls.count>0&&walls.count<peak[1])retired=true
  }
  assert(shrinking&&retired,'expected gradual cleanup of individual panels')
  assert.deepEqual(counts(),[0,0,0,0,0,0])
  assert(get('Impact traces').visible,'ground marks vanished with rubble')
  assert.equal(world.stats.area,hotel.w*hotel.d*hotel.floors)
  outcomes.push({hz,bands,stages,peak})
  reset()
}
// A whole small building inside one hit has no loose upper floors.
assert(world.damage(new V(cottage.x,6,cottage.z),20,dir)>0)
for(let i=0;i<240;i++)tick(1/60)
assert(slabs.count>5&&world.stats.collapses===1)
assert.equal(world.stats.area,cottage.w*cottage.d*cottage.floors)
reset()

// The bridge contact path shares the finite chip lifetime and sound gates.
const hit=new V(416,0,108)
for(let n=0;n<3;n++){
  scene.userData.onFloorImpact(hit,7,dir,true,true)
  scene.userData.onBridgeImpact(hit,7,false)
  scene.userData.onBridgeImpact(new V(416,-5.02,52),7,true)
}
assert.deepEqual(sounds,[undefined,'water'])
assert(chips.count>=12)
for(let i=0;i<34*30;i++)tick(1/30)
assert.equal(chips.count,0)
for(const seed of [-175,1,1024]){
  assert.equal(rubbleScale(16.99,seed),1)
  assert.equal(rubbleScale(27,seed),0)
}
reset()
world.dispose()
console.log('RUBBLE OK',JSON.stringify(outcomes))
