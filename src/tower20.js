import {Color} from 'three'
import {enabled19,model19} from './assets19.js'
import {runway} from './runway.js'

const navy=new Color(0x243b51),silver=new Color(0x8397a7),gold=new Color(0xd09752)
const lit=new Color(0xffac34),bright=new Color(0x98daf8)
const glow=Array(6).fill(-2),alloy=Array(6).fill(-4)

// Model origins are centred on the lower face of their collision volumes.
// The two piers leave room for the mouth of the flared tunnel at z=118.
export function installTower(put,x,y,z){
  for(const s of [-1,1])put(x+16*s,y,z,16,12.5,52,navy,'Pier')
  put(x,y+12.5,z,48,36,52,navy,'Vault')
  for(const s of [-1,1])put(x+17*s,y+48.5,z,5,21,24,silver,'Fin')
  put(x,y+48.5,z,6.6,73,6.6,silver,'Mast')
  put(x,y-1,(runway.end+runway.apron)/2,21,1.17,runway.apron-runway.end,navy,'Apron')
}

// No per-object draw calls. Each material primitive is appended to the
// existing city batch, including when a falling roof is split off.
let library
function kit(){
  if(library)return library
  library=new Map()
  for(const {name,material,geometry,color} of model19('tower')){
    if(!library.has(name))library.set(name,[])
    const attributes=geometry.attributes
    library.get(name).push({p:attributes.position.array,n:attributes.normal.array,indices:geometry.index.array,
      color,layer:material.startsWith('LED')?-2:material==='Shadow'?-1:-4})
  }
  return library
}
function stamp(batch,name,x,y,z,cs=1,sn=0){
  const primitives=kit().get(name)
  if(!primitives)return false
  for(const {p,n,indices,color,layer} of primitives){
    const first=batch.pos.length/3
    for(let i=0;i<p.length;i+=3){
      batch.pos.push(x+p[i]*cs+p[i+2]*sn,y+p[i+1],z+p[i+2]*cs-p[i]*sn)
      batch.norm.push(n[i]*cs+n[i+2]*sn,n[i+1],n[i+2]*cs-n[i]*sn)
      batch.tint.push(color.r,color.g,color.b)
      batch.uv.push(0,0,layer)
    }
    for(const index of indices)batch.idx.push(first+index)
  }
  return true
}

export function drawTower(batch,part,x,y,z){
  const name=part.kind
  if(!['Vault','Pier','Fin','Mast','Apron'].includes(name))return false
  const side=x<runway.x?-1:1
  if(name==='Mast'){
    const band=(w,h,hh,c,layer=alloy)=>batch.solid([x-w,y+h,z-w,x+w,y+h+hh,z+w],c,layer)
    for(let i=0;i<8;i++){
      const radius=3.25-i*.34
      band(radius,i*8,8,navy)
      band(radius+.08,i*8+6,.75,silver)
      band(radius+.09,i*8+6.8,.22,i%2?lit:bright,glow)
      for(const s of [-1,1])for(const t of [-1,1]){
        const u=x+s*radius,v=z+t*radius
        batch.solid([u-.09,y+i*8,v-.09,u+.09,y+i*8+8,v+.09],gold,alloy)
      }
    }
    band(.27,64,8,silver);band(.42,72,1,lit,glow)
    return true
  }
  if(enabled19('tower')&&stamp(batch,name,x,y,z,side))return true
  // Reduced-assets mode retains the same entrance, landing and illuminated A.
  batch.solid(part.b,part.c,alloy)
  if(name==='Vault')for(const s of [-1,1]){
    for(let a=0;a<44;a++)for(const d of [-1,1]){
      const u=x+d*(9.6-a*.21),v=y+7+a*.5,w=z+s*26
      batch.solid([u-1.6,v,w-.11,u+1.6,v+.54,w+.11],lit,glow)
    }
    batch.solid([x-7,y+12,z+s*26-.15,x+7,y+15,z+s*26+.15],lit,glow)
  }
  return true
}

// Each four-metre bay belongs to a floor cell. A breach removes precisely
// its section and whole-storey failures carry this trim with the windows.
export function towerFace(batch,t,face,bays,span,section,block,bounds){
  const cs=[0,0,1,-1][face],sn=[1,-1,0,0][face]
  for(let col=0;col<bays;col++){
    const u=(col+.5)*span,edge=Math.min(col,bays-1-col)
    for(let level=0;level<t.floors;level++){
      const y=level*4
      if(edge>0&&edge!==3&&level%8!==3&&level!==0&&level!==t.floors-1)continue
      section(col,level,()=>{
        if(level===0&&edge>=1){
          const b=bounds(u,0,0,0,0,0)
          if(!stamp(batch,'Lobby',b[0],0,b[2],cs,sn))block(u,0,.2,span,4,.4,navy)
          return bounds(u,0,.22,span,4,.44)
        }
        if(!edge){
          const b=bounds(u,y,0,0,0,0)
          if(!stamp(batch,'Rib',b[0],y,b[2],cs,sn))block(u,y,.33,span,4,.66,silver,alloy)
          return bounds(u,y,.39,span,4,.78)
        }
        if(edge===3){
          block(u,y,.23,.84,4,.46,navy,alloy)
          block(u,y,.50,.40,4,.10,silver,alloy)
          block(u,y,.57,.075,4,.05,level%8===3?lit:bright,glow)
          return bounds(u,y,.27,.84,4,.54)
        }
        block(u,y+2.69,.13,span,1.27,.26,navy,alloy)
        block(u,y+3.69,.22,span,.31,.44,silver,alloy)
        block(u,y+2.84,.18,span,.10,.39,gold,alloy)
        if(level===t.floors-1)block(u,y+3.18,.16,span-.07,.17,.34,lit,glow)
      })
    }
  }
}

// Keep the full crown and all emissive faces at skyline distances. Remove
// sub-pixel fasteners and trim from the index buffer only. A damaged tower
// always uses the live, per-cell index range, never the pristine silhouette.
export function towerLOD(mesh,t){
  mesh.name='AEGIS Tower A'
  const g=mesh.geometry,ix=g.index,uv=g.attributes.skinUVW.array,p=g.attributes.position.array
  const keep=[]
  for(let i=0;i<t.end;i+=3){
    const a=ix.array[i]*3,b=ix.array[i+1]*3,c=ix.array[i+2]*3
    if(p[a+1]<t.top+12.5&&uv[a+2]!==-2){
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
      const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
      // Squared length of cross product. Retain panels of at least .6 m².
      if((y*w-v*z)**2+(z*u-x*w)**2+(x*v-y*u)**2<1.44)continue
    }
    keep.push(ix.array[i],ix.array[i+1],ix.array[i+2])
  }
  const coarse=keep.length
  const both=new ix.array.constructor(t.end+coarse)
  both.set(ix.array)
  both.set(keep,t.end)
  ix.array=both
  ix.count=both.length
  g.setDrawRange(0,t.end)
  let low=false
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    const p=camera.position,d=(p.x-t.x)**2+(p.y-t.top*.68)**2+(p.z-t.z+36)**2
    low=!t.grid&&d>(low?297:325)**2
    g.setDrawRange(low?t.end:0,low?coarse:t.end)
  }
  mesh.onBeforeShadow=mesh.onBeforeRender
}
