// Capture the original attachment transforms and the surrounding body shell
// for the editable .blend. The GLB contains only manufactured replacement parts.
import {Scene} from 'three'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
globalThis.location={search:'?titan=0'}
const {createHero}=await import('../src/hero.js')
const rig=createHero(new Scene())
rig.update(1,{suit:0,showcase:true})
const transforms={},context=[]
function capture(key,joint,solid=false){
  transforms[key]=joint.matrixWorld.toArray()
  if(!solid)return
  const mesh=joint.children.find(m=>m.isMesh&&m.material===rig.material)
  const {attributes:a,index}=mesh.geometry
  context.push({key,position:Array.from(a.position.array,v=>+v.toFixed(7)),paint:Array.from(a.plateIndex.array),index:[...index.array]})
}
capture('head',rig.head)
capture('spine',rig.spine,true)
capture('hip',rig.hip,true)
for(const l of rig.limbs){
  for(const key of ['wrist','guard','elbow','arm','thigh','knee','boot','knuckles','tips','distal','thumb','thumbTip']){
    capture(key+l.s,l[key],!['wrist','guard','elbow'].includes(key))
  }
  for(const [key,name] of [['scoop','Cooling louver'],['hatch','Back shutter']]){
    capture(key+l.s,rig.spine.children.find(o=>o.name===name&&o.position.x*l.s>0))
  }
}
const folder=resolve('artifacts/v19/titan')
mkdirSync(folder,{recursive:true})
writeFileSync(resolve(folder,'rig.json'),JSON.stringify({transforms,context}))

