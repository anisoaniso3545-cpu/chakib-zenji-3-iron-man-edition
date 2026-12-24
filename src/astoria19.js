import { enabled19, model19 } from './assets19.js'

// A part has one or more material primitives. Compile the palette and hold
// references to the imported arrays once, not one Mesh per pier or lamp.
let library
function kit(){
  if(library)return library
  library=new Map()
  for(const {name,material,geometry,color} of model19('astoria')){
    let pieces=library.get(name)
    if(!pieces)library.set(name,pieces=[])
    const attr=geometry.attributes
    pieces.push({p:attr.position.array,n:attr.normal.array,indices:geometry.index.array,
      r:color.r,g:color.g,b:color.b,layer:material==='Edison'?-2:
        ['Ashlar','Cap','Buff'].includes(material)?-6:-1})
  }
  return library
}
export function astoriaLot(lot){
  return enabled19('astoria') && lot.z===248 &&
    ((lot.x===32&&lot.d===64)||(lot.x===72&&lot.d===56&&lot.floors===8))
}

// +Z is out of the bay and +X is right in a face-on street view.
// Packed into the existing city's compact geometry. Normals follow the
// inverse transpose when a roof fixture is narrower or deeper than 4 m.
const cosine=[0,0,1,-1],sine=[1,-1,0,0]
export function stamp19(batch,name,x,y,z,f=2,sx=1,sy=1,sz=1){
  const c=cosine[f],s=sine[f]
  const uniform=sx===sy&&sy===sz
  for(const {p,n,indices,r,g,b,layer} of kit().get(name)){
    const first=batch.pos.length/3
    for(let i=0;i<p.length;i+=3){
      const u=p[i]*sx,v=p[i+2]*sz
      batch.pos.push(x+u*c+v*s,y+p[i+1]*sy,z+v*c-u*s)
      let a=n[i],h=n[i+1],d=n[i+2]
      if(!uniform){
        a/=sx;h/=sy;d/=sz
        const norm=1/Math.sqrt(a*a+h*h+d*d)
        a*=norm;h*=norm;d*=norm
      }
      batch.norm.push(a*c+d*s,h,d*c-a*s)
      batch.tint.push(r,g,b)
      batch.uv.push(0,0,layer)
    }
    for(let i=0;i<indices.length;i++)batch.idx.push(first+indices[i])
  }
}

// The existing section() owns a 4 m storey and its optional overhang.
// Glass and typography keep the parallax atlas and original glyph UVs.
export function astoriaFace(batch,t,f,bays,span,section,panel,bounds,glass,white,brand){
  const west=f===1,front=f===2,main=west||front
  const hotel=t.hotel,overhang=west?bays-4:1
  const x0=[t.base+t.w,t.base,t.base,t.base+t.w][f]
  const z0=[t.back+t.d,t.back,t.back+t.d,t.back][f]
  const place=(name,u,y=0)=>stamp19(batch,name,x0+cosine[f]*u,y,z0-sine[f]*u,f,span/4)
  for(let col=0;col<bays;col++){
    const u=(col+.5)*span,entry=col-overhang
    const canopy=hotel&&main&&entry>=0&&entry<3
    const cat=hotel?1:(brand+Math.floor(col/3)-2)%6+2
    section(col,0,()=>{
      place('Lobby',u)
      if(!col)place('Sconce',u-span*.4425)
      place('Sconce',u+span*(col===bays-1?.4425:.5))
      const room=canopy?0:(col+t.id+f)%4
      panel(u,.16,.12,span-.28,3.22,11,.5*(room%2)+.005,.5*Math.floor(room/2)+.005,.49,.49,glass)
      if(canopy){
        place('Portal',u)
        place('Marquee',u)
        if(entry!==1)place('Post',u+(entry===0?-1:1)*span*.38)
        panel(u,3.4,3.225,span,1.15,12,entry/3,.002,1/3,.120)
        return bounds(u,3.27,3.33,span,1.48,3.33)
      }
      place('Awning',u)
      // Group neighbouring shop signs without clipping either end against
      // the larger canopy in the middle of the frontage.
      const first=main&&hotel&&entry>=3?overhang+3:0
      const end=main&&hotel&&entry<0?overhang:bays
      const slot=(col-first)%3,n=Math.min(3,end-col+slot)
      panel(u,3.19,1.145,span,.585,12,slot/n,cat/8+.003,1/n,.119)
      return bounds(u,3.12,1.13,span,.7,1.13)
    })
    for(let level=1;level<t.layers[0].end;level++)section(col,level,()=>{
      const y=level*4,top=level===t.floors-1
      const seed=(col*5+level*13+f*7)%16
      const part=name=>place(name,u,y)
      part(hotel?'Window':'Loft')
      panel(u,y+(hotel?.41:.55),.035,span-.53,hotel?3.17:2.91,10,(seed%4)*.25+.003,Math.floor(seed/4)*.25+.003,.244,.244,glass)
      if(hotel){
        if(!col)part('Corner')
        if(main&&!top)part('Crest')
        if(main&&level%3===2&&col%3!==0)part('Balcony')
        if(top){
          part('Parapet')
          if(col===0||col===bays-1||col===Math.floor(bays*.5))part('Crown')
        }
      }else{
        if(col%5===0)part('Gutter')
        if(top)part('Parapet')
        else if((front&&col===2||west&&(col===3||col===bays-3)))part('Stair')
      }
      return null
    })
  }
  if(hotel&&front)for(let l=0;l<3;l++)section(0,l+4,()=>{
    const y=16+l*4,u=-1.62
    place('Beacon',0,y)
    panel(u,y,-.891,2.47,4,13,.01,(2-l)/3,.98,1/3,white)
    return bounds(u,y,-.83,2.7,4,.73)
  })
}

// Near and far LODs reference the same vertices. A short suffix of the
// index buffer keeps windows, shopfronts and the Hotel sign visible on
// distant passes without resubmitting every pilaster, louvre or lamp.
// After a fracture draw only the canonical, independently masked bays.
export function astoriaLOD(mesh,t){
  mesh.name=t.hotel?'Astoria • Hotel':'Astoria • Lofts'
  const far=t.hotel?275:185
  const g=mesh.geometry,uv=g.attributes.skinUVW.array,ix=g.index
  const coarse=[]
  for(let i=0;i<t.end;i+=3){
    if(i<t.stop||uv[3*ix.array[i]+2]>=10)coarse.push(ix.array[i],ix.array[i+1],ix.array[i+2])
  }
  const lowCount=coarse.length
  const both=new ix.array.constructor(t.end+lowCount)
  both.set(ix.array)
  both.set(coarse,t.end)
  ix.array=both
  ix.count=both.length
  g.setDrawRange(0,t.end)
  let low=false
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    const p=camera.position
    const d=(p.x-t.x)**2+(p.y-t.top*.5)**2+(p.z-t.z)**2
    low=!t.grid&&d>(far-(low?18:0))**2
    g.setDrawRange(low?t.end:0,low?lowCount:t.end)
  }
  mesh.onBeforeShadow=(_renderer,_scene,camera)=>mesh.onBeforeRender(null,null,camera)
}
