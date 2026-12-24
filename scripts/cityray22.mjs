// Run from the game root: node test/cityray22.mjs [reference city.js]
// Compare the complete result (including exact vectors, flags and tie order)
// of each query before timing either implementation. No GPU or packaged game.
import {createCity} from '../src/city.js'
import {Scene,Vector3 as V} from 'three'
import {strict as assert} from 'node:assert'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const path=resolve(process.argv[2]||'test/v22/previous/city.js')
const {createCity:legacy}=await import(pathToFileURL(path))
const digest=x=>createHash('sha256').update(readFileSync(x)).digest('hex')
const initial=digest(path),current=digest('src/city.js')
assert.notEqual(initial,current)
if(!process.argv[2])assert.equal(initial,'e7abdeeda5a9768a1fc20b073b5972f7e2a5ccc3ccd0454e0f61faff44189805')
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const sequence=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const rand=sequence(1271),draw=[sequence(3036),sequence(3036)]
const prior=Math.random
const cities=[legacy,createCity].map((make,i)=>{
  Math.random=draw[i]
  return make(new Scene())
})
Math.random=prior
const [old,now]=cities
let count=0,touched=0
function same(o,d,length,r=0){
  const before=old.ray(o,d,length,r),after=now.ray(o,d,length,r)
  count++
  assert.deepEqual(after,before,'Ray '+JSON.stringify([o,d,length,r]))
  if(before)touched++
  return after
}
function match(fn){
  const [a,b]=cities.map((city,i)=>{
    Math.random=draw[i]
    try{return fn(city)}finally{Math.random=prior}
  })
  assert.deepEqual(b,a)
  return b
}
const down=new V(0,-1,0),east=new V(1,0,0),north=new V(0,0,-1)
const radial=(a,slope=0)=>new V(Math.cos(a),slope,Math.sin(a)).normalize()
const sweep=(y,x=6,z=349)=>Array.from({length:1024},(_,i)=>[new V(x,y,z),radial(i*Math.PI/512,-.043),32,.13])
const scenes={
  sweepStreet:sweep(1.3),sweepAvenue:sweep(18,0,296),sweepPier:sweep(14.7,0,58),
  sweepBoost:Array.from({length:1024},(_,i)=>[new V(0,19,370-i/5),radial(i*Math.PI/512,-.043),32,.13]),
  street:Array.from({length:1024},()=>[new V(12*rand()-6,.48+rand()*1.3,209+rand()*167),radial(rand()*Math.PI*2,rand()*.45-.1),2+rand()*38,0]),
  flight:Array.from({length:1024},()=>[new V(65*rand()-30,rand()*26,208+rand()*167),radial(rand()*Math.PI*2,rand()-.56),2+rand()*38,.24]),
  distance:Array.from({length:1024},()=>[new V(66*rand()-33,1+rand()*5,304+rand()*19),radial(rand()*Math.PI*2,rand()*.1-.04),680,0])
}
for(const list of Object.values(scenes))for(const args of list)same(...args)
function probe(){
  // Exact grid edges, seams and near-zero and long segments.
  for(let i=0;i<3200;i++){
    const x=i%3?rand()*1740-870:Math.round(rand()*54-27)*32
    const z=i%5?rand()*1740-870:Math.round(rand()*54-27)*32
    const p=new V(x,rand()*17-1,z)
    const d=i%7?radial(Math.PI*rand()*2,rand()-.7):down
    same(p,d,[.001,2,7,32,40,120,255,380,680,1750][i%10],[0,.13,.5,1.3,0,0,0][i%7])
  }
  for(const b of old.bridges)for(const r of [0,.16]){
    same(new V(b.x,b.y+b.h*.5+3,b.z),down,8,r)
    same(new V(b.x+b.w*.5,b.y+11,b.z+b.d*.5),down,24,r)
  }
  for(const {x,z} of old.parks){
    same(new V(x,10,z),down,12)
    same(new V(x,1,z),north,37,.25)
  }
  for(const {x,z} of old.fleetStats.vehicles)same(new V(x,4,z),down,6)
}
probe()
for(const r of [0,.13,.8])for(const scale of [.42,1.44])for(const range of [42,Infinity]){
  same(new V(8,1.56,242),east.clone().multiplyScalar(scale),range,r)
  same(new V(.2,2,308),north.clone().multiplyScalar(scale),range,r)
}
const pole=()=>same(new V(12.3,6,308.3),new V(-1,0,1).normalize(),4)
const head=()=>same(new V(8.3,8.05,307.38),east,4)
const taxi=()=>same(new V(6.34,.6,320),north,10)
const car=taxi(),signal=pole()
assert(car&&signal&&signal.id===head().id&&signal.id!==car.id)
const carried=match(c=>c.grab(new V(6.34,.6,320),north,()=>true)&&c.cargo.id)
assert.equal(carried,car.id)
assert.notEqual(taxi()?.id,car.id)
const moved=new V(-1048,6,-1081)
match(c=>c.positionCargo(moved,0,.7))
same(moved.clone().addScaledVector(down,-4),down,6)
match(c=>c.releaseCargo(new V(20,0,-18)))
assert.equal(same(moved.clone().addScaledVector(down,-4),down,6)?.id,car.id)
const update=n=>match(c=>{for(let i=0;i<n;i++)c.update(1/60,i/60)})
update(90)
probe()
match(c=>c.reset())
assert.deepEqual(taxi(),car)
assert(match(c=>c.damage(signal.point,3.8,north))>0)
assert.equal(pole(),null)
assert.equal(head(),null)
assert(match(c=>c.damage(new V(6.34,.75,314.22),1,north))>0)
taxi()
assert(match(c=>c.damage(new V(0,14,0),21,down))>0)
const crane=()=>same(new V(-163,14,67),east,6)
const boom=crane()
if(boom){
  assert(match(c=>c.damage(boom.point,.5,east))>0)
  assert.equal(crane(),null)
}
for(const steps of [5,17,53,194]){
  update(steps)
  probe()
  for(let i=0;i<128;i++){
    same(new V(0,27,0),radial(i*Math.PI/64,-4),62)
    same(new V(6.34,1,314.22),radial(i*Math.PI/64),10,.16)
  }
}
match(c=>c.reset())
assert.deepEqual(taxi(),car)
assert.deepEqual(head().id,signal.id)
assert.deepEqual(crane(),boom)
probe()
assert(touched>1000)
console.log('Ray checks', {initial,current,count,touched})
function measure(city,list){
  let checksum=0
  const start=performance.now()
  for(const [p,d,len,r] of list)checksum+=city.ray(p,d,len,r)?.id||0
  return {us:(performance.now()-start)*1000/list.length,checksum}
}
const median=x=>x.sort((a,b)=>a-b)[Math.floor(x.length/2)]
const round=x=>+x.toFixed(3)
const costs={}
for(const [name,list] of Object.entries(scenes)){
  const samples=[[],[]]
  for(let k=0;k<8;k++){
    const order=k%2?[1,0]:[0,1]
    let checksum
    for(const i of order){
      const run=measure(cities[i],list)
      if(k>2)samples[i].push(run.us)
      if(checksum!=null)assert.equal(run.checksum,checksum)
      checksum=run.checksum
    }
  }
  const [a,b]=samples.map(median)
  costs[name]={before_us:round(a),after_us:round(b),speedup:round(a/b)}
}
// Additional cost of the first near-ground ray after moving traffic. Time
// the query itself, excluding city.update. The grid rebuild is inside ray.
const fresh=[[],[]]
for(let i=0;i<200;i++){
  const args=scenes.sweepStreet[(3*i)%1024]
  const hits=cities.map((city,j)=>{
    city.update(1/60,i/60)
    const t=performance.now(),hit=city.ray(...args)
    if(i>40)fresh[j].push((performance.now()-t)*1000)
    return hit
  })
  assert.deepEqual(...hits)
}
const [a,b]=fresh.map(median)
costs.firstAfterTraffic={before_us:round(a),after_us:round(b),speedup:round(a/b)}
console.table(costs)
console.log('CITY RAY OK')

