import {hulls} from '../models/generated/fleet33-data.js'

// Convert just the requested LOD, once per pool. This costs no startup time in
// other modes. Guides and Blender-only source never enter the web bundle.
const loaded=new Map()
export function readUnit(kind,fine){
 const key=kind+'#'+fine
 if(loaded.has(key))return loaded.get(key)
 const hero=fine==='hero'
 const str=atob(hulls[kind+(hero?'_hero':fine?'':'_far')])
 const bytes=new Uint8Array(str.length)
 for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i)
 const reader=new DataView(bytes.buffer)
 const wide=reader.getUint16(0,true)===65535,header=wide?10:6
 const n=wide?reader.getUint32(6,true):reader.getUint16(0,true),m=reader.getUint16(2,true),scale=reader.getUint16(4,true)
 const pos=new Float32Array(3*n),tint=new Uint16Array(3*n),part=new Float32Array(3*n)
 const norm=new Int8Array(3*n)
 let offset=header+8*m
 for(let j=0;j<3*n;j+=3,offset+=hero?12:11){
   const palette=header+8*bytes[offset+9]
   const cavity=hero?.14+.86*bytes[offset+11]/255:1
   for(let c=0;c<3;c++){
     pos[j+c]=reader.getInt16(offset+2*c,true)/scale
     norm[j+c]=reader.getInt8(offset+6+c)
     tint[j+c]=cavity*reader.getUint16(palette+2*c,true)
   }
   part[j]=bytes[offset+10]
   part[j+1]=bytes[palette+6]/32
   part[j+2]=bytes[palette+7]/255
 }
 const width=wide?4:2, ArrayType=wide?Uint32Array:Uint16Array
 const idx=new ArrayType((bytes.length-offset)/width)
 for(let i=0;i<idx.length;i++,offset+=width)idx[i]=wide?reader.getUint32(offset,true):reader.getUint16(offset,true)
 const result={pos,tint,norm,part,idx}
 loaded.set(key,result)
 return result
}
