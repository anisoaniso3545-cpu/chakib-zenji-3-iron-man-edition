import {Scene,Vector3 as V} from 'three'
import {strict as assert} from 'node:assert'
import {existsSync} from 'node:fs'
async function profile(file){
 const {createBuildings}=await import(file)
 const lot={id:433,x:32,z:248,w:32,d:64,style:1,floors:10}
 const scene=new Scene(),blocks=createBuildings(scene,[lot])
 scene.userData.ground=()=>0
 const shards=scene.children.filter(m=>m.isInstancedMesh&&m.geometry.userData.base!==undefined)
 assert(shards.length>=4)
 blocks.damage(new V(32,12,248),35,new V(-1,-.2,0).normalize())
 let radius=0,peak=0,outside=0,p90=0
 for(let i=0;i<240;i++){
   blocks.update(1/60)
   const ranges=[]
   for(const m of shards){
     const a=m.instanceMatrix.array
     for(let j=12;j<m.count*16;j+=16){
       const x=Math.max(0,Math.abs(a[j]-32)-16),z=Math.max(0,Math.abs(a[j+2]-248)-32)
       ranges.push(Math.hypot(x,z))
     }
   }
   ranges.sort((a,b)=>a-b)
   peak=Math.max(peak,ranges.length+(scene.getObjectByName("Glazing and aggregate")?.geometry.instanceCount||0))
   radius=Math.max(radius,ranges.at(-1)||0)
   outside=Math.max(outside,ranges.filter(d=>d>10).length)
   p90=Math.max(p90,ranges[Math.floor(ranges.length*.9)]||0)
 }
 blocks.dispose()
 return {peak,radius,outside,p90}
}
const current=await profile('../src/buildings.js')
const before=existsSync('test/v30/previous/buildings.js')?await profile('./v30/previous/buildings.js'):{peak:1111}
console.log({current,before,ratio:current.peak/before.peak})
assert(current.peak>=before.peak*3&&current.peak<=before.peak*4)
