import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V,PerspectiveCamera} from 'three'
import {aftermath} from '../src/aftermath.js'

// Inspect the same instance buffer sent to Chrome, without starting a game.
const scene=new Scene(),camera=new PerspectiveCamera()
camera.position.set(17,8,24)
const ground=(x,z)=>z>80?-5:Math.min(0,x*.2)
const unexpected=()=>assert.fail('floor vent emitted an extra alarm, sound or gust')
scene.userData.alarm=unexpected
const fx=aftermath(scene,{ground},{},{impact:unexpected,collapse:unexpected},{gust:unexpected})
const clouds=scene.getObjectByName('Airborne dust').geometry
const {cloud,params,dustAxis}=clouds.attributes
const chips=scene.getObjectByName('Impact chips')
const vent=scene.userData.onFloorPressure
const read=()=>Array.from({length:clouds.instanceCount},(_,i)=>({
  x:cloud.getX(i),y:cloud.getY(i),z:cloud.getZ(i),r:cloud.getW(i),
  a:params.getY(i),type:params.getZ(i),dx:dustAxis.getX(i),dz:dustAxis.getY(i)
}))
for(const hz of [30,60,120]){
  const tick=(frames=1)=>{for(let i=0;i<frames;i++)fx.update(1/hz,camera)}
  const p=new V(0,20,0),dir=new V(4,0,0)
  for(let n=0;n<30;n++)vent(p,24,{dir,speed:30,width:18,ground:false})
  p.set(100,0,100);dir.set(0,0,-1)
  tick(hz/10)
  const rows=read()
  assert.equal(rows.length,3,'repeated contacts at one window')
  for(const s of rows){
    assert(s.x>0&&s.x<4&&s.y>20&&s.y<22&&s.dx>.78&&s.dz===0)
    assert(s.r>0&&s.type===-1&&s.a>0&&s.a<=.76)
  }
  assert(Math.max(...rows.map(s=>s.z))-Math.min(...rows.map(s=>s.z))>8)
  tick(hz/5)
  assert(read().length===3)
  assert(read().every(s=>s.x>2&&s.r>1.8&&s.dx>0&&s.dz===0))
  tick(hz)
  assert.equal(clouds.instanceCount,0)
  const street={dir:new V(-1,0,0),speed:26,width:18,ground:true}
  vent(new V(),30,street)
  tick(hz)
  assert.equal(clouds.instanceCount,3)
  for(const s of read()){
    const dy=s.y-ground(s.x,s.z)
    assert(s.type===-2&&s.x< -4&&s.dx===0&&s.dz>0&&dy>0&&dy<s.r*.55)
  }
  tick(2*hz)
  assert.equal(clouds.instanceCount,0)
  vent(new V(0,0,110),30,street)
  tick(hz)
  assert.equal(clouds.instanceCount,0,'street wave over water')
  let peak=0
  for(let j=0;j<hz*2;j++){
    for(let i=0;i<30;i++)vent(new V(0,0,-i*10),30,street)
    tick()
    peak=Math.max(peak,clouds.instanceCount)
    assert(peak<=64)
  }
  assert(peak>30)
  assert.equal(chips.count,0)
  fx.reset()
  assert.equal(clouds.instanceCount,0)
  vent(new V(),30,street);tick(hz/5)
  assert.equal(clouds.instanceCount,6)
  fx.reset()
  console.log('FLOOR PRESSURE OK',hz,'Hz, peak',peak)
}
