// The GPU draws one instanced rig per LOD. Pick against the same indexed
// triangle stream, in bind space. Each rigid channel has its own inverse.
// Contiguous face runs follow the Blender lofts, so short runs have tight boxes.
import {Ray,Vector3 as V,Matrix4,Box3,Triangle} from 'three'
import {readUnit} from './fleet33-loader.js'
import {gone34} from './fleet33-craft.js'

const books=new WeakMap(),a=new V(),b=new V(),c=new V(),probe=new V(),delta=new V()
const inverse=new Matrix4(),world=new Matrix4(),line=new Ray()
const bounds={capital:49,fighter:9,bike:4,archer:4,spear:4,blade:4}
function index(model){
 const {idx,pos,part}=model,groups=[]
 let run
 for(let j=0;j<idx.length;j+=3){
   const key=part[3*idx[j]]
   const group=groups[key]??={key,box:new Box3(),runs:[]}
   if(!run||key!==run.key||j-run.start>=144){
      run={key,box:new Box3(),start:j,end:j}
      group.runs.push(run)
   }
   for(let h=0;h<3;h++)run.box.expandByPoint(a.fromArray(pos,idx[j+h]*3))
   run.end+=3
 }
 const list=groups.filter(Boolean)
 for(const g of list)for(const r of g.runs)g.box.union(r.box)
 books.set(model,list)
 return list
}
export function pick34(u,o,d,limit){
 const wide=bounds[u.kind]
 delta.subVectors(u.pos,o)
 const t=Math.max(0,Math.min(limit,delta.dot(d)))
 if(delta.addScaledVector(d,-t).lengthSq()>wide*wide)return null
 const model=readUnit(u.kind,u.lod34),{idx,pos}=model,book=books.get(model)??index(model)
 let pick=null
 for(const {box,key,runs} of book){
   if(u.kind==='capital'&&gone34(u,key))continue
   world.multiplyMatrices(u.matrix34,u.joints34[key])
   if(Math.abs(world.determinant())<.000001)continue
   inverse.copy(world).invert()
   line.origin.copy(o).applyMatrix4(inverse);line.direction.copy(d).transformDirection(inverse)
   if(!line.intersectsBox(box))continue
   for(const r of runs){
     if(!line.intersectsBox(r.box))continue
     for(let j=r.start;j<r.end;j+=3){
       a.fromArray(pos,idx[j]*3);b.fromArray(pos,idx[j+1]*3);c.fromArray(pos,idx[j+2]*3)
       if(!line.intersectTriangle(a,b,c,false,probe))continue
       const distance=probe.applyMatrix4(world).distanceTo(o)
       if(distance>limit)continue
       const normal=Triangle.getNormal(a,b,c,new V()).transformDirection(world)
       if(normal.dot(d)>0)normal.negate()
       pick={point:probe.clone(),normal,distance,invasion:true,unit:u,zone:key}
       limit=distance
     }
   }
 }
 return pick
}
export function multiplier34(u,k){
 if(u.kind==='capital'){
   if(k===13||k===14)return .74
   if(k===0||k===12)return u.damage>=.63?1.8:1.04
   if(k>=15||k>=9&&k<=11)return .79
   return k===3||k===5||k===7?1.14:1
 }
 if(u.ground)return k===2?1.7:k===1?1.06:.84
 if(u.kind==='bike'&&k>=1&&k<=3)return 1.32
 return k===4||k===5?.78:1
}
