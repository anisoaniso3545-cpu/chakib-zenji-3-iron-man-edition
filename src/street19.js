import * as T from 'three'
import {model19,enabled19} from './assets19.js'

// Collapse paint slots into per-vertex tints on import. The three café sets
// then share a single draw and can still be hit and reset independently.
function tinted(name){
  const vertices=[], normals=[], tints=[], indices=[]
  for(const part of model19('street')){
    if(part.name!==name)continue
    const base=vertices.length/3, a=part.geometry.attributes
    vertices.push(...a.position.array)
    normals.push(...a.normal.array)
    for(let i=0;i<a.position.count;i++)tints.push(part.color.r,part.color.g,part.color.b)
    for(const i of part.geometry.index.array)indices.push(i+base)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geo.setIndex(indices)
  geo.name='Astoria / '+name
  return geo
}
export function street19({pool,put,object,texture,rot,shade,mapBoard,panels}) {
  if(!enabled19('street')) return
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  function batch(name){
    const type=pool(tinted(name),paint,true)
    return (x,z,w,h,d,yaw=0)=>{
      const owner=object(x,h*.5,z,w,h,d,'shelter')
      put(type,owner,x,0,z,1,1,1,0xffffff,rot(0,yaw,0))
      put(shade,owner,x,.018,z,w*1.67,1,d*1.58,0xffffff)
      return owner
    }
  }
  // Local collision proxies. Leave space under the awning and inside the
  // bus shelter. Each component still belongs to the same destructible prop.
  function hull(o,dx,y,dz,w,h,d){
    ;(o.hulls??=[]).push({x:o.x+dx,y,z:o.z+dz,w,h,d,id:o.id,owner:o})
  }
  const cart=batch('Roastery')(20.6,284.78,3.5,3.126,2.24)
  hull(cart,0,.573,0,3.19,1.10,1.66)
  hull(cart,0,2.489,0,3.49,.429,2.22)
  hull(cart,0,2.834,-.18,2.45,.56,.14)
  hull(cart,-.875,1.379,.15,1.05,.51,.57)
  for(const s of [-1,1])for(const t of [-1,1])hull(cart,1.45*s,1.74,.673*t,.092,1.26,.092)
  const cafe=batch('Piazza')
  for(const [x,z,r] of [[65.75,283.25,.25],[70.9,283.25,-.33],[76.05,283.25,.21]]) {
    const table=cafe(x,z,2.65,2.855,2.65,r)
    hull(table,0,1.02,0,.083,2.04,.083)
    hull(table,0,.705,0,.926,.24,.926)
    hull(table,0,2.262,0,2.61,.3,2.61)
    hull(table,0,2.605,0,1.48,.387,1.48)
    for(const s of [-1,1])hull(table,s*.78*Math.cos(r),.515,-s*.78*Math.sin(r),.591,1.03,.582)
  }
  const local=batch('Local')(10.94,239,2.36,3.51,6.7,-Math.PI/2)
  hull(local,0,3.174,0,2.4,.603,6.69)
  hull(local,.877,1.625,0,.138,3.0,6.4)
  hull(local,.456,.621,0,.677,1.197,4.52)
  hull(local,0,.076,0,2.249,.153,6.481)
  for(const s of [-1,1])hull(local,0,1.61,s*3.045,1.97,2.94,.235)
  put(panels,local,11.82,1.56,239,.054,2.739,5.997,0xffffff)
  for(const s of [-1,1])put(mapBoard,local,10.94,1.688,239+s*3.165,1.64,2.49,1,0xffffff,rot(0,s<0?Math.PI:0,0))
  for(const s of [-1,1])put(mapBoard,local,10.94,1.688,239+s*2.921,1.64,2.49,1,0xffffff,rot(0,s>0?Math.PI:0,0))
  function label(owner,coords,write){
    const geo=new T.BufferGeometry(),pts=[],uv=[],indices=[]
    for(const [x,y,z,w,h,top,bot] of coords) {
      const i=pts.length/3
      pts.push(x-w/2,y-h/2,z,x+w/2,y-h/2,z,x+w/2,y+h/2,z,x-w/2,y+h/2,z)
      uv.push(0,1-bot,1,1-bot,1,1-top,0,1-top)
      indices.push(i,i+1,i+2,i,i+2,i+3)
    }
    geo.setIndex(indices)
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const material=new T.MeshBasicMaterial({map:texture(512,write),toneMapped:false})
    put(pool(geo,material),owner,owner.x,0,owner.z,1,1,1,0xffffff,rot(0,owner===local?-Math.PI/2:0,0))
  }
  label(cart,[[0,2.849,-.058,2.327,.452,0,.2],[0,.708,.86,1.39,.476,.201,.49],[.622,1.846,-.577,.906,.831,.5,1]],c=>{
    c.fillStyle='#103934';c.fillRect(0,0,512,512)
    c.fillStyle='#ffe6ae';c.textAlign='center'
    c.font='900 72px Georgia';c.fillText('R I V E T',256,74,431)
    c.font='bold 54px Georgia';c.fillText('C O F F E E',256,174,458)
    c.font='bold 35px Arial';c.fillStyle='#eab878';c.fillText('•   A S T O R I A   •',256,223)
    c.fillStyle='#181f1c';c.fillRect(0,254,512,258)
    c.fillStyle='#f3cc8b';c.font='bold 37px Georgia';c.fillText('R I V E T    /    0 8',256,304)
    c.fillStyle='#fff4d8'; c.font='38px Georgia';c.textAlign='left'
    ;['Espresso','Flat white','Cold brew','Cortado'].forEach((line,i)=>{
      c.fillText(line,42,354+i*45);c.fillText(['3.00','4.50','4.00','3.75'][i],398,354+i*45)
    })
  })
  label(local,[[-1.811,2.923,1.225,2.68,.46,0,1]],c=>{
    c.fillStyle='#10151f';c.fillRect(0,0,512,512);c.scale(1,5.65)
    c.fillStyle='#459cce';c.fillRect(0,0,106,92)
    c.fillStyle='white';c.font='bold 54px Arial';c.fillText('M8',10,66)
    c.font='bold 39px Arial';c.fillText('RIVER ST / 8 AVE',125,61,379)
  })
}
