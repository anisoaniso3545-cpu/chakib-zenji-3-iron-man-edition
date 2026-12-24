import {Color,Vector3 as V,Quaternion,Raycaster} from 'three'
import {stamp19} from './astoria19.js'
import {rubbleScale} from './ruins.js'
const {min,max,sin,abs,floor}=Math
const clip=(x,l=0,h=1)=>max(l,min(h,x))
const up=new V(0,1,0)
const concrete=new Color(0x98928a),steel=new Color(0x5d5652),soot=new Color(0x383335)
const directions=[new V(1,0,0),new V(-1,0,0),new V(0,0,1),new V(0,0,-1)]

// The local origin is the sill, +Z is the original outside of the bay.
// Whole panes preserve the atlas coordinates of their source storey.
function brokenFrame(Batch,mat,t,row,rand,depth){
  const b=new Batch(),w=row.span,half=w*.5,face=row.face
  const u=[-row.z,row.z,row.x,-row.x][face]-half
  const wall=t.hotel?9:t.style,bays=Math.round(w/(face<2?t.stepZ:t.stepX))
  const step=w/bays
  const tint=t.color.clone().multiplyScalar(.82)
  const block=(x,y,z,dx,dy,dz,color)=>b.solid([x,y,z,x+dx,y+dy,z+dz],color)
  for(let i=0;i<bays;i++){
    const x=-half+step*i
    const end=i===0||i===bays-1
    const snapped=end&&rand()<.72,top=snapped?1.32+rand()*1.7:3.88
    const opening=i===1&&bays>2&&rand()<.67
    if(t.astoria&&(end||opening)){
      stamp19(b,'Rupture',x+.5*step,0,0,2,step/4,.8+.32*rand())
    }else if(!opening){
      const skin=[x,0,-.32,x+step,top,0]
      b.solid(skin,concrete,null,0,2)
      b.panel(skin,2,wall,(u+i*step)/32+t.phase,-(row.y+top)/32,step/32,top/32,tint)
      block(x,.16,.012,step,.17,.08,steel)
    }else{
      block(x,.1,-.28,step,.76,.29,soot)
      block(x,3.38,-.24,step,.27,.25,steel)
    }
    block(x,-.06,-.55,.28,top+.13,.59,concrete)
    block(x+.045,top,-.39,.058,rand()*.65+.16,.059,steel)
    block(x+.178,top,-.46,.046,rand()*.43+.12,.047,steel)
    const length=depth*(.72+rand()*.28)
    b.solid([x,-.32,-length,x+step,.014,-.15],concrete,[-1,-1,-1,-1,15,-1])
    block(x,-.55,-length,.47,.3,length-.11,steel)
    for(let n=0;n<4;n++){
      const side=step*.25,edge=length+rand()*.45
      block(x+n*side,-.28,-edge,side,.24,edge-length+.05,n%2?steel:concrete)
      block(x+(n+.43)*side,-.14,-edge-.5,.052,.054,.62,soot)
    }
  }
  const mesh=b.mesh(mat,true)
  mesh.name='Hinged facade '+t.id
  return mesh
}

