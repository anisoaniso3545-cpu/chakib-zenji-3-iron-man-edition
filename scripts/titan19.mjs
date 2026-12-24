// Asset integration and rig parity without a browser. Rendered views are
// covered separately by titan19-studio.mjs and gauntlet17.mjs.
import {Scene} from 'three'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const baseline=process.argv.includes('--classic')
if(baseline)globalThis.location={search:'?titan=0'}
const {createHero}=await import('../src/hero.js')
const {suits}=await import('../src/suits.js')
const {enabled19,model19}=await import('../src/assets19.js')
assert.equal(enabled19('titan'),!baseline,'Titan GLB absent or incorrect flag')
const rig=createHero(new Scene())
function capture(){
  let triangles=0,draws=0
  // Lazy panel construction may reorder siblings. Compare every visible mesh including its full transform.
  const hashes=[]
  rig.root.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.material!==rig.material)return
    const hash=createHash('sha256')
    const g=mesh.geometry
    assert(g.index)
    hash.update(JSON.stringify(mesh.matrixWorld.toArray()))
    for(const key of ['position','normal','plateIndex','zone'])hash.update(g.attributes[key].array)
    hash.update(g.index.array)
    const n=Math.min(g.index.count,g.drawRange.count)
    hash.update(String(n))
    hashes.push(hash.digest('hex'))
    triangles+=n/3
    draws++
  })
  return {triangles,draws,sha256:createHash('sha256').update(hashes.sort().join()).digest('hex')}
}
function pose(suit,extra={}){
  rig.update(1,{suit,time:1,showcase:true,...extra})
  return capture()
}
const states=[]
for(let s=0;s<suits.length;s++){
  const stand=pose(s)
  const open=pose(s,{assembly:.7})
  assert(rig.assembly.active)
  const locked=pose(s)
  assert(!rig.assembly.active)
  assert.deepEqual(stand,locked)
  states.push({stand,open})
  // Interrupt a second assembly by directly selecting the next suit.
  pose(s,{assembly:1.75})
}
if(baseline){
  process.stdout.write(JSON.stringify(states))
}else{
  const reference=JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'--classic']))
  for(let i=0;i<states.length;i++){
    for(const phase of ['stand','open']){
      assert.notEqual(states[i][phase].sha256,reference[i][phase].sha256,'Stale legacy body '+i)
      // Vector displays the two additional fins at rest as well as in flight.
      const extras=i===1?reference[i][phase].triangles-reference[0][phase].triangles:0
      assert.equal(states[i][phase].triangles,states[0][phase].triangles+extras,'Changed base suit '+i)
    }
  }
  const near=pose(0)
  assert.deepEqual(near,states[0].stand)
  const game=pose(0,{showcase:false,grounded:true})
  const far=pose(0,{statue:true})
  assert(near.triangles<reference[0].stand.triangles)
  assert(near.triangles>game.triangles&&game.triangles>far.triangles)
  assert.equal(near.draws,reference[0].stand.draws)
  assert.equal(near.draws,far.draws)
  for(const {geometry:g,material} of model19('titan')){
    assert(g.index.array.every(i=>i<g.attributes.position.count))
    for(const key of ['position','normal'])assert(g.attributes[key].array.every(Number.isFinite))
    assert(Number(material)>=0&&Number(material)<12)
  }
  for(const l of rig.limbs){
    assert.deepEqual(l.palm.position.toArray(),[0,-.058,-.048])
    assert.deepEqual(l.sole.position.toArray(),[0,-.14,0])
  }
  console.log('TITAN OK',{updated:suits.length,draws:near.draws,old:reference[0].stand.triangles,
    inspection:near.triangles,game:game.triangles,statue:far.triangles})
}

