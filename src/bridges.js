import * as T from 'three'
import {castConcrete,rubbleScale} from './ruins.js'
import {bridgeWash} from './bridge-wash.js'

const V=T.Vector3, SEA=-5.02, {abs,min,max,sin,cos}=Math
const black=0x20232b, asphalt=0x4d5158, stone=0x918c84
const down=new V(0,-1,0), rightAxis=new V(1,0,0), upAxis=new V(0,1,0)
const ramp=(o,z)=>o.y+1.027+o.slope*(z-o.z)
function noise(seed,salt=0x2adec9){
  let a=(seed^salt)>>>0
  return ()=>((a=Math.imul(1664525,a)+1013904223>>>0)/4294967296)
}

// The top and its chipped cross-section share the exact same jagged cut.
// Pack the flat normals and tint directly instead of making three more
// passes over the triangle soup for every broken pier and contact mark.
function surface(material,name,origin,collect=true){
  const pos=[],rgb=[],uv=[],normals=[],c=new T.Color(),n1=new V(),n2=new V()
  const supports=collect?new Set():null
  function tri(a,b,d,tint){
    c.set(tint)
    n1.subVectors(b,a).cross(n2.subVectors(d,a)).normalize()
    const r=Math.round(255*c.r),g=Math.round(255*c.g),bl=Math.round(255*c.b)
    const x=Math.round(127*n1.x),y=Math.round(127*n1.y),z=Math.round(127*n1.z)
    // Project in the original bay's coordinates so a second fracture
    // preserves the pavement grain on both rotating halves.
    const side=abs(x)>abs(y)&&abs(x)>abs(z),flat=abs(y)>=abs(x)&&abs(y)>=abs(z)
    for(const v of [a,b,d]){
      pos.push(v.x-origin.x,v.y-origin.y,v.z-origin.z)
      uv.push((side?v.z:v.x)*.18,(flat?v.z:v.y)*.18)
      normals.push(x,y,z)
      rgb.push(r,g,bl)
      supports?.add(v)
    }
  }
  function quad(a,b,d,e,tint){tri(a,b,d,tint);tri(a,d,e,tint)}
  function rod(a,b,r,tint){
    const u=new V().subVectors(b,a).normalize()
    const n=new V().crossVectors(u,abs(u.y)<.9?down:rightAxis).setLength(r)
    const m=new V().crossVectors(u,n).setLength(r)
    const a1=a.clone().add(n),a2=a.clone().add(m),a3=a.clone().sub(n)
    const b1=b.clone().add(n),b2=b.clone().add(m),b3=b.clone().sub(n)
    quad(a1,b1,b2,a2,tint);quad(a2,b2,b3,a3,tint);quad(a3,b3,b1,a1,tint)
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true))
    geo.setAttribute('normal',new T.Int8BufferAttribute(normals,3,true))
    geo.computeBoundingBox()
    geo.boundingSphere=geo.boundingBox.getBoundingSphere(new T.Sphere())
    const mesh=new T.Mesh(geo,material)
    if(supports){
      const corners=new Float32Array(supports.size*3)
      let n=0
      for(const v of supports){
        corners[n++]=v.x-origin.x;corners[n++]=v.y-origin.y;corners[n++]=v.z-origin.z
      }
      mesh.userData.support=corners
    }
    mesh.position.copy(origin);mesh.name=name;mesh.receiveShadow=true
    return mesh
  }
  return {tri,quad,rod,finish}
}

