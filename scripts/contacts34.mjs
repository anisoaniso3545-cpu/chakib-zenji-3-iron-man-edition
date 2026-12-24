import * as T from 'three'
import {strict as assert} from 'node:assert'
import {readUnit} from '../src/fleet33-loader.js'
import {fleet33} from '../src/fleet33.js'
import {pick34,multiplier34} from '../src/contacts34.js'
const V=T.Vector3,world=new T.Matrix4(),point=new V(),offset=new V()
const s=new T.Scene(),fleet=fleet33(s),eye=new V(0,80,0)
const actors=['capital','fighter','bike','spear','blade','archer'].map((kind,i)=>({kind,pos:new V(i*2,80,4),ground:i>2,attack:.55,death:0,damage:0,speed:5,yaw:.73,pitch:.16,roll:.13,seed:i}))
const seen=new Set(),zones=new Set()
let shots=0
for(const [q,d] of [['ultra',0],['high',35],['low',332],['ultra',975]]){
 eye.z=d;fleet.update(.132,actors,eye,q)
 for(const u of actors){
   const {pos,part,idx}=readUnit(u.kind,u.lod34)
   const range=d?d:15
   for(let j=0;j<idx.length;j+=3*Math.max(1,Math.floor(idx.length/3/53))){
     const k=part[idx[j]*3]
     world.multiplyMatrices(u.matrix34,u.joints34[k])
     point.setScalar(0)
     for(let v=0;v<3;v++)point.add(offset.fromArray(pos,idx[j+v]*3))
     point.multiplyScalar(1/3).applyMatrix4(world)
     const dir=offset.set(Math.sin(1+j),Math.cos(.43*j),-.42).normalize()
     const o=point.clone().addScaledVector(dir,-range)
     const h=pick34(u,o,dir,range+.02)
     assert(h&&h.unit===u&&h.distance<=range+.02&&Number.isFinite(h.normal.length()),u.kind+' '+k+' '+u.lod34+' '+j)
     assert(!pick34(u,o,dir,h.distance-.1),'hit behind obstruction')
     assert(multiplier34(u,h.zone)>0)
     seen.add(u.kind)
     if(u.kind==='capital')zones.add(h.zone)
     shots++
   }
 }
}
assert.equal(seen.size,6)
assert(zones.has(0)&&zones.has(11)&&[15,16,17,18].some(k=>zones.has(k)))
console.log({shots,zones:[...zones],seen:[...seen]})
fleet.dispose()