// Bounded collection of large pieces. A landed piece costs no matrix
// writes until its support is lost or another impact wakes it.
export function createSalvage(scene,Batch,mat,rnd){
  // A building's static chunk has an identity transform and remains in
  // the scene for the whole session, even after the last bay breaks.
  const items=[]
  const tmp=new V(),vertex=new V(),pitch=new Quaternion(),yaw=new Quaternion()
  let now=0
  function retire(i){
    const {mesh}=items[i]
    mesh.removeFromParent();mesh.geometry.dispose()
    items.splice(i,1)
  }
  function support(a){
    const {t,mesh}=a,{x,z}=mesh.position
    const col=floor((x-t.base)/t.stepX),row=floor((z-t.back)/t.stepZ)
    if(t.grid&&col>=0&&col<t.nx&&row>=0&&row<t.nz){
      const plane=t.nx*t.nz
      for(let j=min(t.floors,floor((a.limit+.025)/4))-1;j>=0;j--)
        if(t.grid[j*plane+row*t.nx+col])return 4*(j+1)
    }
    return scene.userData.ground?.(x,z)??0
  }
  function add(t,mesh,limit,normal,w,angular,extent,speed,seed,roof=false){
    if(items.length>=48)retire(0)
    const rand=rnd(seed),v=normal.clone().multiplyScalar(clip(speed*.09,1,4))
    const axis=new V(normal.z,0,-normal.x)
    const initial=mesh.quaternion.clone()
    const verts=mesh.geometry.attributes.position
    const a={mesh,t,w,initial,axis,angular,extent,limit,verts,v,seed,roof,
      turn:(rand()-.5)*.49,angle:0,spin:0,rest:false,bounces:0,rebounds:0}
    v.y=-min(speed*.28,9)
    a.bed=support(a)
    if(mesh.position.y>a.bed+3)v.y=-min(speed*.66,25)
    t.chunk.add(mesh);items.push(a)
  }
  function frame(a,part,row,pos,speed){
    if(row.edge<2||row.span<2||a.frames>=16)return
    const seed=a.t.id*527+row.y*17+row.face*107+part.lost*11+row.x*7|0
    const rand=rnd(seed),dir=directions[row.face]
    const normal=dir.clone().applyQuaternion(part.mesh.quaternion).setY(0).normalize()
    const mesh=brokenFrame(Batch,mat,a.t,row,rand,2.4+rand()*3.4)
    mesh.position.copy(pos)
    mesh.quaternion.copy(part.mesh.quaternion).multiply(yaw.setFromAxisAngle(up,Math.atan2(dir.x,dir.z)))
    const stop=rand()<.48?.64+rand()*.83:-1.22-rand()*.30
    add(a.t,mesh,part.bed,normal,row.span,Math.sign(stop)*(.75+rand()*.55),stop,speed,seed)
    a.frames++
  }
  function rooftop(a,part){
    const mesh=part.mesh
    mesh.name='Toppled machinery '+a.t.id
    const normal=new V(part.dx,0,part.dz)
    if(normal.lengthSq()<.01)normal.copy(a.towards)
    normal.normalize()
    scene.remove(mesh)
    const tilt=part.height>10?1.52:part.height>3?.083+.22*abs(part.yaw):.46+.47*abs(part.yaw)
    add(a.t,mesh,part.bed,normal,min(12,a.span*.28),.64,tilt,13,a.t.id+floor(part.start.x*113),true)
  }
  const pick=new Raycaster(),hits=[]
  function ray(origin,dir,distance,radius){
    if(!items.length)return null
    pick.set(origin,dir)
    pick.far=distance+radius
    let best=null
    for(const a of items){
      if(a.retiring)continue
      const {mesh}=a
      if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
      const sphere=mesh.geometry.boundingSphere
      tmp.copy(sphere.center).applyQuaternion(mesh.quaternion).add(mesh.position)
      if(pick.ray.distanceSqToPoint(tmp)>(sphere.radius+radius)**2)continue
      if(mesh.matrixWorldNeedsUpdate||!a.rest)mesh.updateMatrixWorld()
      hits.length=0
      mesh.raycast(pick,hits)
      for(const hit of hits){
        const d=max(0,hit.distance-radius)
        if(d>=distance)continue
        const normal=hit.face.normal.clone().applyQuaternion(mesh.quaternion)
        distance=d;pick.far=d+radius
        best={id:a.t.id,distance,normal,point:origin.clone().addScaledVector(dir,d),building:true,moving:true}
      }
    }
    return best
  }
  function disturb(point,r,dir,pulse){
    let touched=false
    for(const a of items){
      if(a.retiring||pulse&&pulse.id!==a.t.id)continue
      const d=tmp.subVectors(a.mesh.position,point).length()
      if(d>r+.43*a.w||pulse&&abs(tmp.y)>3.8){
        const g=a.mesh.geometry
        if(!g.boundingBox)g.computeBoundingBox()
        if(g.boundingBox.distanceToPoint(tmp.applyQuaternion(yaw.copy(a.mesh.quaternion).invert()))>r)continue
        tmp.applyQuaternion(a.mesh.quaternion)
      }
      const force=min(10,r*1.1+2)*clip(1-d/(r+.5*a.w),.35,1)
      a.recoil=Math.min(.33,force*.064)
      a.recoilAge=0
      if(tmp.x*tmp.x+tmp.z*tmp.z<.02)tmp.set(-a.axis.z,.12,a.axis.x)
      tmp.setY(.12).normalize()
      a.v.addScaledVector(tmp,force)
      if(dir)a.v.addScaledVector(dir,force*.29)
      a.v.y=max(a.v.y,force*.69)
      a.v.clampLength(0,15)
      a.turn+=tmp.x*.21;a.rest=false;a.rebounds=0;touched=true
    }
    return touched
  }
  function recheck(t){
    for(const a of items)if(a.t===t&&a.rest&&!a.retiring&&a.bed>0&&!t.grid[a.anchor]){
      a.rest=false;a.rebounds=0
    }
  }
  function update(dt){
    now+=dt
    let dirty=false
    for(let i=items.length-1;i>=0;i--){
      const a=items[i],{v,mesh}=a,p=mesh.position
      if(a.rest){
        const scale=rubbleScale(now-a.landed,a.seed)
        if(scale===1)continue
        a.retiring=true
        // Retire groups of triangles from the ragged ends, without
        // elastically shrinking the windows or moving the support plane.
        const n=floor(mesh.geometry.index.count*scale/6)*6
        if(!n){retire(i);dirty=true;continue}
        if(n!==mesh.geometry.drawRange.count){mesh.geometry.setDrawRange(0,n);dirty=true}
        continue
      }
      dirty=true
      mesh.matrixWorldNeedsUpdate=true
      const stopped=a.bounces>=2
      if(!stopped){
        const sign=Math.sign(a.extent)
        a.angular+=sign*(a.roof?4.1:5.7+5*abs(sin(a.angle)))*dt
        a.angle+=a.angular*dt
        if((a.angle-a.extent)*sign>=0){
          a.angle=a.extent
          a.angular*=-.19
          a.turn*=.38
          a.bounces++
          if(a.bounces===2)a.angular=0
        }
      }
      a.spin+=a.turn*dt
      let impulse=0
      if(a.recoil){
        a.recoilAge+=dt
        impulse=Math.sign(a.extent)*a.recoil*sin(13*a.recoilAge)*Math.exp(-5*a.recoilAge)
        if(a.recoilAge>=.96){impulse=0;a.recoil=0}
      }
      pitch.setFromAxisAngle(a.axis,a.angle-impulse)
      mesh.quaternion.copy(yaw.setFromAxisAngle(up,a.spin)).multiply(pitch).multiply(a.initial)
      p.addScaledVector(v,dt);p.y-=14.5*dt*dt;v.y-=29*dt
      a.bed=support(a)
      if(a.bed<=-4.9&&a.limit<4){
        if(p.y< -6-a.w){retire(i);continue}
        if(p.y< -5){v.y=max(-8,v.y);v.x*=.95;v.z*=.95}
        continue
      }
      // Project real vertices on world up, including the torn outriggers.
      tmp.copy(up).applyQuaternion(pitch.copy(mesh.quaternion).invert())
      const vertices=a.verts.array
      let landing=-Infinity
      if(a.limit>=4){
        // A sill straddling a surviving shop can rest on the lip even
        // when the centre has crossed the street line. Test the contact
        // vertices against the supporting grid, including a new breach.
        const {t}=a,ground=scene.userData.ground?.(p.x,p.z)??0
        const base=(floor(a.limit/4)-1)*t.nz*t.nx
        for(let k=0;k<vertices.length;k+=3){
          vertex.fromArray(vertices,k).applyQuaternion(mesh.quaternion)
          if(a.limit-vertex.y<=landing)continue
          const x=floor((p.x+vertex.x-t.base)/t.stepX),z=floor((p.z+vertex.z-t.back)/t.stepZ)
          const shelf=x>=0&&x<t.nx&&z>=0&&z<t.nz&&t.grid[base+z*t.nx+x]
          const level=shelf?a.limit:ground
          if(level-vertex.y>landing){landing=level-vertex.y;a.bed=level;a.anchor=shelf?base+z*t.nx+x:-1}
        }
        if(a.bed<=-4.9){
          if(p.y< -6-a.w)retire(i)
          continue
        }
      }else{
        for(let k=0;k<vertices.length;k+=3)
          landing=max(landing,a.bed-(tmp.x*vertices[k]+tmp.y*vertices[k+1]+tmp.z*vertices[k+2]))
      }
      if(p.y<=landing+.005){
        p.y=landing
        if(v.y<-6&&a.rebounds<2){
          v.y=min(2.4,-v.y*.14);a.rebounds++
          v.x*=.6;v.z*=.6;a.turn*=.76
        }else{
          v.y=0
          const friction=Math.exp(-dt*7)
          v.x*=friction;v.z*=friction;a.turn*=friction
          if(stopped&&!a.recoil&&v.lengthSq()<.008&&abs(a.turn)<.03){
            a.rest=true;a.landed=now
            v.set(0,0,0);a.turn=0
          }
        }
      }
    }
    return dirty
  }
  function reset(){while(items.length)retire(items.length-1);now=0}
  return {frame,rooftop,disturb,recheck,ray,update,reset,dispose:reset}
}
