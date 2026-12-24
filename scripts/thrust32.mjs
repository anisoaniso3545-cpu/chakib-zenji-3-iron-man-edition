import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'
import data from '../models/generated/thrust32-data.js'
const h=createHero(new Scene()),a=new V,b=new V,shared=new Set()
const anchors=[...h.palms,...h.feet]
let frames=0,worst=1
for(const [quality,taps] of Object.entries({ultra:9,high:7,medium:5,low:4})){
 h.quality(quality)
 for(const [suit,kit] of suits.entries()){
  h.update(1/60,{suit,showcase:true})
  const e=[]
  for(let i=0;i<32;i++){
   h.update(1/60,{suit,fly:1,action:'idle',speed:kit.boost,boost:1,pathYaw:0,pathPitch:0,time:i/60})
   for(const [j,p] of anchors.entries()){
    const hardware=p.parent.getObjectByName(j<2?'Palm iris':'Heel iris')
    const gas=p.children[0]
    assert.equal(hardware.visible,taps>4)
    assert.equal(gas.children[0].material.uniforms.taps.value,taps)
    assert.equal(hardware.material.uniforms.tint,gas.children[0].material.uniforms.tint)
    assert(hardware.getWorldPosition(a).distanceTo(p.getWorldPosition(b))<.0002)
    if(i>22){
     const dot=a.set(0,-1,0).transformDirection(hardware.matrixWorld).dot(b.set(0,-1,0).transformDirection(gas.matrixWorld))
     assert(dot>.97,kit.title+' emitter offset '+dot)
     worst=Math.min(dot,worst)
    }
    shared.add(hardware.geometry)
    if(j===0)e.push(hardware.material.uniforms.deployment.value)
   }
   frames++
  }
  assert(e[0]<e[10]&&e[11]>e[24]&&e[24]>.5,kit.title+' actuator')
  h.update(1/30,{suit,showcase:true,statue:true})
  h.root.traverseVisible(o=>assert(!o.name.endsWith(' iris')))
 }
}
assert.equal(shared.size,1)
assert.equal(data.curve.length,25)
assert(data.open.length===data.rest.length&&data.groups.length===data.faces.length/3)
console.log('Nozzles OK', {frames,worst,triangles:data.groups.length})
