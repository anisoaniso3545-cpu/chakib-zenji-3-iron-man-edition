// Flight exhaust comes from the actual emitter frames. No decorative strands
// should be attached to a pilot in free flight. Strike and shot arcs remain.
import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'
const h=createHero(new Scene()),a=new V,b=new V()
const anchors=[...h.palms,...h.feet],fields=new Set(),variants=new Set()
let samples=0,minDot=1,triangles=0,draws=0
for(const [suit,kit] of suits.entries()){
  h.update(1/30,{suit,showcase:true})
  const lengths=[]
  for(const [speed,boost] of [[0,0],[kit.cruise,0],[kit.boost,1]]){
    const state={suit,fly:1,action:'idle',speed,boost,pathYaw:0,pathPitch:0}
    let length=0
    for(let i=0;i<36;i++){
      h.update(1/30,{...state,time:i/30})
      if(i<30)continue
      let budget=0,count=0
      for(const [id,p] of anchors.entries()){
        const nozzle=p.children[0]
        assert(nozzle.visible)
        assert(a.setFromMatrixPosition(p.matrixWorld).distanceTo(b.setFromMatrixPosition(nozzle.matrixWorld))<.0001)
        const dot=a.set(0,-1,0).transformDirection(nozzle.matrixWorld)
          .dot(b.set(0,id<2?0:-1,id<2?-1:0).transformDirection(p.matrixWorld))
        assert(dot>.97,kit.title+' emitter '+id+' angle '+dot)
        minDot=Math.min(minDot,dot)
        const found=[]
        p.traverseVisible(o=>{
          if(!o.isMesh)return
          found.push(o.material.name)
          assert(o.material.transparent&&!o.material.depthWrite)
          budget+=o.geometry.index.count/3
          count++
        })
        assert.deepEqual(found,['Ion plume','Nozzle bloom'])
        const uniforms=nozzle.children[0].material.uniforms
        fields.add(uniforms.noiseField.value)
        assert(uniforms.intensity.value>0&&uniforms.intensity.value<=1)
        assert(nozzle.scale.x>0&&nozzle.scale.x===nozzle.scale.z)
        assert(nozzle.scale.y>0&&nozzle.scale.y<4)
        length+=nozzle.scale.y
        samples++
      }
      assert.equal(count,8)
      assert(budget<=64)
      draws=Math.max(draws,count);triangles=Math.max(triangles,budget)
    }
    lengths.push(length)
  }
  assert(lengths[0]<lengths[1]&&lengths[1]<lengths[2],kit.title+' thrust envelope')
  variants.add(lengths.join('|'))
  h.update(1/30,{suit,showcase:true,statue:true})
  h.root.traverseVisible(m=>assert(m.material?.name!=='Ion plume'&&m.material?.name!=='Nozzle bloom'))
}
assert.equal(fields.size,1)
assert.equal(variants.size,suits.length)
console.log('JET OK',{suits:suits.length,samples,minDot,draws,triangles,fields:fields.size})