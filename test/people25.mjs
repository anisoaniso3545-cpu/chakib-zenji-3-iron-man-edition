// Run from the game root. Inspect the same coat transforms that are submitted
// to the renderer, including park turns, cross-aisles, and offscreen wakeups.
import {strict as assert} from 'node:assert'
import * as T from 'three'
import {createCrowd} from '../src/pedestrians.js'
import {promenade,circuit,fairPoint} from '../src/people25.js'

const scene=new T.Scene(),player=new T.Vector3(),city={ground:()=>0}
const crowd=createCrowd(scene,city)
const models=scene.getObjectByName('Pedestrians')
const coats=models.getObjectByName('Coats')
const heads=models.getObjectByName('Faces')
assert.equal(models.children.length,11)
let peak=0,minGap=Infinity,largest=0,frames=0
function frame(x,z,dt=0,y=0){
  player.set(x,y,z)
  crowd.update(dt,player)
  const stats=crowd.stats()
  if(!scene.userData.crowdCamera)assert.equal(stats.visible,coats.count)
  let triangles=0
  for(const set of models.children){
    assert(set.count<=set.instanceMatrix.count)
    triangles+=set.geometry.index.count*set.count/3
  }
  assert(triangles<240_000,'crowd GPU budget exceeded: '+triangles)
  peak=Math.max(peak,triangles);largest=Math.max(largest,coats.count)
  frames++
  return stats
}
const {total,residents,visitors,visible}=frame(0,320)
assert(residents>=2478*1.50&&residents<=2478*1.65)
assert(visitors>200&&total-residents-visitors>900)
assert(visible>=101*1.5)
assert.equal(visitors,promenade.reduce((n,r)=>n+r[4]+r[5],0))
const parked=(x,z)=>x>-416&&x<0&&z<-1028&&z>-1236
function offset(x,z){
  const outside=(c,a,b)=>Math.max(a-c,0,c-b)
  return Math.min(...[-405,-14].map(c=>Math.hypot(x-c,outside(z,-1224,-1054))),
    Math.hypot(x+208,outside(z,-1224,-1036)),Math.hypot(x+105,outside(z,-1141,-1054)),
    ...[-1224,-1054].map(c=>Math.hypot(z-c,outside(x,-405,-14))),
    Math.hypot(z+1141,outside(x,-208,-14)))
}
for(const track of promenade){
  const b=circuit(track)
  for(const lane of [-1.16,-.41,.41]){
    for(let s=0;s<b.length;s+=.2){
      const p={}
      fairPoint(b,s,lane,p)
      assert(parked(p.x,p.z)&&p.x>=-406.4&&offset(p.x,p.z)<=2.8)
    }
  }
}
function sample(){
  const m=coats.instanceMatrix.array
  const group=[]
  for(let i=0;i<coats.count;i++){
    const x=m[16*i+12],z=m[16*i+14]
    if(!parked(x,z))continue
    assert(offset(x,z)<=2.82,'visitor off path at '+[x,z])
    for(const [a,b] of group){
      const dx=a-x,dz=b-z
      if(Math.abs(dx)>1||Math.abs(dz)>1)continue
      const d=Math.hypot(dx,dz)
      assert(d>.53,'overlap in frame '+frames+' at '+[a,b,x,z]+' '+d+'m')
      minGap=Math.min(minGap,d)
    }
    group.push([x,z])
  }
  return group
}
for(const z of [-872,-976,-1080,-1184]){
  for(let x=-780;x<800;x+=104){
    if(parked(x,z))continue
    assert(frame(x,z).visible>45,'empty northern street at '+[x,z])
  }
}
const plazas=[[-208,-1042],[-208,-1141],[-105,-1054],[-14,-1141],[-405,-1224],[-405,-1054],[-208,-1224]]
for(const [x,z] of plazas){
  crowd.reset()
  frame(x,z)
  const guests=sample()
  const nearby=guests.filter(([a,b])=>Math.hypot(a-x,b-z)<25)
  assert(nearby.length>=4&&heads.count>=4,'empty plaza at '+[x,z])
  const warned=crowd.alarm(player,32)
  assert(warned>=4)
  for(let i=0;i<500;i++){
    if(i===17||i===41)crowd.alarm({x:x-10,y:2,z:z+11},30)
    const s=frame(x,z,.05)
    if(i===11)assert(s.running>=2&&s.alerted>=warned)
    if(i%3===0)sample()
  }
  assert.equal(crowd.stats().alerted,0)
}
// Rejoin a district after time in another one. Simulating this frame by
// frame keeps the timestep realistic for the other actors around the player.
crowd.reset()
for(let i=0;i<600;i++)frame(0,320,.05)
for(const [x,z] of plazas){
  frame(x,z,.018)
  sample()
}
const camera=new T.PerspectiveCamera(63,1.77,.05,480)
scene.userData.crowdCamera=camera
camera.position.set(-208,2,-1030)
camera.lookAt(-208,1,-1170);camera.updateMatrixWorld()
for(let i=0;i<60;i++)frame(-208,-1037,1/60)
assert(coats.count>20&&coats.count<crowd.stats().visible&&heads.count>=5)
const started=performance.now()
for(let i=0;i<600;i++)frame(-208,-1037,1/60)
const cpu=(performance.now()-started)/600
console.log({total,residents,visitors,visible,frames,largest,peak,minGap,entrance:coats.count,headshots:heads.count,cpu})
