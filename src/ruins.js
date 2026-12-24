import * as T from 'three'

// Measured since touchdown, never since release. Stagger the cleanup so a
// whole street of fragments cannot disappear on one frame. Shared by bridges.
export function rubbleScale(restSeconds,seed=0){
  if(restSeconds<=17)return 1
  const delay=17+7*((Math.imul(seed|0,0x9e3779b1)>>>0)/4294967296)
  const f=Math.min(1,Math.max(0,(restSeconds-delay)/3))
  return 1-f*f*(3-2*f)
}

// Shared material detail at three scales, with a cracked, sandblasted face.
// Built once, CPU mirrors are retained on the four small instanced meshes.
export function castConcrete(random) {
  const size=256,pixels=new Uint8Array(size*size*4)
  const offset=(x,y)=>4*((x&255)+size*(y&255))
  const coarse=Float32Array.from({length:256},()=>random()*.78+.50)
  const at=(i,j)=>coarse[(i&15)+(j&15)*16]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=offset(x,y)
    const i=x>>4,j=y>>4,u=x/16-i,v=y/16-j
    const a=at(i,j)*(1-u)+at(i+1,j)*u,b=at(i,j+1)*(1-u)+at(i+1,j+1)*u
    const l=Math.min(255,(a*(1-v)+b*v)*(92+random()*172))
    pixels[k]=pixels[k+1]=pixels[k+2]=l;pixels[k+3]=255
  }
  for(let i=0;i<69;i++){
    let x=random()*size,y=random()*size,theta=random()*6.28
    const count=8+random()**3*120
    for(let j=0;j<count;j++){
      theta+=random()*.74-.37
      x+=Math.cos(theta);y+=Math.sin(theta)
      const k=offset(x,y),q=offset(x+1,y+1)
      for(let c=0;c<3;c++){
        pixels[k+c]*=.26
        pixels[q+c]=Math.min(255,pixels[q+c]+30)
      }
    }
  }
  const map=new T.DataTexture(pixels,size,size)
  map.generateMipmaps=true;map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
  return map
}

// Faces use their own normals, with the aggregate projected down the
// dominant axis. A broad slab should reflect light as a slab, not have
// highlights that converge at a triangle fan in its centre.
const concrete=[1,.98,.91],dark=[.14,.135,.13],iron=[.29,.185,.126]
const steel=[.22,.25,.27],chrome=[.72,.73,.68],glass=[.28,.6,.73]
const grey=[.56,.54,.49],tile=[1.15,.85,.66]
const mix=(p,q,t)=>p.map((x,i)=>x+t*(q[i]-x))
function pieces(scale=1){
  const pos=[],rgb=[],uv=[]
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  function tri(p,q,r,color,level=1){
    a.fromArray(p);b.fromArray(q).sub(a);c.fromArray(r).sub(a);b.cross(c)
    const x=Math.abs(b.x),y=Math.abs(b.y),z=Math.abs(b.z)
    const u=x>y&&x>z?2:0,v=y>=x&&y>=z?2:1
    for(const k of [p,q,r]){
      pos.push(...k);uv.push(k[u]*scale,k[v]*scale)
      rgb.push(color[0]*level,color[1]*level,color[2]*level)
    }
  }
  function quad(p,q,r,s,color,level=1){
    tri(p,q,r,color,level);tri(p,r,s,color,level)
  }
  // Extrude between two convex rings, clockwise when viewed from above.
  function skin(lo,hi,color,noise=0,random){
    for(let i=0;i<lo.length;i++){
      const n=(i+1)%lo.length
      const shade=noise?1-noise*random():1
      tri(lo[i],hi[i],hi[n],color,shade)
      tri(lo[i],hi[n],lo[n],color,noise?shade*(1-noise*random()):shade)
    }
  }
  function cap(ring,color){
    for(let i=1;i<ring.length-1;i++)tri(ring[0],ring[i+1],ring[i],color)
  }
  // Sweep a rectangular section along a bent line. The four corners stay
  // welded at each elbow, including on the outward-leaning window frames.
  function rail(points,w,h,color,vertical=false){
    let last
    for(const [x,y,z] of points){
      const cross=vertical?[[x-w,y,z-h],[x+w,y,z-h],[x+w,y,z+h],[x-w,y,z+h]]:
        [[x,y-w,z-h],[x,y+w,z-h],[x,y+w,z+h],[x,y-w,z+h]]
      if(!vertical)cross.reverse()
      if(last)skin(last,cross,color)
      else cap(cross.slice().reverse(),color)
      last=cross
    }
    cap(last,color)
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.computeVertexNormals()
    return geo
  }
  return {tri,quad,skin,cap,rail,finish}
}