function tear(o,material,make){
  const rand=noise(o.id),last=18
  // Longitudinal cracks jog left and right across the lane dividers.
  const lines=[0,1,2,3].map((row)=>{
    const points=[]
    for(let i=0;i<=last;i++){
      const side=row<2?-1:1,outer=row===0||row===3
      const x=o.x-10+20*i/last+(i&&i<last?(rand()-.5)*.81:0)
      const inset=outer?0:o.d*(.046+.282*rand()**1.25+.068*sin(i*.62+o.id)**2)
      const z=o.z+side*(o.d*.5-inset)
      const y=ramp(o,z)
      const v=new V(x,y,z)
      v.bottom=new V(x+.35*(rand()-.5),y-1.42-.56*rand(),z+.38*(rand()-.5))
      points.push(v)
    }
    return points
  })
  function piece(row,a,b,side,whole=true){
    const near=lines[row],far=lines[row+1]
    const center=near[a].clone().add(near[b]).add(far[a]).add(far[b]).multiplyScalar(.25)
    center.y-=.82
    const g=surface(material,side?'Torn bridge edge':'Fractured roadway',center)
    function shear(p,q){
      const u=p.bottom,v=q.bottom
      const m=p.clone().lerp(q,.51).lerp(u,.46)
      m.x+=rand()*.45-.225;m.z+=rand()*.45-.225
      const lo=p.clone().lerp(u,.105+.039*sin(p.x*3.1+p.z))
      const hi=q.clone().lerp(v,.105+.039*sin(q.x*3.1+q.z))
      g.quad(p,q,hi,lo,0x363539)
      g.tri(lo,hi,m,stone);g.tri(hi,v,m,rand()>.5?0x696566:0xa0988d)
      g.tri(v,u,m,0x535156);g.tri(u,lo,m,rand()>.5?0x6a6865:0x888280)
    }
    for(let j=a;j<b;j++){
      const p=near[j],q=near[j+1],u=far[j],v=far[j+1]
      g.quad(p,u,v,q,asphalt)
      // Re-cut the lane lines at the torn edges. The original, full-length
      // instances would otherwise float past the ends of the asphalt.
      for(const lane of [-7.65,-4,-.16,.16,4,7.65]){
        const x=o.x+lane
        if(x<p.x||x>=q.x)continue
        const t=(x-p.x)/(q.x-p.x),lo=p.z+t*(q.z-p.z)
        const hi=u.z+T.MathUtils.clamp((x-u.x)/(v.x-u.x),0,1)*(v.z-u.z)
        const start=abs(lane)===4?max(lo,o.z-.24*o.d):lo
        const end=abs(lane)===4?min(hi,o.z+.24*o.d):hi
        if(start>=end)continue
        const mark=(x,z)=>new V(x,ramp(o,z)+.012,z)
        g.quad(mark(x-.075,start),mark(x-.075,end),mark(x+.075,end),mark(x+.075,start),abs(lane)<1?0xe2ae4b:0xddd9ce)
      }
      g.quad(p.bottom,q.bottom,v.bottom,u.bottom,0x44444a)
      shear(p,q);shear(v,u)
      if(j%2===0||side){
        const edge=side<0?u:side>0?p:rand()<.5?u:p
        const base=edge.clone().lerp(edge.bottom,.26+rand()*.47)
        const tip=base.clone().add(new V(rand()*.44-.22,-rand()*.23,(edge===p?-1:1)*(.46+rand()*.88)))
        g.rod(base,tip,.036,0x61463b)
        if(side&&j%3===1){
          const end=base.clone().add(new V(rand()-.5,-rand()*1.7-.41,side*-1.98))
          g.rod(base,end,.104,0x394659)
          g.rod(end,end.clone().add(new V(.31,-.82,-side*.61)),.076,0x603e35)
        }
      }
    }
    shear(far[a],near[a]);shear(near[b],far[b])
    const mesh=g.finish()
    if(!whole)return mesh
    // The second shear follows the same displaced top and bottom vertices.
    // These outlines are shared across bays and never cut on the hit frame.
    const seam=a+Math.floor((b-a)*(.44+.21*rand()))
    mesh.userData.split=[piece(row,a,seam,side,false),piece(row,seam,b,side,false)]
    make(mesh,side,a===0,b===last)
  }
  // Two residual lips stay attached to the intact adjacent bays.
  piece(0,0,last,-1)
  piece(2,0,last,1)
  const left=4+Math.floor(rand()*4),right=11+Math.floor(rand()*4)
  piece(1,0,left,0);piece(1,left,right,0);piece(1,right,last,0)
}

// Permanent saddle shoes and tie-downs remain on the granite footings when
// the trusses fail. Batching them with the same material as the broken deck
// prepares the shader even on browsers without parallel compilation.
function anchors(towers,material,group){
  if(!towers.length)return
  const g=surface(material,'Pylon footing anchors',new V(),false)
  for(const o of towers)for(const side of [-1,1]){
    const x=o.x,z=o.z+side*2.35
    const at=(u,h,w)=>new V(x+u,5.3+h,z+side*w)
    const face=at(-1.85,.02,.5),edge=at(1.85,.02,.5)
    g.quad(face,edge,at(1.81,.24,.41),at(-1.81,.24,.41),0x503b35)
    g.quad(at(-1.81,.24,.41),at(1.81,.24,.41),at(1.81,.24,-.68),at(-1.81,.24,-.68),0x634941)
    g.quad(at(-1.81,.24,-.68),at(1.81,.24,-.68),at(1.85,.02,-.76),at(-1.85,.02,-.76),0x44332f)
    for(const s of [-1,1]){
      g.quad(at(s*1.85,.02,.5),at(s*1.81,.24,.41),at(s*1.81,.24,-.68),at(s*1.85,.02,-.76),0x483a35)
      const u=s*1.59
      g.rod(at(u,.2,.08),at(u,.44,.08),.18,0x353942)
      g.tri(at(u-.18,.44,.08),at(u,.44,.26),at(u+.18,.44,.08),0x9e8d77)
      g.rod(at(s*1.12,.13,.4),at(s*1.12,-.98,1.05),.115,0x65616a)
      g.rod(at(s*1.12,-.98,1.05),at(s*1.12,-1.62,1.05),.115,0x705349)
    }
  }
  group.add(g.finish())
}

