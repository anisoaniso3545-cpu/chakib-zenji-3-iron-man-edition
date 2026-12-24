import {makePier} from '../src/pier25.js'
import {strict as assert} from 'node:assert'
import {Scene, Vector3 as V} from 'three'

// Keep the exact scene, bounds and damage buffers. Rendering and actual
// mouse input are exercised separately in park-gallery17.mjs.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({measureText:()=>({width:88}),createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),p=makePier(scene),view=new V(-208,13,-1080)
const {actors,stations}=p.guests
const prev=actors.map(()=>new V()),traces=actors.map(()=>new Set()),keys=['coaster','wheel','swings','orbit']
const walking={},jumps={},near={},range={},seats={}
for(const key of keys){
  walking[key]=0;jumps[key]=0;near[key]=Infinity;range[key]=[999,0];seats[key]=new Set()
}
const frames=7500,dt=1/25
p.update(0,view,1)
for(const a of actors)prev[a.id].copy(a.position)
const worst={},pair={}
for(let i=1;i<=frames;i++){
  p.update(dt,view,.4)
  for(const s of stations){
    const used=new Set()
    let count=0
    for(const a of s.all){
      const k=s.key,jump=a.position.distanceTo(prev[a.id])
      if(a.seat<.999)walking[k]=Math.max(walking[k],jump)
      if(jump>jumps[k]){
        jumps[k]=jump;worst[k]=[+(dt*i).toFixed(2),a.id,a.state,...prev[a.id].toArray(),...a.position.toArray()]
      }
      prev[a.id].copy(a.position)
      traces[a.id].add(a.state)
      if(a.state==='line')count++
      if(a.seat>.1){
        assert(!used.has(a.place),'seat collision '+k+' '+a.place)
        used.add(a.place);seats[k].add(a.place)
        if(k==='orbit'||k==='swings')assert.notEqual(a.place,0)
      }
      if(a.state==='riding'){
        assert(Math.abs(a.up.lengthSq()-1)<.0001)
        assert(Math.abs(a.up.dot(a.forward))<.0001)
        assert(Number.isFinite(a.position.y))
      }
      if(i%5===0&&a.state==='line'){
        for(const b of s.all){
          if(b.id<=a.id||b.state!=='line')continue
          const d=a.position.distanceTo(b.position)
          if(d<near[k]){near[k]=d;pair[k]=[i*dt,a.id,b.id,...a.position.toArray(),...b.position.toArray()]}
        }
      }
    }
    range[s.key][0]=Math.min(range[s.key][0],count)
    range[s.key][1]=Math.max(range[s.key][1],count)
  }
}
console.log('Traffic',{actors:actors.length,range,near,jumps,walking,distinct:Object.fromEntries(keys.map(k=>[k,seats[k].size]))})
for(const k of keys){
  assert(jumps[k]<(k==='coaster'?1.31:k==='swings'?.72:.38),JSON.stringify(worst[k]))
  assert(walking[k]<.32,JSON.stringify(worst[k]))
  assert(range[k][0]>=8);assert(seats[k].size>14)
  assert(near[k]>.61,JSON.stringify(pair[k]))
}
for(const s of stations){
  for(const a of s.actors)for(const flag of ['line','admitted','boarding','riding','leaving','exit']){
    assert(traces[a.id].has(flag),s.key+' '+a.id+' missing '+flag)
  }
}
console.log('All ticket groups circulate')