// Slab with its moulded long side intact. The stepped diagonal short end
// exposes the second pour and the reinforcement that held the bay together.
export function slab(random){
  const {tri,quad,skin,cap,rail,finish}=pieces(2.6)
  const outline=[[-.54,-.29],[-.47,-.5],[.37,-.5],[.51,-.39],[.45,.14],[.11,.47],[-.29,.47],[-.51,.32]]
  const face=[],lip=[],edge=[],split=[],base=[]
  for(let i=0;i<outline.length;i++){
    const p=outline[i],q=outline[(i+1)%outline.length]
    const straight=i===1||i===5,count=straight?1:3
    for(let j=0;j<count;j++){
      const [x,z]=mix(p,q,j/count),r=j?.89+random()*.18:1
      if(!j)face.push([x*.89,.48,z*.89])
      lip.push([x*.89,.48,z*.89])
      edge.push([x*r,.32+random()*.09,z*r])
      const s=.84+random()*.21
      split.push([x*s,-.14+random()*.27,z*s])
      base.push([x*.9,-.47,z*.9])
    }
  }
  cap(face,concrete)
  skin(edge,lip,concrete,.46,random)
  skin(split,edge,grey,.66,random)
  skin(base,split,dark,.42,random)
  cap(outline.map(([x,z])=>[x*.9,-.47,z*.9]).reverse(),dark)
  for(const z of [-.22,-.07,.08]){
    const x=.47-z*.2
    rail([[.22,.14,z],[x,.12,z],[x+.09+random()*.12,.3+random()*.47,z+.09*random()]],.033,.008,iron)
  }
  // Surface joint between two strips of fractured screed.
  for(const x of [-.28,.113]){
    quad([x-.012,.484,-.441],[x,.484,.421],[x+.009,.484,.421],[x-.003,.484,-.441],grey)
  }
  for(let i=0;i<11;i++){
    const x=random()*.48-.25,z=random()*.7-.35,r=.005+random()*.022
    const a=[x,.49+1.08*r,z],b=[x-r,.47,z-r],c=[x-r*.6,.47,z+r],d=[x+r,.47,z]
    tri(a,b,c,concrete);tri(a,c,d,concrete);tri(a,d,b,grey)
  }
  const geometry=finish()
  geometry.userData.base=base
  return geometry
}