// All three bridges use the same lane widths and ramp grades. Reuse a few
// pre-cut forms instead of calculating new normals and edges per impact.
function roadForms(slabs,material){
  const forms=new Map()
  const key=o=>Math.sign(o.slope)*2+(Math.floor(Math.abs(o.z)/o.d)%2)
  function create(o){
    const id=key(o)
    if(forms.has(id))return forms.get(id)
    const list=[]
    tear({id:71+id*233,x:0,y:0,z:0,d:o.d,slope:o.slope},material,(mesh,side,left,right)=>{
      mesh.userData.shared=true
      for(const half of mesh.userData.split)half.userData.shared=true
      list.push({mesh,side,left,right})
    })
    forms.set(id,list)
    return list
  }
  // Prepare the variants one at a time between frames. If the bridge is
  // hit immediately, ensure the needed form exists in the same frame.
  const shapes=[...new Map(slabs.map(o=>[key(o),o])).values()]
  function warm(){
    if(!shapes.length)return
    create(shapes.shift())
    if(shapes.length)requestIdleCallback(warm,{timeout:850})
  }
  if(typeof requestIdleCallback==='function')requestIdleCallback(warm,{timeout:450})
  else for(const s of shapes)create(s)
  return create
}

function fragment(form,o){
  const mesh=new T.Mesh(form.geometry,form.material)
  mesh.userData=form.userData
  mesh.name=form.name
  mesh.position.set(o.x+form.position.x,o.y+form.position.y,o.z+form.position.z)
  mesh.receiveShadow=true
  return mesh
}

// Uneven radial cracks remain on the pavement after an impact. Sample each
// vertex on the real terrain so the mark can follow a pre-existing crater.
function scuff(origin,size,height,seed,material){
  const rand=noise(seed),g=surface(material,'Bridge impact',origin,false)
  function point(a,r,w){
    const x=origin.x+cos(a)*r-sin(a)*w,z=origin.z+sin(a)*r+cos(a)*w
    return new V(x,height(x,z)+.041,z)
  }
  const phi=rand()*6.28
  const rays=6+Math.floor(rand()*5)
  for(let i=0;i<rays;i++){
    let a=phi+i*6.283/rays+(rand()-.5)*.49
    const extent=size*(.57+rand()*.65)
    let l=point(a,0,-.074),r=point(a,0,.074)
    for(let j=1;j<=6;j++){
      const t=j/6
      a+=rand()*.46-.23
      const w=.069*(1-t)**2+.008
      const u=point(a,t*extent,-w),v=point(a,t*extent,w)
      g.quad(l,r,v,u,j===1?black:0x272529)
      l=u;r=v
    }
  }
  return g.finish()
}

