import assert from 'node:assert/strict'
import * as T from 'three'
const V=T.Vector3
import {breachArt} from '../src/invasion33-art.js'
const scene=new T.Scene()
let water=false
const ground=()=>water?-3:0
ground.isWater=()=>water
let strikes=[],booms=0
const hooks={ground,crater(p,r,d,cause){assert.equal(cause,'tower');strikes.push({x:p.x,y:p.y,r})},
  wall(o,d,l,r){
    if(water||d.x<=0||o.x>21||o.x+d.x*l<21)return null
    return {normal:new V(-1,0,0),point:o.clone().addScaledVector(d,(21-o.x)/d.x)}
  },boom(){booms++}}
const art=breachArt(scene,new V(20,265,-20),hooks)
const towers=Array.from({length:7},(_,i)=>({pos:new V(0,0,0),id:i,core:i===6,height:i===6?124:64,radius:i===6?14:4.6,hp:1,flash:0,fall:0}))
const paint=(age)=>art.paint(towers,age,0,true,[],[],[],{charge:0},water?'low':'high')
for(const i of [0,6,3]){
  water=i===3
  booms=0;strikes=[]
  art.start()
  paint(0)
  const t=towers[i];t.hp=0;t.impactDir=new V(1,0,0)
  for(let f=1;f<=120;f++){t.fall=f/30;paint(f/30)}
  const m=scene.getObjectByName('Spire debris '+i)
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader}
  if(!water){
    assert(m)
    m.material.onBeforeCompile(shader)
    assert(shader.vertexShader.includes('slicePose[6]'))
    assert(m.geometry.index.count>0)
    const posed=shader.uniforms.slicePose.value
    assert.equal(posed.length,6)
    for (const pose of posed) assert(Math.abs(pose.determinant()-1)<.00001)
  }
  art.finish()
  for(let f=0;f<450;f++)art.remains(1/30)
  if(!water){
    assert.equal(m.parent.name,'Breach / wreckage')
    assert(strikes.some(p=>p.y===0&&p.x>25))
    assert(strikes.some(p=>p.y>4&&p.x===21))
    assert.equal(booms,strikes.length+(t.core?0:8))
    const poses=shader.uniforms.slicePose.value
    const lowers=Array(6).fill(Infinity)
    const {position,slice34}=m.geometry.attributes,scale=shader.uniforms.sliceScale.value,clock=shader.uniforms.phase34.value
    const tmp=new V()
    for(let j=0;j<position.count;j++){
      tmp.fromBufferAttribute(position,j)
      const k=slice34.getX(j),sp=slice34.getY(j)
      if(sp<0)tmp.y-=7*clock.z
      if(sp>.7)tmp.y+=.36*Math.sin(1.7*clock.x)
      tmp.applyAxisAngle(new V(0,1,0),sp*clock.x).multiply(scale).applyMatrix4(poses[k])
      lowers[k]=Math.min(lowers[k],tmp.y)
    }
    for(const low of lowers)assert(Math.abs(low+.04)<.01,low)
    const points=poses.map(s=>new V().setFromMatrixPosition(s))
    for (const point of points) assert(point.y>0&&point.y<22)
    const prev=poses.map(p=>p.clone())
    for(let f=0;f<60;f++)art.remains(1/30)
    assert.deepEqual(prev,poses)
    console.log(i,'hits',strikes,'rests',points.map(p=>p.toArray().map(Math.round)))
  }else{
    assert.equal(strikes.length,0)
    assert(!scene.getObjectByName('Spire debris '+i))
  }
  for(let f=0;f<860;f++)art.remains(1/30)
  assert.equal(scene.children.length,0)
  t.hp=1;art.reset()
}
art.start()
for(const t of towers)t.hp=0
paint(0)
art.dispose()
assert.equal(scene.children.length,0)
console.log('PASS')
