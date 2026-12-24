import {polish} from './titanSurface.js'
import * as T from 'three'
import data from '../models/generated/portal33-data.js'

// Blender emits one indexed sector per moving assembly. Bake the sectors once,
// keeping the rotation speed and light mask on vertices. One draw per tower,
// one for all three orbital arrays. The existing effects own the disc and beam.
const palette=data.colors.map(([hex,m,r,flux])=>{
 const color=new T.Color(hex)
 return [Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255),Math.round(m*255),Math.round(r*255),flux]
})
function geometry(key,armor){
 const sections=data[key].slice().sort((a,b)=>a[2]-b[2]),ring=key==='gate'
 const count=sections.reduce((s,[n,,,v])=>s+n*v,0)
 const indexCount=sections.reduce((s,[n,,,,f])=>s+n*f,0)
 const p=new Float32Array(count*3),c=new Uint8Array(count*3),a=new Float32Array(count*2)
 const normals=new Int8Array(count*3),alloys=new Uint8Array(count*2)
 const indices=count<65535?new Uint16Array(indexCount):new Uint32Array(indexCount)
 let k=0,ix=0,main=0
 for(const [repeat,speed,detail,verts,faces,packed] of sections){
   const raw=atob(packed),bytes=new Uint8Array(raw.length)
   for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j)
   const view=new DataView(bytes.buffer)
   for(let i=0;i<repeat;i++){
     const angle=i*2*Math.PI/repeat,cos=Math.cos(angle),sin=Math.sin(angle)
     // Two sixfold static assemblies from portal33.py, including their
     // service hardware. The rotating vanes and feet stay with the spine.
     if(armor&&repeat===6&&!speed&&(verts===860||verts===1268))
       armor.push({first:ix,end:ix+faces,side:i,detail})
     for(let j=0;j<faces;j++)indices[ix++]=k+view.getUint16(10*verts+j*2,true)
     for(let j=0;j<10*verts;j+=10){
       const x=view.getInt16(j,true)/256,y=view.getInt16(j+2,true)/256,z=view.getInt16(j+4,true)/256
       const u=x*cos-y*sin,v=x*sin+y*cos
       p[3*k]=u;p[3*k+1]=ring?v:z;p[3*k+2]=ring?z:-v
       const dx=view.getInt8(j+6),dy=view.getInt8(j+7),dz=view.getInt8(j+8)
       const du=Math.round(dx*cos-dy*sin),dv=Math.round(dx*sin+dy*cos)
       normals[3*k]=du;normals[3*k+1]=ring?dv:dz;normals[3*k+2]=ring?dz:-dv
       const mat=palette[bytes[j+9]]
       c[3*k]=mat[0];c[3*k+1]=mat[1];c[3*k+2]=mat[2]
       alloys[k*2]=mat[3];alloys[k*2+1]=mat[4]
       a[k*2]=speed;a[k*2+1]=mat[5]
       k++
     }
   }
   if(!detail)main=ix
 }
 const geo=new T.BufferGeometry()
 geo.setIndex(new T.BufferAttribute(indices,1))
 geo.setAttribute('position',new T.BufferAttribute(p,3))
 geo.setAttribute('normal',new T.BufferAttribute(normals,3,true))
 geo.setAttribute('color',new T.BufferAttribute(c,3,true))
 geo.setAttribute('drive33',new T.BufferAttribute(a,2))
 geo.setAttribute('alloy33',new T.BufferAttribute(alloys,2,true))
 geo.userData.main=main
 geo.computeBoundingSphere()
 return geo
}
// Within each mesh only the last index range contains tiny fasteners and louvers.
// Update the draw range per draw so that all six relays share the same buffers.
const center=new T.Vector3(),eye=new T.Vector3()
function distanceLOD(renderer,scene,camera,geometry){
 center.copy(geometry.boundingSphere.center).applyMatrix4(this.matrixWorld)
 eye.setFromMatrixPosition(camera.matrixWorld)
 const threshold=this.userData.detailRange*this.userData.factor
 geometry.setDrawRange(0,center.distanceToSquared(eye)<threshold*threshold?geometry.index.count:geometry.userData.main)
}
function finish(clock,ring){
 const mat=new T.MeshPhysicalMaterial({roughness:.24,metalness:.85,clearcoat:.4,clearcoatRoughness:.16,vertexColors:true,emissive:0x6da4ff,emissiveIntensity:0})
 mat.customProgramCacheKey=()=>ring?'gate33':'spire33'
 mat.onBeforeCompile=shader=>{
   shader.uniforms.uRotor33=clock
   const plane=ring?'xy':'zx'
   shader.vertexShader='attribute vec2 alloy33,drive33; uniform vec3 uRotor33; varying vec3 vFlux33; varying vec2 vAlloy33;\n'+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`
     #include <beginnormal_vertex>
     float t33=drive33.x*uRotor33.x;
     float c33=cos(t33), s33=sin(t33);
     mat2 rot33=mat2(c33,s33,-s33,c33);
     objectNormal.${plane}=rot33*objectNormal.${plane};
     vAlloy33=alloy33;
     vFlux33=color.rgb*drive33.y*uRotor33.y;
    `)
    .replace('#include <begin_vertex>',`
     #include <begin_vertex>
     transformed.${plane}=rot33*transformed.${plane};
     ${ring?'transformed.z+=drive33.x*24.*uRotor33.z;':`
       if(drive33.x<0.) transformed.y-=7.0*uRotor33.z;
       if(drive33.x>.7) transformed.y+=.36*sin(1.7*uRotor33.x);
     `}
    `)
   shader.fragmentShader='varying vec3 vFlux33; varying vec2 vAlloy33;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=vAlloy33.y;')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=vAlloy33.x;')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vFlux33;')
 }
 return polish(mat,{scale:.35,strength:1})
}
export function portal33(hole){
 const gateClock={value:new T.Vector3()},towerClock={value:new T.Vector3()}
 const ring=new T.Mesh(geometry('gate'),finish(gateClock,true))
 ring.name='Aperture | three orbital arrays'
 ring.userData.detailRange=460;ring.userData.factor=1
 ring.onBeforeRender=distanceLOD
 hole.add(ring)
 const armor=[],relay=geometry('relay',armor),hub=geometry('hub')
 const pylons=Array.from({length:10},(_,i)=>{
   const m=new T.Mesh(i===6?hub:relay,finish(towerClock,false))
   m.name=i===6?'Axiom':'Thistle '+(i+1)
   m.userData.detailRange=i===6?260:155;m.userData.factor=1
   m.onBeforeRender=distanceLOD
   return m
 })
 let unlock=-1,last=-1
 function tick(age,seal,locked,quality='ultra'){
   const f=quality==='low'?0:quality==='medium'?.44:quality==='high'?.85:1
   ring.userData.factor=f
   for(const p of pylons)p.userData.factor=f
   if(locked||age<last)unlock=-1
   else if(unlock<0)unlock=age
   last=age
   const drop=unlock<0?0:T.MathUtils.smoothstep(age-unlock,0,.92)
   gateClock.value.set(age+seal*seal*9,1+.11*Math.sin(age*3)+seal*2,seal)
   towerClock.value.set(age+.25*Math.sin(age),1+.15*Math.sin(age*3.4),drop)
 }
 return {pylons,tick,towerClock,armor}
}
