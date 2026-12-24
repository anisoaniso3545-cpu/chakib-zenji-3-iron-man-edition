// node test/carrier33.mjs
import assert from 'node:assert/strict'
import {Scene,Vector3 as V} from 'three'
import {carrier33} from '../src/carrier33.js'
const down=new V(0,-1,0),scene=new Scene(),impact=[],spark=[],notes=[]
const c=carrier33(scene,{
  impact:(p,r)=>impact.push([p.toArray(),r]),
  spark:(p,s)=>spark.push(s),
  notify:(...args)=>notes.push(args),
  ground:()=>0,
  roof:(p,d,len)=>p.y>=72&&p.y<=72+len?{point:new V(p.x,72,p.z)}:null
})
const point=(p)=>new V(...p.point),fan=i=>point(c.stats().fans[i])
const hit=i=>assert.ok(c.damage(fan(i),36,down))
const boot=new V(0,.019,32),feet=c.world(boot)
function advance(s,carry=false){
  for(let i=0;i<60*s;i++)c.update(1/60,feet,carry)
}
function geometry(){
  const stats={triangles:0,calls:0}
  c.root.traverseVisible(o=>{
    if(!o.geometry)return
    stats.calls++
    const g=o.geometry
    stats.triangles+=g.index.count/3*(o.count??1)
    for(const i of g.index.array)assert.ok(i>=0&&i<g.attributes.position.count)
    for(const attribute of Object.values(g.attributes))assert.ok(attribute.array.every(Number.isFinite))
  })
  return stats
}
const near=geometry()
assert.ok(near.calls<=10&&near.triangles<58000)
c.update(.01,new V())
const far=geometry()
assert.ok(far.calls<=3&&far.triangles<9500)
c.update(.01,feet)
assert.deepEqual(geometry(),near)
assert.equal(c.stats().sections,23)
assert.equal(c.stats().activeFans,4)
assert.ok(c.local(feet).distanceTo(boot)<1e-10)
const top=c.ray(feet.clone().add(new V(0,.39,0)),down,.042,.38)
assert.ok(top.carrier&&Math.abs(top.distance-.029)<1e-5&&top.normal.y>.999)
assert.equal(c.ray(feet,down,.001),null)
assert.equal(c.ray(feet,new V(),10),null)
assert.equal(c.ray(c.world(new V(0,-52,0)),down.clone().negate(),60).normal.y,-1)
assert.ok(c.ray(c.world(new V(40,12,0)),new V(1,0,0),30).normal.x<-.99)
for(let x=-48;x<=48;x+=2)for(let z=-45;z<=45;z+=2){
  assert.ok(c.deckAt(x,z))
  const hit=c.ray(c.world(new V(x,12,z)),down,15)
  assert.equal(hit?.distance,12)
}
for(const [i,p] of c.stats().fans.entries()){
  const start=point(p).add(new V(0,20,0))
  assert.equal(c.ray(start,down,22).fan,i)
  assert.equal(c.ray(start.add(new V(24,0,0)),down,25).fan,i)
  assert.equal(c.ray(start.add(new V(5,0,0)),down,22).fan,i)
}
assert.equal(c.damage(new V(),30,down),0)
const center=c.world(new V(0,0,0))
assert.equal(c.damage(center,5,down),1)
assert.ok(c.stats().panels[7].hp<84&&c.deckAt(0,0))
assert.ok(c.damage(center,30,down))
assert.equal(c.stats().remaining,22)
assert.equal(c.deckAt(0,0),false)
assert.equal(c.ray(c.world(new V(0,20,0)),down,60),null)
assert.ok(c.deckAt(16,0))
c.reset()
assert.equal(c.deckAt(0,0),true)
assert.equal(c.stats().debris,0)
assert.equal(scene.children.length,1)
for(let i=0;i<4;i++){
  c.reset()
  feet.copy(c.world(boot))
  hit(i)
  assert.equal(c.stats().activeFans,3)
  assert.equal(c.falling,false)
  assert.equal(c.ray(fan(i).add(new V(0,20,0)),down,40),null)
  advance(1,true)
  const kick=c.stats()
  assert.ok(kick.pitch*(i<2?-1:1)>.05)
  assert.ok(kick.roll*(i%2?-1:1)>.05)
  assert.ok(c.local(feet).distanceTo(boot)<1e-9)
  advance(5,true)
  const hold=c.stats()
  assert.ok(hold.position[1]>395&&hold.position[1]<400&&Math.abs(hold.pitch)<Math.abs(kick.pitch))
  assert.ok(hold.fans[(i+1)%4].speed>5)
  assert.ok(c.ray(feet.clone().add(new V(0,.39,0)),down,.05,.38)?.normal.y>.95)
  assert.ok(c.local(feet).distanceTo(boot)<1e-9)
}
for(let i=0;i<3;i++)for(let j=i+1;j<4;j++){
  c.reset()
  feet.copy(c.world(boot))
  impact.length=0
  hit(i);hit(j)
  const diagonal=i+j===3
  assert.equal(c.falling,!diagonal)
  if(diagonal){
    advance(18,true)
    assert.equal(c.stats().activeFans,2)
    assert.ok(c.stats().position[1]>380&&c.stats().position[1]<396)
    assert.ok(c.local(feet).distanceTo(boot)<1e-9)
    const levels=c.stats().fans
    const saved=levels.filter(f=>f.active),lost=levels.filter(f=>!f.active)
    assert.ok(Math.abs(saved[0].point[1]-saved[1].point[1])<Math.abs(lost[0].point[1]-lost[1].point[1]))
    const a=c.stats().roll
    advance(1)
    assert.ok(Math.abs(c.stats().roll-a)>.008)
    hit((i+2)%4)
    assert.equal(c.falling,true)
  }
  advance(13)
  assert.equal(c.wrecked,true)
  assert.equal(c.stats().remaining,0)
  assert.equal(c.stats().debris,0)
  assert.equal(c.root.visible,false)
  assert.ok(impact.some(([p])=>p[1]===72))
  assert.ok(impact.some(([,r])=>r===44))
  assert.equal(c.ray(c.world(boot),down,40),null)
}
c.reset()
// A wing and a corner are two independent attachments for the same fan.
c.damage(c.world(new V(-92,0,0)),28,down)
assert.equal(c.stats().activeFans,4)
c.damage(c.world(new V(-56,0,-36)),28,down)
assert.equal(c.stats().activeFans,3)
assert.equal(c.stats().fans[0].active,false)
c.reset()
for(const p of c.stats().panels.slice(0,17))if(!c.falling)c.damage(point(p),28,down)
assert.ok(c.falling)
c.reset()
assert.equal(scene.children.length,1)
assert.equal(c.stats().activeFans,4)
assert.equal(c.stats().remaining,c.stats().sections)
assert.ok(spark.length>0&&notes.length>0&&c.root.visible)
assert.deepEqual(geometry(),near)
console.log('Meridian OK', {near,far,panels:c.stats().sections,pairs:6})
