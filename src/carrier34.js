import {Vector3 as V,Quaternion,Euler,Matrix4} from 'three'
import {OBB} from 'three/addons/math/OBB.js'

const down=new V(0,-1,0),zero=new V()
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))

// Same ship-space coordinate system as the live deck, including the centre
// offset of the spinning rotor. The outer nacelle is round, not a 66 m box.
function volumes(p){
  const boxes=[]
  const box=(x,y,z,w,h,d)=>boxes.push({center:new V(x,y,z),half:new V(w/2,h/2,d/2)})
  if(p.duct){
    // Inscribed chords avoid crushing buildings in the corners of a fan.
    for(let i=-8;i<=8;i++){
      const dz=i*3.86
      box(p.x,-4.2,p.z+dz,2*Math.sqrt(33*33-(Math.abs(dz)+1.93)**2),11.6,3.86)
    }
  }else{
    box(p.x,-2.3,p.z,p.w,4.6,p.d)
    box(p.x,-(4.6+p.depth)/2,p.z,p.w*.87,p.depth-4.6,p.d*.87)
  }
  return boxes
}

export function carrier34(scene,root,parts,colliders,home,hooks,fragment,ground,boxHit,fanHit){
  // The carrier does not patrol. Restrict its candidate set once, then use
  // a 15-axis oriented-box test against each surviving building footprint.
  const lots=(hooks.lots??[]).filter(l=>Math.abs(l.x-home.x)<245+l.w/2&&Math.abs(l.z-home.z)<245+l.d/2)
    .map(l=>({lot:l,body:new OBB(new V(l.x,2*l.floors,l.z),new V(l.w/2,2*l.floors,l.d/2))}))
  const cells=new Map(parts.map(p=>[p,volumes(p)]))
  const crushed=new Set(),groundHits=new Set(),walls=[],scars=[],bodies=[]
  const hull=new OBB(),basis=new Matrix4(),sample=new V(),bottom=new V()
  let clock=0,nextFx=0,nextJob=0,landed=0,crashFx=null
  function impact(point,r,force=false){
    if(clock<nextFx){
      if(force)crashFx=point
      return
    }
    nextFx=clock+.31
    hooks.impact?.(point,r,down.clone())
  }
  function testSites(p,mesh,pivot){
    if(!lots.length||crushed.size===lots.length)return
    const radius=p.duct?34:Math.hypot(p.w,p.d,p.depth)*.5
    sample.set(p.x,p.duct?-4.2:-p.depth*.5,p.z).sub(pivot).applyQuaternion(mesh.quaternion).add(mesh.position)
    for(const {lot,body} of lots){
      if(crushed.has(lot)||sample.y>body.halfSize.y*2+radius||
        Math.abs(sample.x-lot.x)>body.halfSize.x+radius||Math.abs(sample.z-lot.z)>body.halfSize.z+radius)continue
      hull.rotation.setFromMatrix4(basis.makeRotationFromQuaternion(mesh.quaternion))
      for(const volume of cells.get(p)){
        hull.center.copy(volume.center).sub(pivot).applyQuaternion(mesh.quaternion).add(mesh.position)
        hull.halfSize.copy(volume.half)
        if(!hull.intersectsOBB(body,1e-8))continue
        crushed.add(lot)
        // The impact loads only this building's bearing floor. The engine
        // drops its upper structure intact instead of deleting all floors.
        walls.push(lot)
        const hit=new V(clamp(sample.x,lot.x-lot.w/2,lot.x+lot.w/2),
          Math.min(lot.floors*4,sample.y),clamp(sample.z,lot.z-lot.d/2,lot.z+lot.d/2))
        impact(hit,Math.min(29,radius))
        break
      }
    }
  }
  function drain(){
    // Audio throttling must never cancel a physical impact. Keep the two
    // queues independent of frame rate, with heavy building jobs first.
    if(crashFx&&clock>=nextFx){impact(crashFx,44);crashFx=null}
    if(clock<nextJob)return
    if(walls.length){
      const lot=walls.shift()
      const r=Math.hypot(lot.w,lot.d)*.5+2
      hooks.collapse?.(new V(lot.x,.12,lot.z),r,down.clone(),lot)
      nextJob=clock+.066
    }else if(scars.length){
      const {point,r}=scars.shift()
      hooks.surface?.(point,r,down.clone())
      nextJob=clock+.06
    }
  }
  function support(p,mesh,pivot){
    // Sample all four lower corners of the service hull, or the low point
    // on a tilted circular intake. Keep the resulting contact in bottom.
    const q=mesh.quaternion
    let gap=Infinity
    const touch=(x,y,z)=>{
      sample.set(x,y,z).sub(pivot).applyQuaternion(q).add(mesh.position)
      const floor=sample.y>1?0:ground(sample.x,sample.z)
      const h=sample.y-floor
      if(h<gap){gap=h;bottom.copy(sample).setY(floor)}
    }
    if(p.duct){
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4
        touch(p.x+30*Math.cos(a),-10,p.z+30*Math.sin(a))
      }
    }else{
      for(const x of [-1,1])for(const z of [-1,1])
        touch(p.x+p.w*.365*x,-p.depth,p.z+p.d*.38*z)
      touch(p.x,-p.depth,p.z)
    }
    return gap
  }
  function terrainContact(p,mesh,pivot,speed){
    if(groundHits.has(p))return
    groundHits.add(p)
    sample.set(p.x,p.duct?-10:-p.depth,p.z).sub(pivot).applyQuaternion(mesh.quaternion).add(mesh.position)
    const point=sample.clone().setY(ground(sample.x,sample.z))
    const width=p.duct?53:Math.min(p.w,p.d)
    const mass=p.duct?23500:p.w*p.d*p.depth
    // Crater volume tracks impact energy. Cap the radius at the width
    // of the immediate contact patch, not the full broken-off wing.
    const force=Math.cbrt(mass*speed*speed/65000000)
    const r=clamp(14.5*force,6,width*.51)
    scars.push({point,r})
    impact(point.clone(),r)
  }
  // Existing isolated test maps can supply a ray-only skyline. The city
  // uses oriented volumes above, even when sound is on cooldown.
  function examine(p,mesh,pivot,speed,dt){
    if(lots.length)testSites(p,mesh,pivot)
    else if(hooks.roof&&clock>=nextFx){
      sample.set(p.x,-(p.depth??10),p.z).sub(pivot).applyQuaternion(mesh.quaternion).add(mesh.position)
      const len=speed*dt+1.5
      sample.y+=len
      const hit=hooks.roof(sample,down,len+.04)
      if(hit)impact(hit.point.clone(),p.duct?22:16)
    }
    return support(p,mesh,pivot)
  }
  function shipContact(speed,dt){
    let contact=null
    for(const p of parts){
      if(!p.hp)continue
      if(examine(p,root,zero,speed,dt)<=0&&!contact)contact=bottom.clone()
    }
    if(contact)impact(contact,44,true)
    return !!contact
  }
  function release(members,speed,dir,grouped=false){
    const first=members[0],pivot=new V()
    let mass=0
    for(const p of members){
      const weight=p.duct?23500:p.w*p.d*p.depth
      pivot.addScaledVector(sample.set(p.x,p.duct?-3:-p.depth*.5,p.z),weight)
      mass+=weight
    }
    pivot.divideScalar(mass)
    const m=fragment(members,pivot)
    m.name=first.duct?'Meridian • broken lift':'Meridian • fractured hull'
    m.position.copy(pivot).applyQuaternion(root.quaternion).add(root.position)
    m.quaternion.copy(root.quaternion)
    const k=parts.indexOf(first)
    const vel=new V(pivot.x*(grouped ? .10 : .027),-2-speed,pivot.z*(grouped ? .10 : .024))
    if(dir)vel.addScaledVector(dir,3.8)
    const spin=new V(.16+.27*Math.sin(k*7),.12*Math.cos(k),.30*Math.sin(k+1))
    if(grouped)spin.multiplyScalar(.62)
    const radius=Math.max(...members.map(p=>pivot.distanceTo(p.point)+(p.duct?36:Math.hypot(p.w*.5,p.d*.5,Math.max(p.depth,p.x===56&&!p.z?33:0)))))
    scene.add(m)
    bodies.push({m,pivot,members,vel,spin,radius,fan:first.duct?first:null,
      boxes:colliders.filter(b=>members.includes(b.part)),age:0,resting:false,
      settle:0,strikeSpeed:0,restPose:new Quaternion()})
  }
  function split(speed,neighbors){
    // Break the frame into port, starboard, centre, bow and stern.
    // If a prior attack removed a link,
    // a disconnected island must not remain glued across an empty hole.
    const group=p=>Math.abs(p.x)>=56?Math.sign(p.x)*2:Math.sign(p.z)
    const left=new Set(parts.filter(p=>p.hp&&!p.duct))
    for(const first of left){
      const members=[first]
      left.delete(first)
      for(const p of members)for(const n of neighbors.get(p))
        if(group(n)===group(first)&&left.delete(n))members.push(n)
      release(members,speed,null,true)
    }
    for(const f of parts)if(f.duct&&f.hp)release([f],speed,null,true)
  }
  const orient=new Euler(0,0,0,'YXZ')
  function step(b,dt){
    const {m,pivot,vel,members,spin}=b
    b.age+=dt
    if(b.strikeSpeed){
      b.settle+=dt
      vel.multiplyScalar(Math.exp(-3.2*dt))
      m.quaternion.slerp(b.restPose,1-Math.exp(-7*dt))
    }else{
      vel.y-=18*dt
      m.rotateX(spin.x*dt).rotateY(spin.y*dt).rotateZ(spin.z*dt)
    }
    m.position.addScaledVector(vel,dt)
    let low=Infinity
    for(const p of members)low=Math.min(low,examine(p,m,pivot,-vel.y,dt))
    if(low>0&&!b.strikeSpeed)return
    if(!b.strikeSpeed){
      b.strikeSpeed=Math.max(1,-vel.y)
      vel.y=0
      orient.setFromQuaternion(m.quaternion,'YXZ')
      orient.x=clamp(orient.x*.18,-.07,.07)
      orient.z=clamp(orient.z*.18,-.07,.07)
      b.restPose.setFromEuler(orient)
    }
    // Rock back onto the support points. Keep the wreck at full scale
    // permanently until a city reset, even after its impact FX have ended.
    m.position.y-=low
    for(const p of members)if(!groundHits.has(p)&&support(p,m,pivot)<1.25)
      terrainContact(p,m,pivot,b.strikeSpeed)
    if(b.settle>=1.14){
      b.resting=true
      m.updateMatrix()
      m.matrixAutoUpdate=false
      landed++
    }
  }
  function update(dt){
    clock+=dt
    if(landed<bodies.length){
      for(let t=dt;t>1e-8;t-=1/60){
        for(const b of bodies)if(!b.resting)step(b,Math.min(t,1/60))
      }
    }
    drain()
  }
  const inv=new Quaternion(),o=new V(),d=new V(),candidate=new V(),normal=new V()
  function rubbleRay(origin,dir,max=Infinity,r=0){
    if(!bodies.length||dir.lengthSq()<1e-14)return null
    let best=max,found=false
    for(const b of bodies){
      o.subVectors(origin,b.m.position)
      const t=clamp(-o.dot(dir),0,best)
      if(o.lengthSq()+t*(t+2*o.dot(dir))>(b.radius+r)**2)continue
      inv.copy(b.m.quaternion).invert()
      o.applyQuaternion(inv).add(b.pivot)
      d.copy(dir).applyQuaternion(inv)
      if(b.fan){
        const dist=fanHit(o,d,b.fan,r,best,candidate)
        if(dist!==Infinity&&dist<=best){
          found=true;best=dist
          normal.copy(candidate).applyQuaternion(b.m.quaternion)
        }
      }else for(const box of b.boxes){
        const dist=boxHit(o,d,box,r,best,candidate)
        if(dist!==Infinity&&dist<=best){
          found=true;best=dist
          normal.copy(candidate).applyQuaternion(b.m.quaternion)
        }
      }
    }
    return found?{carrierWreck:true,point:origin.clone().addScaledVector(dir,best),distance:best,normal:normal.clone()}:null
  }
  function reset(){
    for(const b of bodies){
      b.m.removeFromParent()
      if(!b.fan)b.m.geometry.dispose()
    }
    bodies.length=scars.length=walls.length=landed=clock=nextFx=nextJob=0
    crashFx=null
    crushed.clear()
    groundHits.clear()
  }
  const stats=()=>({debris:bodies.length-landed,resting:landed,wreckParts:bodies.length,
    crushed:crushed.size,groundHits:groundHits.size,pendingHits:walls.length+scars.length})
  return {shipContact,release,split,update,rubbleRay,reset,stats}
}
