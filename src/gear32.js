// Barrage's visual layer. All collision and damage stay in the simulation.
// +Y is the local travel axis for the packed Blender meshes and actions.
import * as T from 'three'
import kit from '../models/generated/gear32-data.js'

const {min,max,sin,cos,PI}=Math
const white=new T.Color(0xfff5dc),up=new T.Vector3(0,1,0)
const defaultTint=0xff9d55
function bytes(data){
  return Uint8Array.from(atob(data),x=>x.charCodeAt(0))
}
function words(data){
  const words=new Int16Array(bytes(data).buffer)
  if(new Uint8Array(new Uint16Array([1]).buffer)[0]===0){
    for(let i=0;i<words.length;i++)words[i]=(words[i]>>8&255)|(words[i]<<8)
  }
  return words
}

// Split the asymmetric facets once to keep their flat normals and material IDs.
// All shots thereafter only fill instance transforms and per-instance radiance.
function part(root,name,limit,material){
  const [coords,indices,shades,track]=kit.parts[name]
  const vertices=words(coords),faces=words(indices),slots=bytes(shades)
  const pos=new Float32Array(faces.length*3),rgb=new Float32Array(pos.length)
  const palette=kit.colors.map(c=>new T.Color(c))
  for(let i=0;i<faces.length;i++){
    const j=faces[i]*3
    for(let k=0;k<3;k++)pos[i*3+k]=vertices[j+k]/8192
    palette[slots[(i/3)|0]].toArray(rgb,3*i)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  if(name==='Iris')geo.computeVertexNormals()
  const mesh=new T.InstancedMesh(geo,material,limit)
  mesh.name='Barrage / '+name
  mesh.count=0
  mesh.visible=mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  if(name!=='Iris'){
    mesh.renderOrder=4
    mesh.setColorAt(0,white)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  }
  root.add(mesh)
  return {mesh,track:Float32Array.from(words(track),x=>x/1024)}
}
function channel(track,i,k,f){
  return track[i+k]+(track[i+k+5]-track[i+k])*f
}

// Two soft-edged, intertwined ribbons are batched into a single draw. The
// luminous core travels back along the actual curve, including past its apex.
const STEPS=12,SIDES=3,LANES=2
function wakes(root,capacity,material){
  const strip=(STEPS+1)*SIDES
  const xyz=new Float32Array(capacity*LANES*strip*3),tints=new Float32Array(xyz.length)
  const ids=new Uint16Array(capacity*LANES*STEPS*12)
  let k=0
  for(let i=0;i<capacity*LANES;i++)for(let j=0;j<STEPS;j++){
    const left=i*strip+j*SIDES
    for(let h=left;h<left+2;h++){
      ids[k++]=h;ids[k++]=h+SIDES;ids[k++]=h+1
      ids[k++]=h+1;ids[k++]=h+SIDES;ids[k++]=h+SIDES+1
    }
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(ids,1))
  const pos=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage)
  const color=new T.BufferAttribute(tints,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos)
  geo.setAttribute('color',color)
  const mesh=new T.Mesh(geo,material)
  mesh.name='Barrage / ribbons'
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=3
  root.add(mesh)
  let used=0
  const across=new T.Vector3(),radial=new T.Vector3(),swirl=new T.Vector3()
  const axis=new T.Vector3(),p=new T.Vector3()
  function draw(point,velocity,tint,age,span,orb,phase,energy,eye){
    if(span<=0||energy<=0)return
    axis.copy(velocity).normalize()
    radial.set(axis.z,0,-axis.x)
    if(radial.lengthSq()<.0001)radial.set(1,0,0)
    radial.normalize()
    swirl.crossVectors(axis,radial)
    for(let lane=0;lane<LANES;lane++)for(let j=0;j<=STEPS;j++){
      const u=j/STEPS,t=span*u,f=1-u
      p.copy(point).addScaledVector(velocity,-t)
      if(orb)p.y-=19*t*t
      if(lane===1){
        const angle=phase+u*(orb?12.4:5.7)-age*14
        const reach=(orb?.19:.075)*sin(u*PI)*(.6+u)
        p.addScaledVector(radial,reach*cos(angle)).addScaledVector(swirl,reach*sin(angle))
      }
      if(eye)across.subVectors(eye,p).cross(axis)
      if(!eye||across.lengthSq()<.0001)across.copy(radial)
      across.setLength((lane?(orb?.045:.023):(orb?.21:.12))*(.12+.88*f))
      const weight=energy*(lane?.7:1.75)*f*f*(.85+.15*cos(19*u+phase))
      for(let edge=-1;edge<=1;edge++){
        xyz[used]=p.x+edge*across.x
        xyz[used+1]=p.y+edge*across.y
        xyz[used+2]=p.z+edge*across.z
        // The two edges are always black under additive blending.
        if(!edge){
          tints[used]=weight*tint.r
          tints[used+1]=weight*(tint.g+.21*f*f)
          tints[used+2]=weight*(tint.b+.13*f*f)
        }
        used+=3
      }
    }
  }
  function finish(){
    mesh.visible=used>0
    geo.setDrawRange(0,used/(strip*3)*STEPS*12)
    if(used){
      pos.clearUpdateRanges();pos.addUpdateRange(0,used);pos.needsUpdate=true
      color.clearUpdateRanges();color.addUpdateRange(0,used);color.needsUpdate=true
    }
    used=0
  }
  return {draw,finish}
}

