import * as T from 'three'
import data from '../models/generated/district32-data.js'

// One indexed, vertex-painted mesh per fixture, shared across every block.
// The separate corners exported at each bevel keep the panel edges crisp.
function fixture(name){
  const [coords,parts]=data[name]
  const vertices=parts.reduce((n,[,points])=>n+points.length,0)
  const indices=parts.reduce((n,[,,triangles])=>n+triangles.length,0)
  const positions=new Float32Array(vertices*3),colors=new Uint16Array(vertices*3)
  const faces=new Uint16Array(indices),paint=new T.Color()
  let offset=0,i=0
  for(const [color,points,triangles] of parts){
    paint.setHex(color)
    for(const index of triangles)faces[i++]=offset+index
    for(const ref of points){
      const j=offset++*3
      positions[j]=coords[ref*3]*.001
      positions[j+1]=coords[ref*3+1]*.001
      positions[j+2]=coords[ref*3+2]*.001
      colors[j]=Math.round(paint.r*65535)
      colors[j+1]=Math.round(paint.g*65535)
      colors[j+2]=Math.round(paint.b*65535)
    }
  }
  const geo=new T.BufferGeometry()
  geo.name='Crosstown / '+name
  geo.setAttribute('position',new T.BufferAttribute(positions,3))
  geo.setAttribute('color',new T.BufferAttribute(colors,3,true))
  geo.setIndex(new T.BufferAttribute(faces,1))
  geo.computeVertexNormals()
  return geo
}

// Put the masthead and the paper behind the glass on the existing single
// decal. No extra maps, fonts, network requests or runtime texture updates.
function daily(c){
  c.fillStyle='#efe7d5';c.fillRect(0,0,256,256)
  c.fillStyle='#ba3729';c.fillRect(0,0,256,60)
  c.textAlign='center'
  c.fillStyle='#fff9e8';c.font='900 52px Georgia';c.fillText('DAILY',128,48,236)
  c.fillStyle='#283544';c.fillRect(0,60,256,6)
  c.font='bold 11px Arial';c.fillText('ASTORIA    /    CITY EDITION',128,84)
  c.fillRect(13,91,230,2)
  c.font='bold 27px Georgia';c.fillText('A NEW SKYLINE',128,119,231)
  c.fillStyle='#8eadb6';c.fillRect(13,129,138,84)
  c.fillStyle='#ffe9bb';c.beginPath();c.arc(112,154,15,0,Math.PI*2);c.fill()
  c.fillStyle='#40566b'
  for(const [x,w,h] of [[13,23,55],[37,13,35],[52,19,64],[74,28,47],[105,28,23],[135,16,37]]){
    c.fillRect(x,213-h,w,h)
    c.fillStyle='#a5bec5'
    for(let i=8;i<h-4;i+=7)c.fillRect(x+4,213-i,w-8,2)
    c.fillStyle='#40566b'
  }
  c.fillStyle='#655d55'
  for(let i=0;i<16;i++)c.fillRect(159,129+i*7,i%6===5?56:84,3)
  for(let i=0;i<3;i++)c.fillRect(13,220+i*7,i===2?108:138,3)
}

export function district32({object,pool,put,rot,signTexture,banner,shade,panels,glow,mapBoard}){
  const paint=new T.MeshLambertMaterial({vertexColors:true})
  const metro=pool(fixture('metro'),paint),corner=pool(fixture('corner'),paint)
  const postLogo=banner('POST','#e5e9e9','#173c61'),paperLogo=signTexture(daily)

  function shelter(x,z){
    const obj=object(x,1.57,z,2.2,3.14,6.6,'shelter')
    const dir=Math.sign(x)
    put(metro,obj,x,0,z,1,1,1,0xffffff,dir<0?rot(0,Math.PI,0):null)
    put(panels,obj,x+dir*.9,1.62,z,.05,2.52,6.27,0xffffff)
    for(const side of [-1,1]){
      for(const face of [-1,1]){
        const dz=side*(3.07+.08*face)
        put(mapBoard,obj,x,1.62,z+dz,1.61,2.35,1,0xffffff,side*face<0?rot(0,Math.PI,0):null)
      }
      put(glow,obj,x-side*.7,2.91,z,.08,.06,5.94,0xffe3ba)
    }
  }
  function kiosk(x,z,sign){
    const obj=object(x,.747,z,1.18,1.49,.74,'news')
    const yaw=sign>0?Math.PI:0
    put(shade,obj,x,.026,z,2.4,1,1.67,0xffffff)
    put(corner,obj,x,0,z,1,1,1,0xffffff,rot(0,yaw,0))
    put(postLogo,obj,x+.342*sign,.814,z-.283*sign,.483,.147,1,0xffffff,rot(0,yaw,0))
    put(paperLogo,obj,x-.342*sign,.972,z-.296*sign,.513,.563,1,0xffffff,rot(0,yaw,0))
  }
  return {shelter,kiosk}
}