export function bridgeDemolition(scene,group,intact){
  const all=intact.slice(),active=[],rest=[],lips=[],marks=[],fissures=new Map(),feet=[],slack=[]
  const slabs=all.filter(o=>o.slope!=null)
  // Match buildings.js rnd(1128) irrespective of which district loads first.
  const map=scene.userData.concreteMap??(scene.userData.concreteMap=castConcrete(noise(Math.imul(1128,2654435761),0)))
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map})
  material.color.setScalar(1.54)
  anchors(all.filter(o=>o.outward),material,group)
  const forms=roadForms(slabs,material)
  const wash=bridgeWash(group)
  const rows=new Map(),neighbors=new Map(),buffers=new Set()
  for(const s of slabs){
    if(!rows.has(s.x))rows.set(s.x,[])
    rows.get(s.x).push(s)
  }
  for(const row of rows.values()){
    row.sort((a,b)=>a.z-b.z)
    for(let i=0;i<row.length;i++)neighbors.set(row[i],[row[i-1],row[i+1]])
  }
  for(const o of all)for(const part of o.parts)buffers.add(part.type.mesh.instanceMatrix)
  for(const b of buffers)b.setUsage(T.DynamicDrawUsage)
  const base=new T.Matrix4(),tx=new T.Matrix4(),move=new T.Matrix4()
  const inv=new T.Quaternion(),temp=new V(),q=new T.Quaternion(),rotation=new T.Euler()
  const raycaster=new T.Raycaster(),hits=[]
  let cuts=0,river=0,land=0,loose=0,knocked=0,area=0,splits=0,girders=0
  function remove(mesh){
    if(!mesh)return
    group.remove(mesh)
    if(!mesh.userData.shared)mesh.geometry.dispose()
  }
  // Only bridge objects own these buffers. Keep at most one dirty band per
  // attribute, including frames where the renderer culls the whole batch.
  function dirty(buffer,i){
    const lo=i*16,band=buffer.updateRanges[0]
    if(!band)buffer.addUpdateRange(lo,16)
    else{
      const end=max(lo+16,band.start+band.count)
      band.start=min(band.start,lo);band.count=end-band.start
    }
    buffer.needsUpdate=true
  }
  function place(parts,m){
    for(const {type,i} of parts){
      const mesh=type.mesh
      if(m)mesh.setMatrixAt(i,base.fromArray(type.base,i*16).premultiply(m))
      else mesh.instanceMatrix.array.fill(0,16*i,16*i+15)
      dirty(mesh.instanceMatrix,i)
    }
  }
  function retire(a){remove(a.mesh);place(a.parts,null)}
  function scar(o,p,r){
    const x=T.MathUtils.clamp(p.x,o.x-7.5,o.x+7.5),z=T.MathUtils.clamp(p.z,o.z-o.d*.22,o.z+o.d*.22)
    const mesh=scuff(new V(x,ramp(o,z),z),min(1.43,.55+r*.19),(_,z)=>ramp(o,z),o.id,material)
    fissures.set(o,mesh);group.add(mesh)
  }
  function release(o,mesh,parts,center,kind,delay,source,dir,rad,k=0){
    const rand=noise((o.id*1777+k*313)|0),large=kind==='tower',cable=kind==='wire'
    const origin=center.clone(),v=new V(),angle=new V(),spin=new V()
    const speed=min(8,rad*.66)
    v.set(center.x-source.x,0,center.z-source.z).normalize().multiplyScalar(.93+rand()*2.21)
    v.addScaledVector(dir,speed*.3);v.y+=rand()*1.7
    spin.set(.24+rand()*.84,rand()*.76-.38,(.29+rand()*.92)*Math.sign(center.x-o.x||1))
    spin.x*=center.z<source.z?1:-1
    if(large){
      // Three truss bays buckle progressively away from the driving lane.
      v.set(o.outward*(4.4+1.31*k),k*.79-.96,(rand()-.5)*2.71)
      spin.set((rand()-.5)*.42,(rand()-.5)*.13,-o.outward*(.31+.083*k))
    }
    if(cable){
      v.set(o.outward*(3.52+rand()),-1.74,0)
      spin.set(0,.15,-o.outward*.48)
    }
    if(kind==='lip')spin.multiplyScalar(1.7)
    const half=large?new V(1.8,10.48,2.4):cable?new V(1,10,7):mesh?mesh.geometry.boundingBox.getSize(new V()).multiplyScalar(.5):new V(o.w/2,o.h/2,o.d/2)
    const width=large?14:kind==='lip'?4:min(12,half.x*2)
    const splitAt=mesh?.userData.split?(kind==='lip'?.22+.18*rand():.55+.25*rand()):Infinity
    const a={o,kind,mesh,parts,origin,pos:center.clone(),v,angle,spin,half,width,age:-delay,wet:false,resting:false,hits:0,splitAt,sleep:0,scale:1}
    active.push(a)
    loose++
    if(active.length>152)retire(active.shift())
    return a
  }
  function deck(o,p,dir,r,delay){
    cuts++;area+=o.w*o.d
    remove(fissures.get(o));fissures.delete(o)
    // The lamps, trusses and guardrails travel with their own side.
    place(o.parts.slice(0,2),null)
    const rails=[[],[],[]],stripes=[]
    for(const part of o.parts.slice(2)){
      const dx=part.type.base[part.i*16+12]-o.x
      if(abs(dx)<8)stripes.push(part)
      else rails[dx<0?0:2].push(part)
    }
    place(stripes,null)
    for(const {mesh:template,side,left,right} of forms(o)){
      const mesh=fragment(template,o)
      group.add(mesh)
      if(side){
        const adjacent=neighbors.get(o)[side===1?1:0]
        if(adjacent&&!adjacent.dead){lips.push({o,adjacent,mesh});continue}
      }
      const lane=left?0:right?2:1
      const wait=delay+(side?.13:lane===1?0:lane===0?.054:.117)+.046*sin(o.id+lane)**2
      release(o,mesh,side?[]:rails[lane],mesh.position,side?'lip':'slab',wait,p,dir,r,lane+3*side)
    }
    for(let i=lips.length-1;i>=0;i--){
      const l=lips[i]
      if(l.adjacent!==o)continue
      release(l.o,l.mesh,[],l.mesh.position,'lip',delay+.092,p,dir,r,12)
      lips.splice(i,1)
    }
  }
  function tower(o,p,dir,r){
    knocked++
    const far=all.find(s=>s.outward&&!s.dead&&s.x===o.x&&s.z===-o.z)
    if(far)slack.push({anchor:far,t:0})
    slack.push({anchor:o,t:0,back:true})
    // Granite bases stay in the river. Each of the three steel sections
    // retains its original bracing; cables release from the saddles first.
    const groups=[[],[],[],[],[],[]]
    for(let i=o.steelAt;i<o.parts.length;i++){
      if(i>=o.cablesAt&&i<o.hangersAt)continue
      const part=o.parts[i],a=part.type.base,offset=part.i*16
      const y=a[offset+13],z=abs(a[offset+14])
      const ix=i>=o.cablesAt?z>=52?5:z>=29?4:3:y>46.83?2:y>26.43?1:0
      groups[ix].push(part)
    }
    for(let i=0;i<groups.length;i++){
      const wire=i>=3
      const center=new V(o.x,wire?[22,34,37][i-3]:15.85+20.57*i,wire?Math.sign(o.z)*[14,40,82][i-3]:o.z)
      release(o,null,groups[i],center,wire?'wire':'tower',wire?(i-3)*.07:i*.19,p,dir,r,i)
    }
  }
  // The opposite half of a cable remains attached to its own saddle.
  // Its free end whips down towards the road, carrying its hangers with it.
  const top=new V(),bottom=new V(),delta=new V(),up=new V(0,1,0),size=new V()
  function rebound(dt,height){
    for(let i=slack.length-1;i>=0;i--){
      const state=slack[i],o=state.anchor
      if(o.dead&&!state.back){slack.splice(i,1);continue}
      const t=state.t+=dt
      function pull(v){
        if(state.back){
          const f=T.MathUtils.clamp((125-abs(v.z))/73,0,1)
          const time=max(0,t-.16*(1-f))
          const floor=height(v.x,v.z)
          const y=max(floor+.19,v.y-time*time*8.5)
          v.x+=o.outward*f*min(10,time*3.2)
          v.z+=Math.sign(o.z)*f*min(8,time*time)*sin(f*3.3)
          v.y=y
          return
        }
        const f=1-abs(v.z)/52
        const bend=f*f*(1-cos(t*4.68)*Math.exp(-2.87*t))
        v.y=max(15.06,v.y-bend*7.94)
        v.z+=Math.sign(o.z)*bend*4.18
        v.x+=o.outward*bend*.45
      }
      const end=state.back?o.hangersAt:o.parts.length
      for(let j=state.back?o.cablesAt:o.hangersAt;j<end;j++){
        const part=o.parts[j],k=part.i*16,a=part.type.base
        if(!state.back&&abs(a[k+14])>52)continue
        top.fromArray(a,k+12);bottom.copy(top)
        delta.fromArray(a,k+4)
        top.addScaledVector(delta,.5);bottom.addScaledVector(delta,-.5)
        pull(top);pull(bottom)
        delta.subVectors(top,bottom)
        const w=Math.hypot(a[k],a[k+1],a[k+2])
        size.set(w,delta.length(),w)
        q.setFromUnitVectors(up,delta.normalize())
        tx.compose(top.lerp(bottom,.5),q,size)
        part.type.mesh.setMatrixAt(part.i,tx)
        dirty(part.type.mesh.instanceMatrix,part.i)
      }
      if(t>=3.1)slack.splice(i,1)
    }
  }
  function pier(o,p,dir,r,delay){
    // Keep an irregular concrete stump with exposed bars, separating the
    // head at the same shear plane so the ramp does not float on a pillar.
    const rand=noise(o.id),y=o.h*.38
    const upper=new V(o.x,(y+o.h)/2,o.z),lower=new V(o.x,y/2,o.z)
    const base=surface(material,'Pier stump',lower,false),cap=surface(material,'Pier cap',upper)
    const ring=[]
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8,rad=1.35/max(abs(sin(a)),abs(cos(a)))
      ring.push(new V(o.x+cos(a)*rad,y+o.h*(rand()-.5)*.188,o.z+sin(a)*rad))
    }
    const axis=new V(o.x,y,o.z)
    for(let j=0;j<16;j++){
      const v=ring[j],w=ring[(j+1)%16],h=v.clone().setY(o.h),k=w.clone().setY(o.h)
      const a=v.clone().setY(0),b=w.clone().setY(0)
      base.quad(a,v,w,b,0x908679)
      base.tri(axis,w,v,rand()>.5?0x534b47:0x736d65)
      if(j%2===0)base.rod(v,v.clone().add(new V(rand()-.5,rand()*.65+.32,rand()-.5)),.057,0x5c423c)
      cap.quad(v,h,k,w,0xa79a8c);cap.tri(axis,v,w,0x796f63)
      cap.tri(upper.clone().setY(o.h),k,h,0x6a655b)
    }
    place(o.parts,null)
    const foot=base.finish(),head=cap.finish()
    group.add(foot,head);feet.push(foot)
    release(o,head,[],upper,'pier',delay,p,dir,r)
    const a=active.at(-1),sign=Math.sign(o.x-o.pier.x)
    a.v.x=sign*5.71;a.spin.z=-sign*1.72;a.v.y=1.15
  }
  function damage(p,r,dir=down){
    if(abs(p.z)>190+r||abs(p.x)>431+r)return 0
    dir=dir||down
    const broken=new Map()
    let count=0
    for(const o of intact){
      const dx=max(0,abs(o.x-p.x)-o.w/2),dz=max(0,abs(o.z-p.z)-o.d/2)
      if(dx*dx+dz*dz>r*r)continue
      const dy=max(0,abs(o.y-p.y+(o.slope||0)*T.MathUtils.clamp(p.z-o.z,-o.d/2,o.d/2))-o.h/2)
      if(dx*dx+dy*dy+dz*dz>r*r)continue
      if(o.slope!=null&&r<4.64&&!fissures.has(o)){scar(o,p,r);count++;continue}
      broken.set(o,0)
      if(o.outward){
        for(const s of slabs)if(!s.dead&&abs(s.x-o.x+o.outward*10.8)<.001&&abs(s.z-o.z)<10)
          broken.set(s,.26+abs(s.z-o.z)*.025)
      }else if(o.pier&&!o.pier.dead)broken.set(o.pier,.16)
    }
    // Let settled debris slide or tumble again under a fresh hit.
    for(let i=rest.length-1;i>=0&&active.length<152;i--){
      const a=rest[i]
      if(a.scale<1||a.pos.distanceToSquared(p)>(r+a.width*.55)**2)continue
      rest.splice(i,1)
      a.resting=false;a.hits=0;a.sleep=0
      a.v.set(0,min(8,3+r),0);a.spin.set(.63,.39,.62)
      active.push(a)
    }
    // A second impulse can deflect objects already clear of their joints.
    for(const a of active){
      if(a.wet||a.age<.18||a.pos.distanceToSquared(p)>(r+a.width*.55)**2)continue
      a.v.addScaledVector(dir,min(r,8)*.66)
      if(a.splitAt!==Infinity&&r>1.5)a.splitAt=min(a.splitAt,a.age+.023)
      a.spin.z+=.51*Math.sign(a.pos.x-p.x||1);count++
    }
    if(!broken.size)return count
    // Release short stranded islands between breaches rather than allowing
    // a strip of road to stay suspended on severed cables.
    const affected=new Set()
    for(const o of broken.keys())if(o.slope!=null)affected.add(o.x)
    for(const x of affected){
      const bays=rows.get(x)
      let prev=-1
      for(let i=0;i<bays.length;i++){
        if(!bays[i].dead&&!broken.has(bays[i]))continue
        if(prev>=0&&i-prev<=4&&abs(bays[i].z)<72&&abs(bays[prev].z)<72){
          for(let j=prev+1;j<i;j++)broken.set(bays[j],.64+.087*(j-prev))
        }
        prev=i
      }
    }
    if(r>5)for(const o of intact)if(o.pier&&broken.has(o.pier)&&!broken.has(o))
      broken.set(o,broken.get(o.pier)+.23)
    for(const o of broken.keys())o.dead=true
    for(const [o,delay] of broken){
      if(o.slope!=null)deck(o,p,dir,r,delay+.018*abs(o.z-p.z))
      else if(o.outward)tower(o,p,dir,r)
      else pier(o,p,dir,r,delay)
    }
    let n=0
    for(const o of intact)if(!o.dead)intact[n++]=o
    intact.length=n
    return count+broken.size
  }
  function contact(a,water,height){
    const p=a.pos.clone()
    // Contact begins at the lowest corner of a rotating panel, not at
    // its centre. Keep the impact on the same side of the waterline.
    if(a.corner>=0){
      temp.fromArray(a.mesh.userData.support,a.corner).applyQuaternion(q).add(a.pos)
      if((abs(temp.z)<72)===water)p.copy(temp)
    }
    p.y=water?(scene.userData.flood?.level??SEA):height(p.x,p.z)
    if(a.kind==='girder'){
      if(water)scene.userData.onChipSplash?.(p,.77)
      else scene.userData.onPostImpact?.(p)
      return
    }
    if(water){
      river++
      // Small partial sections use a more compact splash.
      if(a.kind!=='wire')wash.impact(p,a.width)
      scene.userData.onRiverImpact?.(p,a.width,true)
    }else{
      land++
      if(a.kind!=='lip'&&a.kind!=='wire'){
        const scar=scuff(p,min(4.5,a.width*.68),height,a.o.id*17+land,material)
        marks.push(scar);group.add(scar)
        if(marks.length>30)remove(marks.shift())
        scene.userData.onFloorImpact?.(p,a.width,a.v.clone().setY(0).normalize(),true,true)
      }
    }
    if(a.kind!=='wire'&&a.kind!=='lip')scene.userData.onBridgeImpact?.(p,a.width,water)
  }
  function settle(a,dt,h){
    const {v,spin}=a
    if(!a.hits)contact(a,false,h)
    a.hits++
    if(a.hits<3&&v.y< -2.7){
      v.y*=-.19;v.x*=.52;v.z*=.52;spin.multiplyScalar(-.34)
    }else{
      a.resting=true
      v.y=0;spin.multiplyScalar(Math.exp(-dt*13))
    }
  }
  function step(a,dt,height){
    a.age+=dt
    if(a.age<=0)return true
    dt=min(dt,a.age)
    const {pos,v,spin,angle,half}=a
    const wet=a.wet
    if(wet){
      v.multiplyScalar(Math.exp(-dt*1.94));spin.multiplyScalar(Math.exp(-dt*2.83))
      v.y-=dt*12
    }else v.y-=dt*14.8
    pos.addScaledVector(v,dt)
    angle.addScaledVector(spin,dt)
    if(a.resting){
      const drag=Math.exp(-dt*8.6)
      v.multiplyScalar(drag)
      for(const k of ['x','z']){
        const target=Math.round(angle[k]/Math.PI)*Math.PI+.145*sin(a.origin.z*13+a.origin.x*3+(k==='z'?2:0))
        angle[k]=target+(angle[k]-target)*drag
      }
    }
    q.setFromEuler(rotation.set(angle.x,angle.y,angle.z,'YXZ'))
    // Project the rotating section onto the surface normal. For the jagged
    // decks the local origin is slightly off-centre; use actual corner
    // samples at rest instead of holding a slab up on its empty AABB.
    temp.copy(upAxis).applyQuaternion(inv.copy(q).invert())
    let extent=abs(temp.x)*half.x+abs(temp.y)*half.y+abs(temp.z)*half.z
    a.corner=-1
    if(!wet&&a.mesh&&pos.y<extent+.3){
      const b=a.mesh.userData.support
      let minY=Infinity
      for(let j=0;j<b.length;j+=3){
        const y=temp.x*b[j]+temp.y*b[j+1]+temp.z*b[j+2]
        if(y<minY){minY=y;a.corner=j}
      }
      extent=-minY
    }
    if(wet){
      if(pos.y+extent<SEA-.68||a.age>7.5)return false
    }else{
      const water=scene.userData.ground?.isWater?.(pos.x,pos.z)??(abs(pos.z)<72)
      const level=water?(scene.userData.flood?.level??SEA):height(pos.x,pos.z)
      if(pos.y-extent<=level||a.resting){
        // A low approach can strike the bank before the normal second
        // shear. Let the two halves take the collision independently.
        if(a.splitAt!==Infinity&&!a.hits&&v.y< -3&&active.length<152){
          a.splitAt=a.age
          return true
        }
        if(water){
          contact(a,true,height);a.wet=true;a.resting=false
          v.multiplyScalar(.61);v.y=min(v.y,-4);spin.multiplyScalar(.75)
        }else{
          pos.y=level+extent
          settle(a,dt,height)
        }
      }
    }
    return true
  }
  const placeAt=new V(),offset=new V(),impulse=new V(),stretch=new V()
  function display(a,h=0){
    const k=a.scale
    placeAt.copy(a.pos)
    if(k<1)placeAt.y=h+(a.pos.y-h)*k
    if(a.mesh){
      a.mesh.quaternion.copy(q);a.mesh.position.copy(placeAt)
      a.mesh.scale.setScalar(k);a.mesh.updateMatrixWorld(true)
    }
    if(a.parts.length){
      tx.compose(placeAt,q,stretch.setScalar(k))
      tx.multiply(move.makeTranslation(-a.origin.x,-a.origin.y,-a.origin.z))
      place(a.parts,tx)
    }
  }
  function peel(a,edge){
    // Let the lower chord and one diagonal rotate clear of the parapet.
    // Their original instanced slots already carry the right bridge paint.
    if(active.length>=149)return
    const ribs=[]
    for(let i=a.parts.length-1;i>=0;i--){
      const part=a.parts[i],k=part.i*16,base=part.type.base
      if(abs(base[k+12]-a.o.x)<9.91)continue
      if(base[k+13]>a.o.y+.56||abs(base[k+14]-a.o.z)>a.o.d*.15)continue
      ribs.push(part)
      a.parts.splice(i,1)
    }
    if(!ribs.length)return
    const minPt=new V(Infinity,Infinity,Infinity),maxPt=new V(-Infinity,-Infinity,-Infinity)
    for(const part of ribs){
      const k=part.i*16,base=part.type.base
      for(let j=0;j<3;j++){
        const w=(abs(base[k+j])+abs(base[k+4+j])+abs(base[k+8+j]))*.5
        minPt.setComponent(j,min(minPt.getComponent(j),base[k+12+j]-w))
        maxPt.setComponent(j,max(maxPt.getComponent(j),base[k+12+j]+w))
      }
    }
    const origin=minPt.clone().lerp(maxPt,.5)
    const beam=release(a.o,null,ribs,origin,'girder',0,a.pos,down,0)
    beam.half.subVectors(maxPt,minPt).multiplyScalar(.5)
    beam.width=1.6
    offset.subVectors(origin,a.origin).applyQuaternion(q)
    beam.pos.copy(a.pos).add(offset)
    beam.v.copy(a.v).add(impulse.crossVectors(a.spin,offset))
    beam.v.x+=edge?3.7:-3.7
    beam.spin.copy(a.spin)
    beam.spin.x+=2.21*sin(origin.z*3.2);beam.spin.y+=(edge?1:-1)*(1.13+.73*sin(origin.z))
    beam.angle.copy(a.angle)
    beam.age=a.age
    display(beam)
    girders++
  }
  function split(a){
    // Preserve each half's world transform and tangential velocity across
    // the break. The outside piece carries its original railing and lamps.
    splits++
    remove(a.mesh)
    const edge=a.origin.x<a.o.x?0:1
    if(a.parts.length)peel(a,edge)
    if(a.kind!=='lip')scene.userData.onFloorShear?.(a.pos,temp.copy(a.v).normalize(),true)
    for(let i=0;i<2;i++){
      const mesh=fragment(a.mesh.userData.split[i],a.o)
      group.add(mesh)
      const body=release(a.o,mesh,i===edge?a.parts:[],mesh.position,a.kind,0,a.pos,down,0)
      offset.subVectors(body.origin,a.origin).applyQuaternion(q)
      body.pos.copy(a.pos).add(offset)
      body.v.copy(a.v).add(impulse.crossVectors(a.spin,offset))
      body.v.addScaledVector(offset,1.66/max(1,offset.length()))
      body.spin.copy(a.spin)
      body.spin.z+=i?1.32:-1.32
      body.spin.y+=i?-.46:.46
      body.angle.copy(a.angle)
      body.age=a.age
      display(body)
    }
  }
  function update(dt,height){
    if(slack.length)rebound(dt,height)
    wash.update(dt)
    for(let i=rest.length-1;i>=0;i--){
      const a=rest[i],s=rubbleScale(a.sleep+=dt,a.o.id*127+Math.round(a.origin.x*17+a.origin.z*19))
      if(scene.userData.flood?.level>0&&scene.userData.ground?.isWater?.(a.pos.x,a.pos.z)&&active.length<152){
        a.wet=true;a.resting=false;a.age=.2;a.v.y=-2
        a.splitAt=Infinity;active.push(a);rest.splice(i,1)
        continue
      }
      if(s===1)continue
      if(!s){retire(a);rest.splice(i,1);continue}
      a.scale=s
      q.setFromEuler(rotation.set(a.angle.x,a.angle.y,a.angle.z,'YXZ'))
      display(a,height(a.pos.x,a.pos.z))
    }
    if(!active.length)return
    for(let i=active.length-1;i>=0;i--){
      const a=active[i]
      let alive=true
      for(let left=dt;left>1e-6&&alive;left-=1/120)alive=step(a,min(1/120,left),height)
      if(!alive){retire(a);active.splice(i,1);continue}
      if(a.age<=0)continue
      if(a.age>=a.splitAt){
        if(!a.wet&&!a.hits&&active.length<152){
          active.splice(i,1);split(a);continue
        }
        a.splitAt=Infinity
      }
      display(a)
      if(a.resting&&a.hits>104){
        if(a.kind==='wire'){retire(a);active.splice(i,1);continue}
        active.splice(i,1);rest.push(a)
        if(rest.length>62)retire(rest.shift())
      }
    }
  }
  // Shoot a loose panel in its current orientation. Give the shot that
  // separated it a short clearance window to avoid a double hit.
  function ray(origin,dir,range,radius){
    if(radius||(!active.length&&!rest.length))return null
    let best=null
    raycaster.set(origin,dir);raycaster.far=range
    for(const list of [active,rest])for(const a of list){
      if(!a.mesh||a.age<.18||a.wet||a.scale<1||a.pos.distanceToSquared(origin)>(range+13)**2)continue
      hits.length=0
      a.mesh.raycast(raycaster,hits)
      for(const h of hits)if(h.distance<=range){
        const normal=h.face.normal.clone().applyQuaternion(a.mesh.quaternion)
        if(normal.dot(dir)>0)normal.negate()
        best={id:a.o.id,distance:h.distance,point:h.point,normal,bridgePart:true}
        range=raycaster.far=h.distance
      }
    }
    return best
  }
  function reset(){
    for(const list of [active,rest,lips]){
      for(const a of list)remove(a.mesh)
      list.length=0
    }
    for(const mesh of marks)remove(mesh)
    for(const mesh of feet)remove(mesh)
    feet.length=slack.length=0
    for(const mesh of fissures.values())remove(mesh)
    marks.length=0;hits.length=0;fissures.clear()
    // The caller restores every base pose on reset, even when another impact
    // happens before the next render. Discard stale partial upload regions.
    for(const b of buffers){
      b.clearUpdateRanges()
      b.addUpdateRange(0,b.array.length)
    }
    wash.reset()
    cuts=river=land=loose=knocked=area=splits=girders=0
  }
  function stats(){
    return {cuts,splits,girders,foam:wash.active,river,land,loose,knocked,area,cracks:fissures.size,active:active.length,rest:rest.length,marks:marks.length,lips:lips.length}
  }
  return {damage,update,ray,reset,stats}
}