// A peeled bay. Concrete sill, snapped mullions, glass teeth and one bent
// end rail form a single rigid piece. Local Y is thickness at rest.
export function curtainWall(){
  const {rail,tri,quad,finish}=pieces(1.7)
  const foot=[[-.53,-.42,-.49],[.47,-.42,-.49],[.47,-.42,-.39],[-.53,-.42,-.39]]
  rail([[-.53,-.09,-.44],[.12,-.09,-.44],[.47,-.06,-.44]],.33,.051,concrete)
  rail([[-.49,.28,-.43],[.38,.26,-.43],[.52,.1,-.38]],.18,.023,dark)
  rail([[-.42,.09,.43],[.16,.06,.43],[.51,.44,.32]],.14,.026,chrome)
  rail([[-.46,.01,.004],[.22,.04,.018],[.34,.27,-.01]],.11,.018,steel)
  // Rails running along Z use their own orthogonal cross section.
  const stops=[-.44,-.15,.17,.46]
  for(let i=0;i<stops.length;i++){
    const x=stops[i],z=i===3?.28:.455,x1=x+(i===0?.054:i===3?-.104:.01)
    const beam=[x-.016,.2,-.44],right=[x+.016,.2,-.44]
    const end=[x1+.016,.04,z],left=[x1-.016,.04,z]
    quad(beam,left,end,right,chrome)
    quad([x-.016,-.3,-.44],beam,left,[x1-.016,-.36,z],steel)
    quad([x1+.016,-.36,z],end,right,[x+.016,-.3,-.44],steel)
    quad([x-.016,-.3,-.44],[x+.016,-.3,-.44],[x1+.016,-.36,z],[x1-.016,-.36,z],grey)
    foot.push([x1,-.36,z])
    if(!i)continue
    for(let j=0;j<4;j++){
      const u=stops[i-1]+j*.071
      const a=[u,.08,-.39],b=[u+.073,.08,-.39],c=[u+.025,.07,-.29+((j*7+i)%5)*.064]
      tri(a,c,b,glass);tri(a,b,c,steel)
    }
    if(i===2){
      tri([x-.29,.02,.43],[x-.025,.01,.17],[x,.02,.43],glass)
      tri([x-.29,.02,.43],[x,.02,.43],[x-.025,.01,.17],steel)
    }
  }
  const geo=finish()
  geo.userData.base=foot
  return geo
}

// Short failed columns retain vertical steel and bent stirrups. Their
// apparent weight comes from the broken footing and dark compression seam.
function column(random){
  const {skin,cap,rail,finish}=pieces(.63)
  const ring=(x,y,w)=>[[-w+x,y,-w],[w+x,y,-w],[w+x,y,w],[-w+x,y,w]]
  const low=ring(0,-.045,.39),middle=ring(.04,.44,.28),end=ring(.17,1.58,.27)
  for(const p of end)p[1]+=.75*random()-.45
  skin(low,middle,grey,.66,random)
  skin(middle,end,concrete,.28,random)
  cap(end,grey)
  for(const x of [-.16,.16])for(const z of [-.16,.16]){
    rail([[.094+x,.79,z],[.19+x,1.72,z],[.2+x*random()*2,1.94+random()*.8,z+.38*(random()-.5)]],.027,.023,iron,true)
  }
  for(const y of [.54,.67]){
    const a=ring(.067,y,.286),b=ring(.067,y+.032,.286)
    skin(a,b,dark)
  }
  return finish()
}

function windows(random){
  const {rail,tri,finish}=pieces(.41)
  // Twisted window ribbon. Both feet still lie on the slab.
  const mullion=(x,y)=>[x+.18*y,y,-.73*y]
  const bottom=[-1.59,-.41,.63,1.6],heights=[1.48,2.14,2.23,.89]
  rail([[-1.81,.12,0],[-.81,.18,-.07],[1.44,.28,-.11]],.225,.25,grey)
  rail(bottom.map(x=>mullion(x,.41)),.083,.148,chrome)
  rail(bottom.slice(0,3).map((x,i)=>mullion(x,heights[i])),.097,.125,chrome)
  rail(bottom.slice(0,3).map((x,i)=>mullion(x,heights[i]+.16)),.063,.192,steel)
  for(let i=0;i<bottom.length;i++){
    const x=bottom[i],y=heights[i]
    rail([mullion(x,-.045),mullion(x,y)],.065,.071,chrome,true)
    if(i===bottom.length-1)break
    for(let k=0;k<5;k++){
      const left=x+k*.21
      const a=mullion(left,.405),b=mullion(left+.22,.405),c=mullion(left+.04+random()*.13,.5+random()**2*y*.32)
      tri(a,b,c,glass);tri(a,c,b,glass)
    }
  }
  return finish()
}

