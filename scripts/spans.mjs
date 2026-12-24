import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createBuildings} from '../src/buildings.js'
import {harbor} from '../src/harbor.js'
import {runway as deck} from '../src/runway.js'

const office={id:393,x:deck.x,z:deck.z,w:48,d:52,style:0,floors:deck.top/4}
const scene=new Scene(),world=createBuildings(scene,[office])
const up=new V(0,1,0),down=new V(0,-1,0)
const spans=()=>scene.children.filter(m=>m.name.startsWith('Falling launch span '))
function floorAt(z,x=deck.x){
  return world.ray(new V(x,deck.top+3,z),down,6)
}
function testRun(){
  for(let z=deck.exit+.5;z<=171;z+=.75){
    const deckHit=floorAt(z),roof=world.ray(new V(deck.x,deck.top+3,z),up,32)
    assert.equal(deckHit?.id,office.id)
    assert(Math.abs(deckHit.point.y-deck.top-.17)<.005)
    assert(roof&&roof.distance>4)
  }
  assert(!floorAt(deck.exit-.8))
}
testRun()
const hits=[],port=harbor(scene),still=new V(),home=new V(125,40,0)
const impact=scene.userData.onRiverImpact
let splashes=0
scene.userData.onRiverImpact=(p,s)=>{
  assert(p.y< -4&&p.z<72)
  impact(p,s)
  splashes++
}
for(const hz of [30,60,120]){
  // One side takes a local hit. The opposite support and deck still carry load.
  const rail=world.ray(new V(deck.x,deck.top+5,84),new V(1,0,0),16)
  assert(rail?.building)
  assert(world.damage(rail.point,.53,new V(1,0,0),rail)>0)
  assert.equal(spans().length,0)
  assert(floorAt(24))
  world.reset()
  // Cut across the whole section. Track actual moving collision surfaces.
  const hole=floorAt(108)
  assert(world.damage(hole.point,12.5,down,hole)>10)
  const count=spans().length
  assert(count>=4)
  const start=spans().at(-1).position.clone()
  for(let i=0;i<Math.round(.92*hz);i++)world.update(1/hz)
  const foot=world.ray(new V(deck.x,deck.top+3,37),down,21)
  assert(foot&&foot.point.y<deck.top-1&&Math.abs(foot.normal.z)>.1,'Loose span stayed at deck level')
  assert(floorAt(146))
  const span=spans().at(-1)
  assert(span.position.y<start.y-2)
  // Target a diagonal brace in its displaced local frame. The canopy
  // is higher and would give a different normal if the rib was skipped.
  const first=deck.exit+deck.spacing*.5
  const k=1+1.86*(133-first)/116
  const beamOrigin=new V(2.68*k,3.8*k,first-start.z-1.76).applyQuaternion(span.quaternion).add(span.position)
  const beamDir=up.clone().applyQuaternion(span.quaternion)
  const rib=world.ray(beamOrigin,beamDir,3.5*k)
  assert(rib&&Math.abs(rib.normal.dot(beamDir))>.69&&Math.abs(rib.normal.dot(beamDir))<.72)
  assert(world.damage(rib.point,.31,beamDir,rib)>0)
  const pos=span.position.clone().addScaledVector(up,3)
  const falling=world.ray(pos,down,7)
  assert(falling&&falling.point.y<deck.top-1)
  assert(world.damage(falling.point,1.56,new V(0,0,-1),falling)>0)
  const before=splashes
  let maxSpray=0
  for(let i=0;i<5*hz;i++){
    world.update(1/hz);port.update(1/hz,home,still,false)
    maxSpray=Math.max(maxSpray,port.stats.spray)
  }
  assert(splashes-before>=2&&maxSpray>70)
  port.reset()
  assert.equal(spans().length,0)
  assert(!floorAt(30))
  assert(floorAt(146))
  hits.push([hz,count,falling.point.y,maxSpray])
  world.reset()
  testRun()
}
assert(Math.max(...hits.map(x=>x[2]))-Math.min(...hits.map(x=>x[2]))<.75)
world.dispose()
console.log('SPAN OK',hits)
