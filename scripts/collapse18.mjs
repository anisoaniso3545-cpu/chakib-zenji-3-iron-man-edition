// Run from the project root. Compare the same physical time at three rates.
import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V,Raycaster} from 'three'
import {createBuildings} from '../src/buildings.js'

const hotel={id:433,x:32,z:248,w:32,d:64,style:1,floors:10}
const high={id:963,x:52,z:-248,w:56,d:56,style:1,floors:68}
const scene=new Scene(),blocks=createBuildings(scene,[hotel,high])
const down=new V(0,-1,0),push=new V(-1,-.2,0).normalize()
scene.userData.ground=()=>0
const find=prefix=>{
 const found=[]
 scene.traverse(m=>{if(m.name.startsWith(prefix))found.push(m)})
 return found
}
const broken=()=>[...find('Hinged facade'),...find('Toppled machinery')]
const shell=()=>find('Falling masonry')
const hit=(y=12)=>blocks.damage(new V(32,y,248),35,push)
const reset=()=>{
 blocks.reset()
 assert.equal(broken().length,0)
 assert.equal(shell().length,0)
 assert.equal(blocks.stats.area,0)
}
const tick=(hz,n)=>{for(let i=0;i<n;i++)blocks.update(1/hz)}
const pick=()=>blocks.ray(new V(32,18,310),new V(0,0,-1),105)
const summary=[]
for(const hz of [30,60,120]){
 reset()
 assert(pick())
 assert(hit()>0)
 // The instant breach still allows aiming at the roof during preparation.
 assert(!blocks.ray(new V(32,12,310),new V(0,0,-1),102))
 assert(blocks.ray(new V(32,60,248),down,30))
 tick(hz,1)
 reset()
 tick(hz,4)
 assert(!shell().length)
 assert(pick())
 hit()
 tick(hz,Math.round(hz*.2))
 const group=shell()
 assert(group.length>3&&group.length<=12)
 const first=group[0],distance=group.map(m=>m.position.distanceTo(first.position))
 tick(hz,Math.round(hz*.3))
 assert(group.some(m=>m.geometry.drawRange.count!==0))
 for(const [i,m] of group.entries()){
   if(!m.parent||!m.geometry.drawRange.count)continue
   assert.equal(m.scale.y,1)
   assert(m.quaternion.angleTo(first.quaternion)<1e-6,'early split above intact supports')
   assert(Math.abs(m.position.distanceTo(first.position)-distance[i])<1e-5,'relative stretch')
 }
 const poses=new Map(),swung=new Set()
 let peak=0
 for(let i=0;i<hz*8;i++){
   tick(hz,1)
   peak=Math.max(peak,broken().length)
   for(const m of find('Hinged facade')){
     if(!poses.has(m))poses.set(m,m.quaternion.clone())
     if(m.quaternion.angleTo(poses.get(m))>.58)swung.add(m)
   }
 }
 assert(swung.size>=3&&peak<=48)
 assert(!shell().length)
 const loads=find('Toppled machinery')
 assert(loads.length>=4)
 scene.updateMatrixWorld()
 for(const m of loads){
   const verts=m.geometry.attributes.position
   let low=Infinity,top=-Infinity
   for(let j=0;j<verts.count;j++){
     const y=new V().fromBufferAttribute(verts,j).applyMatrix4(m.matrixWorld).y
     low=Math.min(low,y);top=Math.max(top,y)
   }
   assert(Math.abs(low-4)<.01,'equipment lost contact with the surviving shop')
   assert(top-low<10,'vent acting as an invisible lever')
 }
 const beam=new Raycaster(new V(),down)
 let found=false
 for(const m of loads){
   const pt=m.position.clone().setY(60)
   beam.set(pt,down)
   const hits=beam.intersectObjects(broken(),false)
   if(!hits.length)continue
   const target=blocks.ray(pt,down,100)
   assert(target?.moving&&Math.abs(target.distance-hits[0].distance)<.001,'unable to hit visible metal')
   const pos=hits[0].object.position.clone()
   assert(blocks.damage(target.point,4.2,down)>0)
   tick(hz,Math.ceil(hz*.25))
   assert(hits[0].object.position.distanceTo(pos)>.02,'secondary impulse')
   found=true;break
 }
 assert(found)
 tick(hz,hz*40)
 assert(!broken().length)
 reset()
 // Another hit during the pressure pulse must drain the pending job once.
 hit()
 hit(22)
 assert.equal(blocks.stats.collapses,1)
 tick(hz,2)
 assert(shell().length<=12)
 reset()
 blocks.damage(new V(52,181,-248),43,push)
 tick(hz,hz/2)
 const crown=shell()
 assert(crown.length>1&&crown.length<=12)
 const aim=blocks.ray(new V(52,300,-248),down,55)
 assert(aim?.moving,'lost the tower above the breach')
 tick(hz,hz*9)
 assert(!shell().length)
 assert(broken().length>0)
 const old=broken()
 tick(hz,hz*8)
 let tested=false
 for(let i=0;i<hz*12;i++){
   tick(hz,1)
   for(const m of broken()){
     const range=m.geometry.drawRange.count
     assert(range>0,'an invisible collider survived')
     if(!tested&&range<m.geometry.index.count){
       const pos=m.position.clone()
       blocks.damage(pos,2.2,down)
       tick(hz,4)
       assert(m.position.equals(pos),'retiring debris was reactivated')
       tested=true
     }
   }
 }
 assert(tested)
 tick(hz,hz*30)
 assert(old.every(m=>!m.parent))
 assert(!broken().length)
 summary.push({hz,swung:swung.size,peak,loads:loads.length})
}
reset()
blocks.dispose()
assert(!scene.children.length)
console.log('CONTACT OK',summary)