function scree(random){
  const {skin,cap,finish}=pieces(.65)
  const tones=[dark,concrete,grey,concrete,tile,steel,grey,iron]
  const peak=1.07+random()*.53
  for(let i=0;i<19;i++){
    const u=i/19,r=(.62-u*.45)*(.53+random()*.48)
    const theta=i*2.39+random()*.43,d=.11+Math.sqrt(u)*1.99
    const x=Math.cos(theta)*d,z=Math.sin(theta)*d*.69,h=peak*r*(.46+random()*.53)
    const tone=tones[Math.floor(random()*tones.length)]
    const n=i<5?5:i<11?4:3,base=[],end=[]
    for(let j=0;j<n;j++){
      const angle=theta+6.283*(j+random()*.41)/n
      const a=r*Math.cos(angle),b=r*Math.sin(angle)*.85
      base.push([x+a,-.03,z+b])
      end.push([x+a*(.52+random()*.37)+r*.14,h*(.45+random()*.73),z+b*.78])
    }
    skin(base,end,tone,.62,random)
    cap(end,tone)
    // The contact shadow belongs to the stone, avoiding a shadow pass
    // for several thousand moving facets.
    if(i>7)continue
    const shadow=base.map(([p,_,q])=>[x+(p-x)*1.48,.016,z+(q-z)*1.51])
    cap(shadow,dark)
  }
  return finish()
}