const MAX_ARCS=10,MAX_BOLTS=8,MAX_BURSTS=20
function event(){
  return {pos:new T.Vector3(),dir:new T.Vector3(),tint:new T.Color(),age:0,total:0,seed:0}
}
export function barrageVisuals(root,scene){
  const lit=new T.MeshStandardMaterial({vertexColors:true,metalness:.61,roughness:.27,side:T.DoubleSide})
  const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,fog:false,
    blending:T.AdditiveBlending,transparent:true,side:T.DoubleSide,depthWrite:false})
  glow.forceSinglePass=true
  const shell=part(root,'Iris',MAX_ARCS,lit),core=part(root,'Corona',MAX_ARCS,glow)
  const comet=part(root,'Comet',MAX_BOLTS,glow)
  const bloom=part(root,'Bloom',MAX_BURSTS,glow),burst=part(root,'Burst',MAX_BURSTS,glow)
  const layers=[shell,core,comet,bloom,burst]
  const trails=wakes(root,MAX_ARCS+MAX_BOLTS,glow)
  const streaks=Array.from({length:MAX_BOLTS},()=>({...event(),end:new T.Vector3(),velocity:new T.Vector3()}))
  const events=Array.from({length:MAX_BURSTS},event)
  const xform=new T.Matrix4(),axis=new T.Quaternion(),roll=new T.Quaternion()
  const scale=new T.Vector3(),p=new T.Vector3(),tone=new T.Color(),normal=new T.Vector3()
  let sparks=0,streak=0,visible=false

  function emit({mesh,track},origin,dir,radial,length,phase,angle,tint,intensity){
    const t=min(1,max(0,phase))*24,frame=min(23,t|0),i=frame*5,f=t-frame
    const width=channel(track,i,0,f)*radial
    scale.set(width,length*channel(track,i,1,f),width)
    p.copy(origin).addScaledVector(dir,length*channel(track,i,2,f))
    axis.setFromUnitVectors(up,dir)
    roll.setFromAxisAngle(up,angle+channel(track,i,3,f))
    xform.compose(p,axis.multiply(roll),scale)
    const n=mesh.count++
    mesh.setMatrixAt(n,xform)
    if(mesh.instanceColor)mesh.setColorAt(n,tone.copy(tint).lerp(white,.62).multiplyScalar(channel(track,i,4,f)*intensity))
  }
  function spark(point,direction,tint,contact,orb,delay=0){
    const e=events[sparks++%MAX_BURSTS]
    e.pos.copy(point)
    e.dir.copy(direction).normalize()
    if(!e.dir.lengthSq())e.dir.copy(up)
    e.tint.set(tint??defaultTint)
    e.age=-delay
    e.total=contact?(orb?.305:.133):(orb?.139:.072)
    e.seed=sparks*2.39996323
    e.contact=contact;e.orb=orb
  }
  function volley(from,to,n,color,hit){
    const d=from.distanceTo(to)
    if(d<.001)return
    const s=streaks[streak++%MAX_BOLTS]
    s.pos.copy(from);s.end.copy(to)
    s.dir.subVectors(to,from).multiplyScalar(1/d)
    s.total=min(hit?.082:.161,max(.045,d*.00169))
    s.velocity.copy(s.dir).multiplyScalar(d/s.total)
    s.age=0;s.distance=d
    s.seed=streak*2.39996323
    s.tint.set(color??defaultTint)
    spark(from,s.dir,s.tint,false,false)
    // The existing hit callback is immediate. The expanding afterglow
    // starts when this particular streak catches up to that contact.
    if(hit)spark(to,n??normal.copy(s.dir).negate(),s.tint,true,false,s.total)
  }
  function tick(dt){
    for(const s of streaks)if(s.total>0){
      s.age+=dt
      if(s.age>=s.total+.023)s.total=0
    }
    for(const e of events)if(e.total>0){
      e.age+=dt
      if(e.age>=e.total)e.total=0
    }
  }
  function draw(orbs){
    for(const layer of layers)layer.mesh.count=0
    const eye=scene.userData.crowdCamera?.position
    for(const s of orbs)if(s.active){
      const size=.21
      normal.copy(s.v).normalize()
      if(!normal.lengthSq())normal.copy(up)
      const phase=s.age/.47
      // Keep frames 1–9 for opening, then loop 10–25 at the original rate.
      // Accumulate the turn per loop to avoid a snap at either boundary.
      const loops=phase<1?0:Math.floor((phase-.375)/.625)
      const t=phase-loops*.625
      const offset=loops*(shell.track[24*5+3]-shell.track[9*5+3])
      emit(shell,s.p,normal,size,size,t,s.seed+offset)
      emit(core,s.p,normal,size,size,t,-s.seed-offset,s.tint,1.08)
      trails.draw(s.p,s.v,s.tint,s.age,min(s.age,.084),true,s.seed,.95,eye)
    }
    for(const s of streaks)if(s.total>0){
      const elapsed=min(s.total,s.age+min(.006,1.4*s.total/s.distance))
      const tail=Math.max(0,s.age-s.total)/.023
      const travel=elapsed/s.total
      normal.lerpVectors(s.pos,s.end,travel)
      const radius=.066+.016*cos(s.seed)
      const length=min(.61,s.distance*min(1.0,travel*.6))
      emit(comet,normal,s.dir,radius,length,travel,s.seed,s.tint,1.32*(1-tail))
      trails.draw(normal,s.velocity,s.tint,s.age,min(elapsed,7*s.total/s.distance),false,s.seed,1-tail,eye)
    }
    for(const e of events)if(e.total>0&&e.age>=0){
      const time=e.age/e.total
      const w=e.contact?(e.orb?2.54:.74):(e.orb?.42:.22)
      const h=e.contact?(e.orb?1.83:.56):(e.orb?.52:.37)
      emit(e.contact?burst:bloom,e.pos,e.dir,w,h,time,e.seed,e.tint,e.contact?.94:1.04)
    }
    visible=false
    for(const {mesh} of layers){
      mesh.visible=mesh.count>0
      if(mesh.visible){
        visible=true
        mesh.instanceMatrix.needsUpdate=true
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
      }
    }
    trails.finish()
  }
  function clear(){
    for(const s of streaks)s.total=0
    for(const e of events)e.total=0
    streak=sparks=0
    draw([])
  }
  return {volley,spark,tick,draw,clear,get active(){return visible}}
}

