import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createBuildings} from '../src/buildings.js'

const lot={id:433,x:32,z:248,w:32,d:64,style:1,floors:10}
const front=new V(0,0,-1),left=new V(-1,0,0),origin=new V(32,3,300)
const scene=new Scene(),world=createBuildings(scene,[lot])
const marks=scene.getObjectByName('Impact traces')
const slabs=scene.getObjectByName('Fallen cornices')
const pos=marks.geometry.getAttribute('position'),mask=marks.geometry.getAttribute('color')
const towers=scene.children.filter(m=>m.geometry?.attributes.skinUVW)
const trace=(r=0)=>world.ray(origin,front,50,r)
const parts=()=>scene.children.filter(m=>m.name.startsWith('Falling masonry')||m.name.startsWith('Rooftop load'))
const bytes=towers.reduce((n,m)=>{
 const {color,normal,position}=m.geometry.attributes
 assert(color.normalized&&normal.normalized)
 assert(color.array instanceof Uint8Array&&normal.array instanceof Int8Array)
 assert.equal(position.count*6,color.array.byteLength+normal.array.byteLength)
 return n+position.count*18
},0)
assert(bytes>0)
const pristine=towers.map(m=>m.geometry.index.array.slice())
let chip=0,river=0,land=0,settle=0
scene.userData.onFloorImpact=()=>{land++}
scene.userData.onRiverImpact=p=>{assert(p.y< -4);river++}
scene.userData.onChipSplash=()=>{chip++}
scene.userData.onCollapse=(_,__,phase)=>{if(phase==='settle')settle++}
function reset(){
 world.reset()
 assert.equal(parts().length,0)
 assert.equal(marks.visible,false)
 assert.equal(marks.geometry.drawRange.count,0)
 assert.equal(world.stats.collapses,0)
 assert.equal(world.damagedArea,0)
 assert.equal(world.stats.area,0)
 assert.equal(slabs.count,0)
 chip=river=land=settle=0
}
function collapse(){
 const first=trace()
 assert(first?.building)
 assert(world.damage(first.point,98,front,first)>0)
 assert(parts().length>=4)
 assert.equal(world.stats.area,lot.w*lot.d*lot.floors)
 assert.equal(world.stats.collapses,1)
 world.damage(first.point,98,front,first)
 assert.equal(world.stats.area,lot.w*lot.d*lot.floors,'a second hit counted destroyed floors again')
}
assert(!world.scuff(trace(.48),78,.48),'grazing the hotel canopy must not leave a floating mark')
origin.y=22
const absolute=trace(),swept=trace(.48)
assert.equal(world.scuff(swept,0,.48),false)
assert.equal(world.scuff(swept,78,.48),true)
assert(marks.visible)
assert.equal(world.scuff(swept,78,.48),false,'repeated contact should share a mark')
assert.equal(world.stats.area,0)
assert.equal(world.stats.collapses,0)
assert.equal(parts().length,0)
assert.equal(trace().distance,absolute.distance)
assert(Math.abs(pos.getZ(0)-absolute.point.z-.012)<.001,'scuff landed at the sphere centre')
assert.equal(mask.getX(0),1)
for(let i=0;i<120;i++){
 const hit=world.ray(new V(65,8.5+i%30,228+Math.floor(i/30)*4),left,32,.48)
 assert(hit?.building)
 assert(world.scuff(hit,43,.48))
}
assert.equal(marks.geometry.drawRange.count,marks.geometry.index.count,'scar storage must be bounded')
for(const [i,t] of towers.entries())assert.deepEqual(t.geometry.index.array,pristine[i])
origin.y=3
collapse()
assert(!marks.visible,'wall scratches remained suspended after loss of support')
reset()

const landings=[],dunks=[]
for(const hz of [30,60,120]){
 scene.userData.ground=(x,z)=>Math.abs(x-34)<12&&Math.abs(z-248)<9?-1.35:0
 collapse()
 for(let f=0;f<6*hz;f++)world.update(1/hz)
 assert.equal(parts().length,0)
 assert(land>4&&settle===1)
 assert.equal(river,0)
 assert(marks.visible&&marks.geometry.drawRange.count>0)
 const vertices=marks.geometry.drawRange.count/(5*5*6)*36
 for(let i=0;i<vertices;i++){
   const h=scene.userData.ground(pos.getX(i),pos.getZ(i))
   assert(Math.abs(pos.getY(i)-h-.018)<.0002)
   assert.equal(mask.getX(i),0)
 }
 const version=pos.version
 for(let f=0;f<hz;f++)world.update(1/hz)
 assert.equal(version,pos.version,'sleeping impacts should not request GPU uploads')
 landings.push([hz,land,vertices/36])
 reset()

 // Place the same footprint on water to exercise every branch, not just
 // whichever corner happens to break toward the river from a natural lot.
 scene.userData.ground=()=>-5
 collapse()
 let depth=0,partsBefore=0
 for(let f=0;f<6*hz;f++){
   world.update(1/hz)
   const visible=parts()
   if(!river)partsBefore=visible.length
   for(const p of visible){
     assert.equal(p.scale.y,1,'a submerged wing flattened before sinking')
     depth=Math.min(depth,p.position.y)
   }
 }
 assert(partsBefore>=4&&river===partsBefore)
 assert.equal(land,0)
 assert.equal(settle,0)
 assert.equal(parts().length,0)
 assert(depth< -8)
 assert.equal(marks.visible,false)
 assert(chip<=20)
 assert.equal(slabs.count,0)
 dunks.push([hz,river,chip,+depth.toFixed(2)])
 reset()
}
scene.userData.ground=(_,z)=>z>248?-5:0
collapse()
for(let f=0;f<420;f++)world.update(1/60)
assert(land>0&&river>0&&settle===1)
for(let i=0;i<marks.geometry.drawRange.count/(5*5*6)*36;i++)
  assert(pos.getZ(i)<=248,'a skid mark extended onto water')
assert(slabs.instanceMatrix.array.every(Number.isFinite))
const mixed=[land,river]
reset()
world.dispose()
assert.equal(scene.children.length,0)
console.log('DEBRIS OK',{landings,dunks,mixed,hotelBytesSaved:bytes})
