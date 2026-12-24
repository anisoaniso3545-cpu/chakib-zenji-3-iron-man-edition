import * as T from 'three'
import data from '../models/generated/carrier33data.js'
import {polish} from './titanSurface.js'

// All structural parts share two batches (shell + close detail). Each part
// owns contiguous index ranges, so opening a hole needs no remesh.
const {sin,cos,PI}=Math, tau=2*PI
const [carbon,steel,alloy,white,orange,cyan,blue]=data.colors
const amber=0xff9941,red=0xff3439,glass=0x182535,asphalt=0x313a43
const colors=new Map()
function paint(hex){
  if(!colors.has(hex)) colors.set(hex,new T.Color(hex).multiplyScalar(hex===cyan?3:hex===red||hex===amber?4:1))
  return colors.get(hex)
}
const v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3()
class Batch{
  p=[]; n=[]; c=[]; i=[]
  face(points,color){
    const c=paint(color),i=this.p.length/3
    v0.fromArray(points[0])
    v1.fromArray(points[1]).sub(v0).cross(v2.fromArray(points[2]).sub(v0)).normalize()
    for(const p of points){
      this.p.push(...p)
      this.n.push(v1.x,v1.y,v1.z)
      this.c.push(c.r,c.g,c.b)
    }
    for(let k=2;k<points.length;k++) this.i.push(i,i+k-1,i+k)
  }
  box(x,y,z,w,h,d,c,baseW=w,baseD=d,dx=0,dz=0){
    const row=(x,y,z,w,d)=>[[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]]
    const top=row(x,y+h/2,z,w,d),low=row(x+dx,y-h/2,z+dz,baseW,baseD)
    this.face(top,c)
    for(let i=0;i<4;i++){const j=(i+1)%4;this.face([low[i],low[j],top[j],top[i]],c)}
    this.face(low.reverse(),c)
  }
  plate(x,z,w,d,c,y=.016){
    this.face([[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]],c)
  }
  line(x,z,x1,z1,w,c,y=.04){
    const scale=.5*w/Math.hypot(x1-x,z1-z),a=(z1-z)*scale,b=(x-x1)*scale
    this.face([[x+a,y,z+b],[x-a,y,z-b],[x1-a,y,z1-b],[x1+a,y,z1+b]],c)
  }
  ring(x,z,r,w,c,y=.045,segments=56){
    for(let i=0;i<segments;i++){
      const a=i/segments*tau,b=(i+1)/segments*tau
      const point=(angle,R)=>[x+R*cos(angle),y,z+R*sin(angle)]
      this.face([point(a,r),point(b,r),point(b,r+w),point(a,r+w)],c)
    }
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setIndex(this.i)
    return g
  }
  module([count,verts,faces,cornerNormals],X=0,Y=0,Z=0,turn=0){
    for(let i=0;i<count;i++){
      const a=turn+i*tau/count,C=cos(a),S=sin(a)
      const points=verts.map(([x,y,z])=>[X+C*x+S*z,Y+y,Z+C*z-S*x])
      const start=this.n.length
      for(const [color,...indices] of faces)this.face(indices.map(j=>points[j]),data.colors[color])
      // Split normals from Blender follow the pitched airfoil, retaining the
      // hard edge where the brushed cap wraps around the blade tip.
      if(cornerNormals){
        let offset=start
        for(const [x,y,z] of cornerNormals){
          this.n[offset++]=C*x-S*y
          this.n[offset++]=z
          this.n[offset++]=-C*y-S*x
        }
      }
    }
  }
}
function rotor(far=false){
  const duct=new Batch(),rotor=new Batch()
  if(!far){
    duct.module(data.duct)
    rotor.module(data.blade)
    rotor.module(data.hub)
  }else{
    // Match the envelope and the illuminated intake without panel seams.
    const point=(a,r,h)=>[r*cos(a),h,r*sin(a)]
    for(let i=0;i<32;i++){
      const a=i*tau/32,b=(i+1)*tau/32
      function band(r,y,R,Y,c){
        duct.face([point(a,r,y),point(b,r,y),point(b,R,Y),point(a,R,Y)],c)
      }
      band(25,4,32,4,alloy)
      band(32,4,33,1,white)
      band(33,1,33,-5,i%2?steel:blue)
      band(33,-5,31,-7,alloy)
      band(31,-7,26,-7,cyan)
      band(26,-7,25,4,steel)
    }
    for(let i=0;i<16;i++){
      const a=i*tau/16
      const points=[point(a,2,0),point(a+.38,2,0),point(a+.42,24,1),point(a+.19,24,1)]
      rotor.face(points,alloy)
      rotor.face(points.reverse(),steel)
    }
    rotor.box(0,0,0,5,7,5,alloy)
  }
  return [duct.geometry(),rotor.geometry()]
}
function pad(base,fine,x,z){
  base.plate(x,z,24,24,carbon)
  base.ring(x,z,10.1,.37,white,.045,48)
  fine.ring(x,z,9.52,.13,orange)
  for(const s of [-1,1]){
    base.plate(x+s*2.7,z,1.35,8.5,white,.05)
    for(let j=-1;j<2;j++){
      fine.plate(x+s*11.74,z+j*8,.16,2,cyan,.054)
      fine.plate(x+j*8,z+s*11.74,2,.16,cyan,.054)
    }
  }
  base.plate(x,z,4.2,1.45,white,.052)
  for(let i=0;i<32;i++){
    const a=i*tau/32
    fine.line(x+10.78*sin(a),z+10.78*cos(a),x+11.36*sin(a),z+11.36*cos(a),i%4?.11:.43,i%4?alloy:amber,.06)
  }
}
function tower(base,fine,solid,x,z){
  base.module(data.island,x,0,z)
  fine.module(data.bridge,x,0,z)
  for(const s of [-1,1])base.box(x+3.4*s,22.72,z-4,.14,4.2,.14,steel,.32,.32)
  base.box(x,27.3,z-4,.14,9,.14,steel,.32,.32)
  base.box(x,18.75,z+6,.83,6,.83,steel)
  base.box(x,22,z+6,9.5,1.3,1.24,steel)
  solid(x,4,z,14,8,21)
  solid(x,12,z,18.2,8,27)
  solid(x,18,z-4,9,5,12)
  solid(x,22,z+6,10,2,1.5)
  solid(x,26,z-4,1,12,1)
}
function cargo(base,fine,solid,x,z){
  for(const s of [-1,1]){
    for(let j=-1;j<=1;j++){
      const X=x+s*3.1,Z=z+j*9,h=j===0||s===1&&j===1?5.4:2.7
      base.box(X,h*.5,Z,4.14,h-.13,6.62,steel,4.5,6.75)
      for(let y=0;y<h;y+=2.7){
        fine.module(data.locker,X,y,Z)
        fine.module(data.coupler,X,y,Z,s===1?PI:0)
      }
      solid(X,h/2,Z,5.1,h,7.6)
    }
  }
}
// Runway 18/36. Minimal stencil with a gap at each joint.
function numeral(b,x,z,sign,digit){
  const strokes=[[0,-2],[1.24,-1],[1.24,1],[0,2],[-1.24,1],[-1.24,-1],[0,0]]
  for(const i of digit){
    const [u,v]=strokes[+i]
    b.plate(x+u*sign,z+v*sign,u?.52:2.28,u?1.56:.52,white,.054)
  }
}
// The central keel is built in sliding lengths. An impact can cut the
// illuminated service trench at every panel join without a dangling shell.
function keel(a,b,p,solid){
  const {x,z,d,depth}=p,t=Math.sign(z),s=Math.sign(x)
  if(!x){
    const nose=Math.abs(z)>54
    const base=depth+4.5
    a.box(0,-depth-1,z,18,6,d-.05,blue,11,d-.05)
    a.box(0,-base,z,10.8,1.3,d-.05,white,8,d-.12)
    a.box(0,-base-.73,z,5.3,.27,d-.14,carbon)
    a.box(0,-base-.98,z,.48,.27,d-.15,cyan)
    solid(0,-depth-2,z,15,5,d)
    for(const side of [-1,1]){
      const X=side*10
      a.box(X,-depth+.84,z,5,6,d-.09,alloy,2.4,d-.64,-side*2.7)
      a.box(X+side*.55,-depth+.04,z,3.8,1.43,d-.12,orange,3.8,d-.12,-side*1.1)
      for(let j=0;j<5;j++)b.box(X+side*2.85,-depth+2.6,z+(j-2)*d*.19,2.2,3.6,.57,steel,2.2,.57,-1.7*side)
      if(!nose)continue
      // Twin approach vanes and an inset glass observation gallery.
      a.box(side*10,-3,z+t*12,6,6,8,white,5,13,side*.4,-t*3)
      a.box(side*10,-2.8,z+t*16,6.1,2.1,1.7,glass,6.1,1.7,0,-t*.58)
      a.box(side*10,-1.7,z+t*16,5.3,.32,1.91,cyan)
      solid(side*10,-3,z+t*12,6,6,8)
    }
    if(nose){
      a.box(0,-5.7,z+t*10,14,9,10,alloy,11,7,0,-t*5)
      a.box(0,-3,z+t*13,14,3,7,glass,14,7,0,-t*2)
      a.box(0,-.7,z+t*12,14,1.38,8,carbon)
      solid(0,-3.3,z+t*12,14,6.55,7.9)
      for(let k=-4;k<=4;k++)b.box(k*1.5,-2.86,z+t*16.5,.18,2.92,.17,white,.18,.17,0,-t*2)
    }
  }else if(Math.abs(x)===28){
    const dx=-s*6
    a.box(x+dx,-depth+1,z,16,5,d-.14,alloy,9,d-.37,-s*3)
    a.box(x+dx-s*3,-depth-1.6,z,8,.5,d-.85,blue)
    for(let i=0;i<5;i++)b.box(x+dx-s*3,-depth-2,z+(i-2)*d*.16,6,.45,d*.12,carbon)
    a.box(x+dx-s*4,-depth-2.25,z,.96,.46,d-.7,orange)
    a.box(x+s*6,-depth-1,z,4,3,d*.81,steel,3,d*.76)
    a.box(x+s*6,-depth-2.51,z,.44,.22,d*.51,amber)
  }else if(Math.abs(x)===56&&z){
    // Structural jaw at each nacelle. A second connection is on its wing.
    const yaw=Math.atan2(-.52*t,s)
    a.module(data.yoke,72*s,0,47*t,yaw)
    b.module(data.yokeCap,72*s,0,47*t,yaw)
    solid(s*71,-5,t*45,10,6,17)
    a.box(x,-4.8,t*54,25,5,4,white,19,3,-s*1,-t*2)
    a.box(x,-4.8,t*55.3,22,2,2,glass,20,2,-s*.2,-t*.9)
    a.box(x,-3.7,t*55.6,20,.36,1.4,amber)
    solid(x,-4.8,t*54,23,5,4)
  }
}
// Meridian runway components. The central 96 m × 90 m remains clear.
function paintDeck(a,b,part,solid){
  const {x,z,w,d}=part,X=Math.abs(x),Z=Math.abs(z),s=Math.sign(x),t=Math.sign(z)
  const thick=part.depth
  a.box(x,-1,z,w-.025,2,d-.025,carbon)
  a.box(x,-3.3,z,w-.14,2.6,d-.14,alloy)
  a.box(x,-(thick+4.6)/2,z,w-.15,thick-4.6,d-.15,steel,w*.73,d*.76)
  a.box(x,-thick+.08,z,w*.71,.48,d*.67,carbon)
  for(const sign of [-1,1]){
    a.box(x+sign*w*.29,-thick-.2,z,.86,.54,d*.58,alloy)
    a.box(x+sign*(w/2-.016),-1,z,.19,.56,d*.8,blue)
    a.box(x,-1,z+sign*(d/2-.016),w*.83,.49,.19,blue)
    // Dielectric gasket beneath the landing deck, inset slit beacons.
    b.box(x,-1,z+sign*d/2,w*.68,.18,.22,steel)
    if(X===56||X===92)b.box(x+sign*(w/2-.02),-3.1,z,.19,2.4,.84,steel)
    if(Z>=36)b.box(x,-3.1,z+sign*(d/2-.02),.84,2.4,.19,steel)
  }
  a.plate(x,z,w-.21,d-.21,X?X===56?0x4b5661:0x586673:asphalt,.006)
  keel(a,b,part,solid)
  if(X===56||X===92)b.module(data.bilge,x,-thick-.11,z)
  // Recessed plate seams, access hatches and runway edge beacons.
  for(let i=1;i<4;i++)b.plate(x+w*(i/4-.5),z,.068,d-.21,carbon,.012)
  for(let i=1;i<6;i++)b.plate(x,z+d*(i/6-.5),w-.21,.06,carbon,.012)
  for(const side of [-1,1]){
    const edge=x+side*(w/2-1.08)
    a.plate(edge,z,.3,d-.22,!x?white:orange,.022)
    b.plate(edge-side*.35,z,.063,d-.22,white,.025)
    for(let i=0;i<6;i++){
      const along=z+d*((i+.5)/6-.5)
      b.plate(edge+side*.56,along,.45,1.22,carbon,.027)
      b.plate(edge+side*.56,along,.18,.76,cyan,.03)
      if(i%2===0&&X===28){
        b.plate(edge-side*.95,along,.78,1.56,carbon,.031)
        for(let k=-2;k<=2;k++)b.plate(edge-side*.95,along+k*.27,.65,.16,alloy,.033)
      }
    }
  }
  if(!x){
    if(Z===36){
      numeral(b,-2*t,z+14*t,t,t>0?'01236':'12')
      numeral(b,2*t,z+14*t,t,t>0?'023456':'0123456')
    }
    for(let i=0;i<d/9;i++)if(!(Z===36&&Math.abs(z-d*.5+4.5+i*9)>45))a.plate(0,z-d*.5+4.5+i*9,.39,4.25,white,.025)
    for(const sign of [-1,1]){
      a.plate(sign*10.2,z,.15,d-.03,orange,.028)
      if(Z>50)for(let k=0;k<6;k++)a.plate(sign*(2+k*1.35),z,.78,d*.74,white,.031)
      else for(let j=0;j<2;j++)b.line(2*sign,z-12+j*16,6.6*sign,z-7+j*16,.65,alloy,.033)
    }
  }else if(X===28&&Z===36){
    pad(a,b,x,z)
    for(const dir of [-1,1]){
      b.plate(x,z+dir*13.47,23.4,.15,white,.046)
      for(let j=-5;j<=5;j++){
        b.line(x+j*2-1.42,z+dir*14.14,x+j*2-.5,z+dir*15.51,.49,orange,.047)
      }
    }
  }
  else if(X===28){
    // Paired scissor doors of the in-deck cargo lifts.
    a.plate(x,z,w*.78,d*.8,carbon)
    for(const sign of [-1,1]){
      a.plate(x+sign*w*.185,z,w*.36,d*.76,steel,.023)
      for(let k=-5;k<=5;k++)b.line(x+sign*(w*.39-1),z+k*d*.066,x+sign*w*.39,z+(k+.5)*d*.066,.65,orange,.035)
      b.plate(x+sign*w*.2,z+sign*d*.34,w*.23,.18,cyan,.037)
    }
  }else if(X===56){
    if(x>0&&!z)tower(a,b,solid,x+3,z)
    else if(z)cargo(a,b,solid,x+s*4,z)
    else{
      a.plate(x-3,z,19,30,carbon)
      for(const u of [-1,1])for(let k=-3;k<=3;k++){
        a.module(data.baffle,x-3+u*4.55,0,z+k*4)
        b.module(data.shutters,x-3+u*4.55,0,z+k*4)
        solid(x-3+u*4.55,.88,z+k*4,9,1.8,3.76)
      }
    }
  }else{
    // Wing service wells, keyed chevrons and pair of tether tracks.
    const well=x-s*3
    a.plate(well,0,31,34,carbon,.018)
    for(const side of [-1,1]){
      a.plate(well+side*7.62,0,14.7,33.3,steel,.021)
      b.plate(well+side*14.23,0,.24,33,white,.026)
      for(let j=-4;j<=4;j++){
        b.plate(well+side*7.26,j*3.48,11.74,2.96,0x596573,.027)
        b.plate(well+side*11.42,j*3.48,.21,2.63,carbon,.031)
        b.line(well+side*14.9,j*3.48,well+side*15.46,j*3.48+1.57,.82,orange,.03)
      }
      for(const end of [-1,1]){
        b.line(well+side*8,end*9,well+side*4,end*12,.32,alloy,.033)
        b.line(well+side*4,end*12,well+side*2,end*12,.32,alloy,.033)
      }
    }
    for(const sign of [-1,1]){
      const zz=sign*(d/2-3.3)
      a.module(data.yoke,s*99,0,sign*30,-sign*PI/2)
      b.module(data.yokeCap,s*99,0,sign*30,-sign*PI/2)
      a.module(data.outrigger,x,0,zz)
      b.module(data.intake,x,0,zz)
      solid(x,1,zz,33,2,10)
    }
    const edge=x+s*(w/2-2)
    a.box(edge,3,0,2,6,35,alloy,4,43)
    solid(edge,3,0,3.5,6,40)
    for(let i=-3;i<=3;i++)a.box(edge,5.63,i*5,2.2,.21,1.12,amber)
  }
}
function finish(turbine=false){
  const m=new T.MeshPhysicalMaterial({
    vertexColors:true,metalness:turbine ? .86 : .58,roughness:turbine ? .255 : .43,
    clearcoat:turbine ? .48 : .23,clearcoatRoughness:turbine ? .145 : .32
  })
  if(!turbine)m.defines={...m.defines,MERIDIAN_FLIGHT_DECK:1}
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance+=max(vec3(0.),vColor.rgb-vec3(1.));')
    // Flush tie-downs and seams disappear below one screen pixel. Sampling
    // the same untransformed position as the Titan finish keeps them locked
    // to the airframe in banking flight without a separate decal pass.
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      #if defined(MERIDIAN_FLIGHT_DECK) && !defined(USE_INSTANCING)
        float sheetMask=step(.005,vBindMetal.y)*(1.-step(.024,vBindMetal.y));
        vec2 sheets=vBindMetal.xz/vec2(3.5,3.);
        vec2 pitch=max(fwidth(sheets),vec2(.0001));
        vec2 joint=abs(fract(sheets+.5)-.5);
        vec2 recess=1.-smoothstep(vec2(.003),vec2(.006)+pitch*.63,joint);
        float zoom=(1.-smoothstep(.02,.13,max(pitch.x,pitch.y)))*sheetMask;
        vec2 rivet=(fract(sheets)-.5)*vec2(3.5,3.);
        float dPin=length(rivet),px=max(pitch.x,pitch.y)*3.3;
        float pin=1.-smoothstep(.071,.077+px*.53,dPin);
        float ring=1.-smoothstep(.089,.12+px*.53,dPin);
        float seams=max(recess.x,recess.y);
        vec2 cell=floor(sheets);
        float tint=fract(dot(cell,vec2(.2451,.9227))+cell.x*cell.y*.169);
        diffuseColor.rgb*=1.+zoom*(.106*(tint-.5)-.42*seams-.79*pin+.63*(ring-pin));
        roughnessFactor+=zoom*(.065*seams+.058*(tint-.5)-.14*(ring-pin));
        // Recessed wrap-around bridge glazing.
        if(vBindMetal.y>10.84&&vBindMetal.y<14.22&&vColor.r<.018){
          roughnessFactor=.128;
          metalnessFactor=.78;
        }
      #endif
    `)
  }
  return polish(m,{scale:.4,strength:.85})
}
export function makeMeridian(root){
  const panels=[],fans=[],colliders=[],base=new Batch(),fine=new Batch()
  const material=finish()
  function panel(x,z,w,d,depth){
    const p={x,z,w,d,depth,point:new T.Vector3(x,0,z),maxHp:84,hp:84}
    panels.push(p)
    function solid(x,y,z,w,h,d){
      colliders.push({part:p,min:new T.Vector3(x-w/2,y-h/2,z-d/2),max:new T.Vector3(x+w/2,y+h/2,z+d/2)})
    }
    solid(x,-2.3,z,w,4.6,d)
    solid(x,-(4.6+depth)/2,z,w*.87,depth-4.6,d*.87)
    const start=[base.i.length,fine.i.length],begin=base.c.length
    paintDeck(base,fine,p,solid)
    p.spans=[[start[0],base.i.length],[start[1],fine.i.length]]
    p.begin=begin;p.end=base.c.length
  }
  for(const z of [-36,0,36])for(let x=-56;x<=56;x+=28)panel(x,z,28,36,x===0?21:Math.abs(x)===28?15:11)
  for(const s of [-1,1]){
    for(const x of [-28,0,28])panel(x,s*63,28,18,x===0?16:10)
    panel(s*92,0,44,58,12)
  }
  const batches=[base,fine].map((src,i)=>{
    const g=src.geometry(),m=new T.Mesh(g,material)
    m.name=i?'Meridian • seams and approach lights':'Meridian • flight deck'
    root.add(m)
    return {mesh:m,index:g.index,original:g.index.array.slice()}
  })
  const color=batches[0].mesh.geometry.attributes.color,original=color.array.slice()
  const near=rotor(),far=rotor(true)
  for(const z of [-64,64])for(const x of [-102,102]){
    const mat=finish(true)
    const duct=new T.Mesh(near[0],mat),spin=new T.Mesh(near[1],mat)
    duct.name='Meridian • lift '+(fans.length+1)
    duct.position.set(x,-3,z)
    duct.add(spin)
    root.add(duct)
    fans.push({x,z,point:new T.Vector3(x,1.6,z),maxHp:108,hp:108,duct,spin,mat})
  }
  // Far away all four propulsion units fit within a few pixels of each
  // other. Keep individual frustum culling for a pilot standing on deck.
  const [ducts,blades]=far.map(g=>{
    const mesh=new T.InstancedMesh(g,material,4)
    mesh.visible=false
    mesh.boundingSphere=new T.Sphere(new T.Vector3(),156)
    root.add(mesh)
    return mesh
  })
  blades.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix=new T.Matrix4()
  let close=true
  function setRotors(updateDucts=false){
    if(close)return
    let i=0
    for(const f of fans)if(f.hp){
      if(updateDucts){
        f.duct.updateMatrix()
        ducts.setMatrixAt(i,f.duct.matrix)
      }
      blades.setMatrixAt(i,matrix.makeRotationY(f.spin.rotation.y).setPosition(f.duct.position))
      i++
    }
    blades.count=ducts.count=i
    if(updateDucts)ducts.instanceMatrix.needsUpdate=true
    blades.instanceMatrix.needsUpdate=true
  }
  function lod(isNear){
    if(isNear===close)return
    close=isNear
    batches[1].mesh.visible=isNear
    ducts.visible=blades.visible=!isNear
    for(const f of fans)f.duct.visible=isNear&&f.hp>0
    setRotors(true)
  }
  function refresh(p){
    if(p.duct){
      p.duct.visible=close&&p.hp>0
      setRotors(true)
      p.mat.color.setRGB(1,.28+.72*p.hp/p.maxHp,.17+.83*p.hp/p.maxHp)
      return
    }
    for(let i=0;i<2;i++){
      const [a,b]=p.spans[i],{index,original}=batches[i]
      if(p.hp===0)index.array.fill(0,a,b)
      else if(p.hp===p.maxHp)index.array.set(original.subarray(a,b),a)
      else continue
      index.needsUpdate=true
    }
    if(!p.hp)return
    const strength=p.hp/p.maxHp
    for(let k=p.begin;k<p.end;k+=3){
      color.array[k]=original[k]*(.5+.5*strength)
      color.array[k+1]=original[k+1]*(.15+.85*strength)
      color.array[k+2]=original[k+2]*(.13+.87*strength)
    }
    color.needsUpdate=true
  }
  // Keep contiguous rows together on fracture. Copy only the shell ranges
  // once per rigid body, never mutate the original sections used by reset.
  function fragment(members,center){
    const p=members[0]
    if(p.duct){
      const m=new T.Mesh(far[0],material)
      m.add(new T.Mesh(far[1],material))
      m.children[0].rotation.y=p.spin.rotation.y
      return m
    }
    const batch=batches[0],geometry=new T.BufferGeometry()
    const size=members.reduce((n,k)=>n+k.end-k.begin,0)
    for(const key of ['position','normal','color']){
      const src=batch.mesh.geometry.attributes[key].array,dst=new Float32Array(size)
      let off=0
      for(const k of members){
        dst.set(src.subarray(k.begin,k.end),off)
        off+=k.end-k.begin
      }
      geometry.setAttribute(key,new T.BufferAttribute(dst,3))
    }
    const count=members.reduce((n,k)=>n+k.spans[0][1]-k.spans[0][0],0)
    const ix=new Uint16Array(count)
    let off=0,j=0
    for(const k of members){
      const [a,b]=k.spans[0],base=off-k.begin/3
      for(let f=a;f<b;f++)ix[j++]=batch.original[f]+base
      off+=(k.end-k.begin)/3
    }
    geometry.setIndex(new T.BufferAttribute(ix,1))
    geometry.translate(-center.x,-center.y,-center.z)
    return new T.Mesh(geometry,material)
  }
  return {panels,fans,colliders,lod,refresh,fragment,setRotors}
}
