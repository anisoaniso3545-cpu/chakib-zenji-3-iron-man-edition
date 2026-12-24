import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'
const h=createHero(new Scene()),p=new V()
const groups={head:h.head,body:h.spine,hip:h.hip}
for(const [i,l] of h.limbs.entries())for(const k of ['arm','elbow','wrist','knuckles','tips','guard','knee','boot','thigh'])groups[k+i]=l[k]
const meshes=Object.entries(groups).flatMap(([name,g])=>g.children.filter(m=>m.isMesh&&m.material===h.material).map(m=>[name,m]))
function floor(){
 let min=3,name='',bottom=3,other=3,heel=3
 for(const [k,m] of meshes){
   const b=m.geometry.attributes.position.array,e=m.matrixWorld.elements
   let y=5
   for(let j=0;j<b.length;j+=3)y=Math.min(y,e[1]*b[j]+e[5]*b[j+1]+e[9]*b[j+2]+e[13])
   if(k==='boot0')bottom=Math.min(bottom,y)
   if(k==='boot1')heel=Math.min(heel,y)
   if(!k.startsWith('boot'))other=Math.min(other,y)
   if(y<min){min=y;name=k}
 }
 return {min,name,bottom,heel,other}
}
const worst={min:4},n=60
for(let suit=0;suit<suits.length;suit++){
 h.update(0,{showcase:true,suit})
 for(let i=0;i<=n;i++){
  const t=i/n
  h.update(.91/n,{action:'backroll',phase:t,suit,grounded:true,time:t})
  const a=floor()
  assert(a.min>-.003,'Underground: '+JSON.stringify({a,t,suit}))
  if(a.min<worst.min)Object.assign(worst,a,{suit,t})
  if(process.argv[2]&&suit===0&&i%2===0)console.log(i,a.name,+a.min.toFixed(3),+a.other.toFixed(3),+h.head.getWorldPosition(p).y.toFixed(3))
 }
}
console.log('ROLL',worst)
for(let sign of [1,-1])for(let suit=0;suit<suits.length;suit++){
 h.update(0,{showcase:true,suit})
 for(let i=0;i<42;i++)h.update(1/60,{time:i/60,suit,skateSide:sign,skate:1,grounded:true})
 const feet=h.feet.map(f=>f.getWorldPosition(new V()))
 assert(feet[0].distanceTo(feet[1])>.91&&feet.every(p=>Math.abs(p.y)<.003))
 assert(floor().min>-.003)
 if(!suit)console.log('SKATE',sign,floor(),h.feet.map(f=>f.getWorldPosition(new V()).toArray().map(x=>+x.toFixed(3))))
}