// Attached fragments sleep until struck, undermined, or due to shrink.
export function remnants(scene,material,rnd){
  const pose=new T.Object3D()
  let time=0,nextDecay=Infinity
  const tints=[0xc4bdb4,0x928779,0x727274,0xf5ebd6,0xe7d3b9,0xcacdd2].map(c=>new T.Color(c))
  const ground=(x,z)=>scene.userData.ground?.(x,z)??0
  function group(name,geo,limit){
    const mesh=new T.InstancedMesh(geo,material,limit)
    mesh.setColorAt(0,tints[0])
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0;mesh.visible=false
    mesh.castShadow=name!=='Shattered aggregate'
    mesh.receiveShadow=true;mesh.name=name
    scene.add(mesh)
    const slots=[]
    let cursor=0
    return {mesh,slots,
      put(t,key,cell,x,y,z,yaw,w,h,d,color,r){
        const index=slots.length<limit?slots.length:cursor++%limit
        slots[index]={t,key,cell,x,y,z,r,since:time,yaw,w,h,d}
        nextDecay=Math.min(nextDecay,time+17)
        pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.y=yaw
        pose.updateMatrix()
        mesh.setMatrixAt(index,pose.matrix);mesh.setColorAt(index,color)
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
        mesh.count=slots.length;mesh.visible=true;mesh.boundingSphere=null
      },
      remove(i){
        const last=slots.pop()
        if(i<slots.length){
          slots[i]=last
          mesh.instanceMatrix.copyAt(i,mesh.instanceMatrix,slots.length)
          mesh.instanceColor.copyAt(i,mesh.instanceColor,slots.length)
          mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
        }
        mesh.count=slots.length;mesh.visible=mesh.count>0;mesh.boundingSphere=null
      },
      reset(){
        cursor=slots.length=mesh.count=0;mesh.visible=false
      }
    }
  }
  const scatter=group('Shattered aggregate',scree(rnd(932)),280)
  const piers=group('Column stumps',column(rnd(18)),74)
  const frames=group('Crushed frames',windows(rnd(881)),60)
  const groups=[scatter,piers,frames]
  function spread({t,footprint,towards}){
    const {nx,nz,stepX,stepZ,grid}=t,plane=nx*nz
    const heading=Math.atan2(-towards.x,-towards.z)
    const occupied=new Set(scatter.slots.filter(s=>s.t===t).map(s=>s.cell))
    for(const foot of footprint){
      const random=rnd(foot*979+t.id*27)
      const idx=foot%plane,i=idx%nx,j=Math.floor(idx/nx)
      if(occupied.has(idx))continue
      const edge=i===0||j===0||i===nx-1||j===nz-1
      const x=t.base+(i+.5)*stepX,z=t.back+(j+.5)*stepZ
      let key=foot-plane
      while(key>=0&&!grid[key])key-=plane
      const y=key<0?ground(x,z):4*(Math.floor(key/plane)+1)
      if(y<=(scene.userData.flood?.level??-4.9)+.1&&(scene.userData.ground?.isWater?.(x,z)??true))continue
      // An entire cluster must fit on its supporting floor. For bare soil
      // skip steep banks, crater walls or any uneven patch near the river.
      const place=(batch,dx,dz,yaw,w,h,d,r)=>{
        const u=x+dx,v=z+dz
        if(key<0){
          if(Math.abs(ground(u,v)-y)>.02)return
          for(const a of [-r,0,r])for(const b of [-r,0,r])
            if(Math.abs(ground(u+a,v+b)-y)>.02)return
        }
        const color=tints[Math.floor(random()*tints.length)]
        batch.put(t,key,idx,u,y,v,yaw,w,h,d,color,r)
      }
      const roll=random(),s=.57+.74*random()
      const shift=2.61-s*.95
      place(scatter,(random()-.5)*shift,(random()-.5)*shift,random()*6.28,s,.54+random()*1.15,.9*s,2.34*s)
      if(roll<(edge?.34:.11)){
        const k=.57+random()*.79
        place(piers,(random()-.5)*2,(random()-.5)*2,random()*.69-.33,k,.32+random()*.94,k,k*.62)
      }else if(roll<(edge?.79:.22)){
        const k=.82+random()*.46
        const side=i===0?-1:i===nx-1?1:0,depth=j===0?-1:j===nz-1?1:0
        const yaw=edge?Math.atan2(side,depth):heading
        place(frames,side*1.25,depth*1.25,yaw+random()*.84-.42,k,.52+random()*.91,k,k*2.28)
      }
    }
  }
  function disturb(p,r,pulse){
    let moved=false
    for(const batch of groups){
      const {mesh,slots}=batch
      if(!mesh.visible)continue
      for(let i=slots.length-1;i>=0;i--){
        const s=slots[i],reach=s.r+r
        const intact=s.key<0||s.t.grid[s.key]
        if(intact&&((pulse&&(pulse.id!==s.t.id||Math.abs(p.y-s.y)>3.8))||
          (p.x-s.x)**2+(p.y-s.y)**2+(p.z-s.z)**2>reach*reach))continue
        batch.remove(i)
        moved=true
      }
    }
    return moved
  }
  function update(dt){
    time+=dt
    if(time<nextDecay)return false
    nextDecay=Infinity
    let dirty=false
    for(const batch of groups){
      const {mesh,slots}=batch
      for(let i=slots.length-1;i>=0;i--){
        const s=slots[i],k=rubbleScale(time-s.since,s.cell+Math.round(s.x*11+s.z*13))
        if(k===0){batch.remove(i);dirty=true;continue}
        nextDecay=Math.min(nextDecay,s.since+17)
        if(k===1)continue
        pose.position.set(s.x,s.y,s.z);pose.rotation.y=s.yaw
        pose.scale.set(s.w*k,s.h*k,s.d*k)
        pose.updateMatrix()
        mesh.setMatrixAt(i,pose.matrix)
        mesh.instanceMatrix.needsUpdate=dirty=true
      }
    }
    return dirty
  }
  return {spread,disturb,update,
    reset(){time=0;nextDecay=Infinity;for(const g of groups)g.reset()},
    dispose(){for(const {mesh} of groups){scene.remove(mesh);mesh.geometry.dispose();mesh.dispose()}}
  }
}
