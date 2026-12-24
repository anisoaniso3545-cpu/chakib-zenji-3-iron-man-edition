import {instance,tint} from './instances31.js'
import {offshore} from './coast29.js'
import * as T from 'three'

const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4,PI=Math.PI,up=new V(0,1,0),one=new V(1,1,1)
const clamp=T.MathUtils.clamp
const steel=0x5c5a59,soot=0x211e20,ash=0x383435,rust=0x693e2d,charcoal=0x151517
const burnColor=new T.Color(soot)

// Each panel is built in car space with its own pivot. The first hit
// replaces the opaque road model with an open, hollow chassis. Detaching a
// panel reuses exactly the same parts, pose and pivot as its mounted form.
function damagedCar(car) {
  const sections=[]
  const wagon=car.model==='atlas',sport=car.model==='sable'
  const blackened=new T.Color(car.paint).lerp(new T.Color(soot),.22)
  const scorched=blackened.clone().lerp(new T.Color(rust),.75)
  function section(kind,x,y,z,w,h,d) {
    const obj={kind,center:new V(x,y,z),half:new V(w,h,d).multiplyScalar(.5),parts:[]}
    sections.push(obj)
    return function part(type,X,Y,Z,W,H,D,color,rx=0,ry=0,rz=0){
      const local=new M().compose(new V(X-x,Y-y,Z-z),
        new Q().setFromEuler(new T.Euler(rx,ry,rz)),new V(W,H,D))
      obj.parts.push({type,local,color:new T.Color(color)})
    }
  }
  const frame=section('chassis',0,.47,0,1.8,.66,4.35)
  // Short connected rails allow a crushed nose or bent sill to leave
  // the opposite end at its original length.
  for(let i=-2;i<=2;i++){
    frame('plate',0,.306,-.09+i*.795,1.81,.17,.81,ash)
    frame('bar',0,.41,-.09+i*.73,.36,.15,.747,soot)
    for(const s of [-1,1])frame('bar',s*.72,.303,-.01+i*.836,.156,.198,.864,charcoal,.015*s)
  }
  frame('bar',0,.445,-1.7,1.59,.31,.52,charcoal,.09)
  frame('bar',0,.549,1.499,.98,.46,.88,soot,.06,0,.068)
  frame('plate',0,.776,1.502,.82,.127,.53,steel,-.15,.06,.073)
  frame('plate',0,.53,2.013,1.32,.42,.09,charcoal,.125)
  for(let i=0;i<6;i++)frame('bar',-.354+i*.14,.83,1.55,.052,.082,.508,i%2?ash:steel,-.12)
  for(const s of [-1,1]){
    frame('bar',s*.888,.375,-.12,.109,.212,2.3,scorched,.021*s,0,.051)
    frame('plate',s*.82,.562,1.42,.217,.43,1.19,scorched,.135*s,.078*s,.19*s)
    frame('plate',s*.848,.556,-1.69,.184,.455,.95,scorched,-.07*s,-.11*s,-.184*s)
    frame('bar',s*.59,.7,1.34,.126,.118,.67,steel,.41,.113*s)
    frame('bar',s*.37,.55,-1.57,.072,.089,.84,steel,-.16)
    frame('bar',s*.4,.518,.073,.576,.227,.585,soot)
    frame('plate',s*.393,.663,-.249,.565,.614,.196,charcoal,-.21,0,.094*s)
    frame('bar',s*.394,.992,-.31,.282,.18,.148,ash,-.17)
    frame('bar',0,.345,s*1.46,1.87,.122,.127,soot)
    frame('bar',0,.345,s*2.091,1.71,.144,.144,steel,.08,.04*s)
    // The coupe sheds one long door per side. The upright wagon retains
    // separate sliding glass frames and a high window line under the rails.
    for (const f of sport?[1]:[-1,1]) {
      const z=sport?.043:wagon?f*.476:f*.573-.228
      const width=sport?1.743:wagon?.943:1.094
      const rail=wagon?1.532:sport?1.205:1.367,sill=wagon?1.009:sport?.879:.952
      const door=section('door',s*.884,.882,z,.22,1.067,width)
      door('plate',.945*s,(sill+.398)*.5,z,.105,sill-.363,width,blackened,.014,0,.052*s)
      door('bar',.889*s,sill-.216,z,.078,.387,width*.86,soot)
      door('bar',.999*s,.473,z,.027,.059,width+.004,charcoal)
      door('bar',.999*s,sill-.124,z-width*.319,.032,.041,.201,steel)
      door('bar',.909*s,sill,z,.079,.053,width-.017,steel)
      door('bar',.783*s,rail,z-f*(sport?.28:.111),.044,.055,width-(sport?.55:.233),scorched)
      door('bar',.845*s,(rail+sill)*.5,z-f*(width*.464),.057,rail-sill+.054,.056,ash,0,0,.291*s)
      door('bar',.845*s,(rail+sill)*.5,z+f*(width*.357),.053,rail-sill+.092,.064,blackened,-f*.452,0,.291*s)
      if(f===1&&car.taxi)door('taxi',1.004*s,.674,z,.319,.319,1,0x928982,0,s*PI*.5)
      // Some side glass survives around the lower edges of the frames.
      door('glass',.883*s,sill+.075,z-f*.263,.026,.172,.34,0x598093,.4*f,0,.29*s)
    }
    for(const f of [-1,1]){
      const wheel=section('wheel',s*.914,.345,1.46*f,.252,.69,.69)
      wheel('tire',s*.914,.345,1.46*f,1,1,1,0x171719)
      for(const face of [-1,1])wheel('rim',s*.914+.12*face,.345,1.46*f,.696,.696,1,0xadada9,0,face*PI*.5)
    }
    const cover=section(s===1?'hood':'trunk',0,.924,s*1.737,1.82,.14,s===1?1.154:.95)
    const strip=s===1?.381:.306
    for(const i of [-1,0,1])cover('plate',0,.912-i*strip*.071,s*(1.737+i*strip),1.816,.093,strip+.017,blackened,.071*s,.01,-.032)
    for(const k of [-1,1])cover('bar',k*.608,.853,s*1.737,.039,.037,.89,soot,.071*s)
    if(sport&&s===-1){
      for(const k of [-1,1])cover('bar',k*.572,.961,-2.085,.067,.199,.071,ash,-.241)
      cover('bar',0,1.04,-2.119,1.705,.074,.181,scorched,-.122,.018)
    }
    const end=section('bumper',0,.534,s*2.195,1.99,.64,.31)
    end('plate',0,.451,s*2.196,1.911,.32,.231,scorched,.032,.023*s,-.063*s)
    end('bar',0,.46,s*2.311,1.684,.069,.056,ash,.012,.021*s,-.065*s)
    end('bar',0,.697,s*2.187,.918,.23,.118,charcoal,.04,0,.03)
    for(const k of [-1,1]){
      end('bar',k*.647,.684,s*2.151,.402,.19,.207,ash,.21*k)
      end('plate',k*.66,.692,s*2.262,.299,.135,.036,s===1?0x98a0a9:0x762023,-.053,0,.082*k)
    }
  }
  const roof=section('roof',0,1.22,-.308,1.64,.62,2.655)
  const top=wagon?1.588:sport?1.283:1.415
  const mid=wagon?-.643:-.321,depth=wagon?2.45:sport?1.122:1.48
  roof('plate',0,top,mid,1.55,.083,depth,scorched,.023,.04,.055)
  for(const s of [-1,1]){
    roof('bar',.79*s,(top+.945)*.5,.843,.07,.87,.084,blackened,wagon?-.82:-1.018,0,.213*s)
    roof('bar',.818*s,(top+.899)*.5,wagon?-1.944:-1.33,.092,wagon?.701:sport?1.095:.818,.135,scorched,wagon?.292:sport?1.18:.957,0,.26*s)
    roof('bar',.778*s,top-.034,mid,.065,.093,depth+.086,ash,.002,0,.021)
    if(wagon){
      roof('bar',.645*s,1.692,-.546,.072,.062,2.183,steel,.033*s)
      for(const z of [-1.52,-.72,.38])roof('bar',.645*s,1.647,z,.081,.121,.133,ash)
      roof('bar',s*.831,1.264,-1.049,.093,.611,.084,blackened,0,0,s*.199)
    }
  }
  if(car.taxi){
    const sign=section('sign',0,1.564,-.282,.804,.233,.357)
    sign('bar',0,1.564,-.282,.8,.219,.352,charcoal)
    for(const s of [-1,1])sign('label',0,1.564,-.282+s*.18,.798,.21,1,0xb7af9a,0,s<0?PI:0)
  }
  return sections
}

// Bake a local pressure field into existing instance transforms once per
// impact. The hit and its impulse are in the car frame, including rollovers.
// A separated panel takes the same permanent crease into its free flight.
function crumple(w,hit,dir,power){
  const impact=hit.clone().clamp(new V(-.98,.2,-2.27),new V(.98,1.46,2.27))
  const inward=new V(-impact.x,-(impact.y-.78)*2.1,-impact.z*.415)
  if(dir?.lengthSq()){
    const impulse=dir.clone().applyQuaternion(w.orientation.clone().invert()).normalize()
    // At a glancing strike the sheet still buckles toward the interior.
    if(inward.dot(impulse)>0||inward.lengthSq()<.025)inward.normalize().addScaledVector(impulse,.84)
  }
  if(inward.lengthSq()<.001)inward.set(0,-1,0)
  inward.normalize()
  const reach=1.42+.2*power,depth=Math.min(.59,.39*power)
  const delta=new V(),offset=new V(),center=new V(),a=new V(),b=new V(),origin=new V()
  function deform(pt){
    delta.subVectors(pt,impact)
    const r=delta.length()/reach
    if(r>=1)return 0
    const weight=(1-r*r)**2
    // A transverse ridge at the pressure boundary lifts the hood and
    // ripples the fenders. The shape persists across repeated impacts.
    const ridge=Math.sin(r*9.4)*weight*depth*.25
    pt.addScaledVector(inward,depth*weight)
    pt.y+=ridge*(1-Math.abs(inward.y))
    pt.x+=ridge*.45*inward.y
    return weight
  }
  deform(w.anchor)
  const min=new V(),max=new V(),half=new V()
  for(const panel of w.sections){
    if(panel.kind==='wheel'||panel.kind==='sign'){
      deform(panel.center)
      continue
    }
    min.setScalar(Infinity);max.setScalar(-Infinity)
    for(const piece of panel.parts){
      const m=piece.local,e=m.elements
      origin.setFromMatrixPosition(m).add(panel.center)
      center.copy(origin)
      const strength=deform(center)
      if(strength)piece.color.lerp(burnColor,.84*strength)
      for(let j=0;j<3;j++){
        // Stretch the two ends of each axis independently, preserving the
        // shared instanced mesh and the orientation of the fold.
        const k=4*j
        offset.set(e[k],e[k+1],e[k+2]).multiplyScalar(.5)
        a.copy(origin).sub(offset);b.copy(origin).add(offset)
        if(deform(a)+deform(b)>0){
          b.sub(a)
          e[k]=b.x;e[k+1]=b.y;e[k+2]=b.z
        }
      }
      m.setPosition(offset.copy(center).sub(panel.center))
      if(piece.type==='taxi')continue // Flat decal, no collision volume.
      half.set(
        Math.abs(e[0])+Math.abs(e[4])+Math.abs(e[8]),
        Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]),
        Math.abs(e[2])+Math.abs(e[6])+Math.abs(e[10])
      ).multiplyScalar(.5)
      min.min(a.copy(center).sub(half))
      max.max(b.copy(center).add(half))
      if(panel.kind==='chassis'){
        // A crumpled corner is no longer solid all the way to the old
        // bumper line. Keep the smaller bounds in body coordinates.
        piece.bounds??=new T.Box3()
        piece.bounds.min.copy(a);piece.bounds.max.copy(b)
      }
    }
    // Re-centre each bent assembly without moving its vertices, so its
    // collision envelope and detached pivot match the damaged silhouette.
    center.addVectors(min,max).multiplyScalar(.5)
    offset.subVectors(panel.center,center)
    for(const piece of panel.parts){
      piece.local.setPosition(a.setFromMatrixPosition(piece.local).add(offset))
    }
    panel.center.copy(center)
    panel.half.subVectors(max,min).multiplyScalar(.5)
  }
}

// A single instanced draw per material, including the detached assemblies.
// Prime the three unique program variants while the pilot is in the menu.
// The remaining meshes reuse city materials and grow only after damage.
function debrisBatches(parent,assets){
  const batches=new Map(),tmp=new M(),color=new T.Color()
  const steelMat=new T.MeshStandardMaterial({roughness:.71,metalness:.28})
  // Baked soot, fine scratches and heat staining. The painted dents use a
  // separate surface from the steel rails, so exposed edges remain readable.
  const n=128,stain=new Uint8Array(n*n*4)
  let seed=9421
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=4*(y*n+x),f=Math.sin(.14*x+.83*Math.sin(.31*y))*.16+Math.cos(.093*y-.8*Math.sin(.27*x))*.18
    const burnt=clamp(.24+f+.096*Math.sin(1.63*x+.57*y)+noise()*.31,0,1)
    const scratch=Math.min(x,y,n-x-1,n-y-1)<2&&noise()>.3
    stain[k]=scratch?252:236-burnt*145
    stain[k+1]=scratch?236:231-burnt*166
    stain[k+2]=scratch?213:228-burnt*176
    stain[k+3]=255
  }
  const map=new T.DataTexture(stain,n,n)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true
  map.needsUpdate=true
  const enamel=new T.MeshStandardMaterial({roughness:.68,metalness:.26,map})
  const plate=new T.BoxGeometry(1,1,1,4,3,4)
  const pos=plate.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const ding=.064*Math.sin(z*12+x*9)*Math.cos(5*y)
    pos.setXYZ(i,x+ding,y+ding*.69+.079*Math.cos(x*7),z+ding*.57)
  }
  plate.computeVertexNormals()
  const box=new T.BoxGeometry(1,1,1)
  const sources={
    plate:[plate,enamel],bar:[box,steelMat],
    tire:[assets.wheel.geo,assets.wheel.mat],rim:[assets.rim.geo,assets.rim.mat],
    taxi:[assets.livery.geo,assets.livery.mat],label:[assets.cabRoof.geo,assets.cabRoof.mat],
    glass:[new T.TetrahedronGeometry(.72),new T.MeshStandardMaterial({roughness:.1,metalness:.71})],
    spark:[box,new T.MeshBasicMaterial({toneMapped:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false})],
    shadow:[assets.shade.geo,assets.shade.mat]
  }
  function create(key,previous){
    const [geometry,material]=sources[key]
    const mesh=new T.InstancedMesh(geometry,material,previous?previous.count*2:64)
    mesh.name='Auto · '+key
    mesh.castShadow=false;mesh.receiveShadow=material.isMeshStandardMaterial
    mesh.frustumCulled=false;mesh.count=0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0,color)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    if(previous){
      mesh.instanceMatrix.array.set(previous.instanceMatrix.array)
      mesh.instanceColor.array.set(previous.instanceColor.array)
      mesh.count=previous.count
      parent.remove(previous)
      previous.dispose()
    }
    parent.add(mesh)
    batches.set(key,mesh)
    return mesh
  }
  function put(key,m,c,brightness=1){
    let b=batches.get(key)||create(key)
    if(b.count===b.instanceMatrix.count)b=create(key,b)
    instance(b,b.count,m)
    tint(b,b.count++,c,brightness)
  }
  function draw(part,pose,brightness){
    for(const piece of part.parts)put(piece.type,tmp.multiplyMatrices(pose,piece.local),piece.color,brightness)
  }
  function clear(){for(const b of batches.values()){b.count=0;b.visible=false}}
  function flush(){
    for(const b of batches.values()){
      b.visible=b.count>0
      b.instanceMatrix.needsUpdate=b.instanceColor.needsUpdate=true
    }
  }
  for(const key of ['plate','bar','spark'])create(key)
  return {draw,put,clear,flush}
}

export function createWrecks(scene,group,assets){
  const wrecks=new Set(),loose=[],particles=[],batches=debrisBatches(group,assets)
  const pose=new M(),world=new M(),move=new M(),unit=new Q(),euler=new T.Euler()
  const vec=new V(),extent=new V(),q=new Q(),axis=new V(),scale=new V()
  const white=new T.Color(0xffffff),orange=new T.Color(0xff7621)
  const chipColors=[0xc9f9ff,0x598093,0x99ccd7,0x767474,0x40393a].map(c=>new T.Color(c))
  const spin=()=>Math.random()*2-1
  let dirty=false
  const pitchAxis=new V(1,0,0)
  function bodyPose(w) {
    const c=w.car,a=c.toss,alongX=c.w>c.d
    // Match the intact car's world-space roll and any rotation from a gust.
    w.orientation.setFromEuler(euler.set(alongX&&a?a.tilt:0,a?.yaw||0,!alongX&&a?a.tilt:0,'YXZ'))
    w.orientation.multiply(q.setFromAxisAngle(up,c.heading))
    if(c.pitch)w.orientation.premultiply(q.setFromAxisAngle(pitchAxis,c.pitch))
    w.orientation.multiply(q.setFromEuler(euler.set(w.rock*.43,0,w.rock+w.lean)))
    w.pose.makeRotationFromQuaternion(w.orientation).setPosition(c.x,c.y,c.z)
      .multiply(move.makeTranslation(0,-w.pivot,0))
    w.fire.copy(w.anchor).applyMatrix4(w.pose)
  }
  function eject(w,p,hit,dir,power){
    p.detached=true
    p.pos=p.center.clone().applyMatrix4(w.pose)
    p.rot=w.orientation.clone()
    const c=w.car,a=c.toss
    const offset=new V(c.x,c.y,c.z)
    // Centre of pressure offsets give an oblique impact its tangential spin.
    const radial=p.pos.clone().sub(offset)
    const out=radial.clone().normalize().multiplyScalar(1.05)
      .addScaledVector(p.pos.clone().sub(hit).normalize(),.54)
    out.y=.45+Math.random()*.61
    const wheel=p.kind==='wheel'
    p.vel=out.multiplyScalar((wheel?5.8:4.75)*power)
    if(dir)p.vel.addScaledVector(dir,2.1*power)
    p.vel.add(vec.set(a?.vx??w.vx,a?.vy??0,a?.vz??w.vz))
    p.spin=radial.cross(p.vel).multiplyScalar(.36)
    p.spin.add(vec.set(spin(),spin(),spin()).multiplyScalar(4.5))
    if(wheel){
      p.spin.set(1,0,0).applyQuaternion(p.rot)
      p.spin.multiplyScalar((p.vel.z>=0?1:-1)*Math.min(26,p.vel.length()*2.2))
      p.spin.z+=.51
    }
    p.age=0;p.rest=false;p.bounces=0
    const {x,y,z}=p.half
    p.normal=x<y&&x<z?new V(1,0,0):y<z?new V(0,1,0):new V(0,0,1)
    p.radius=wheel?.346:Math.max(x,y,z)
    loose.push(p)
    if(loose.length>240)loose.shift()
  }
  function spray(point,intensity) {
    // Hot streaks cool quickly. Glass fragments have longer, lower arcs.
    for(let i=0;i<42;i++){
      const spark=i<25
      particles.push({
        pos:point.clone().add(new V(spin()*.48,Math.random()*.39,spin()*.49)),
        vel:new V(spin(),Math.random()*.94+.15,spin()).multiplyScalar((spark?12:6.2)*intensity),
        tint:chipColors[i%chipColors.length],spark,age:0,
        lifetime:spark?.16+Math.random()*.39:.61+Math.random()*.69,
        width:spark?.021+Math.random()*.023:.035+Math.random()*.062
      })
    }
    if(particles.length>460)particles.splice(0,particles.length-460)
  }
  function hit(c,point,radius,dir) {
    if(c.wreck?.stage===3)return false
    if(!c.wreck){
      c.wreck={car:c,sections:damagedCar(c),stage:0,pose:new M(),orientation:new Q(),
        fire:new V(),anchor:new V(.14,.684,1.54),end:1,pivot:c.h*.5,rock:0,lean:0,vy:0,vx:c.moving&&!c.toss?c.speed*.81:0,vz:0}
      wrecks.add(c.wreck)
      for (const {type,i} of c.parts) {
        const attr=type.mesh.instanceMatrix
        attr.array.fill(0,16*i,16*i+15)
        attr.needsUpdate=true
      }
    }
    const w=c.wreck
    bodyPose(w)
    const local=point.clone().applyMatrix4(world.copy(w.pose).invert())
    const stage=++w.stage,power=clamp(.65+radius*.075,.76,1.58)
    const side=local.x<0?-1:1
    if(stage===1){w.end=local.z<0?-1:1;w.anchor.z=w.end*1.54}
    const byDistance=(a,b)=>a.center.distanceToSquared(local)-b.center.distanceToSquared(local)
    const mounted=w.sections.filter(p=>!p.detached&&p.kind!=='chassis').sort(byDistance)
    const detach=new Set()
    function choose(kind,count){
      for(const p of mounted)if(p.kind===kind&&count>0){detach.add(p);count--}
    }
    if(stage===1){
      choose('wheel',1);choose('door',1);choose('bumper',1);choose('sign',1)
      choose(w.end===1?'hood':'trunk',1)
    }else if(stage===2){
      choose('wheel',2);choose('door',2);choose('bumper',1)
      choose('hood',1);choose('trunk',1);choose('roof',1)
    }else{
      for(const p of mounted)detach.add(p)
    }
    crumple(w,local,dir,power)
    for(const p of detach)eject(w,p,point,dir,power)
    w.sections=w.sections.filter(p=>!p.detached)
    const source=local.clamp(vec.set(-.94,.34,-2.16),extent.set(.94,1.28,2.16)).applyMatrix4(w.pose)
    spray(source,power)
    // Loss of wheels drops the chassis. The remaining roof and then the
    // seat backs define the new collision height, leaving clearance above.
    const floor=c.y-c.h*.5
    c.h=stage===1?(c.height??1.6)-.1:stage===2?1.02:.83
    w.pivot=stage===1?c.h*.5+.012:stage===2?.562:.597
    if(!c.toss)c.y=floor+c.h*.5
    w.kick=w.rock=side*.073*power
    w.age=0
    w.lean=stage<3?-.054*side:.014*side
    if(dir){w.vx+=dir.x*1.3;w.vz+=dir.z*1.3}
    bodyPose(w)
    if(stage===1)scene.userData.onWreck?.(w.fire.clone(),w.fire)
    dirty=true
    return true
  }
  function stepPart(p,dt,floor) {
    const wheel=p.kind==='wheel'
    p.age+=dt
    const ground=floor(p.pos.x,p.pos.z,p.pos.y)
    if(p.rest&&Math.abs(ground-p.ground)<.03)return
    p.rest=false
    p.vel.y-=18.6*dt
    p.pos.addScaledVector(p.vel,dt)
    const speed=p.spin.length()
    if(speed>.001)p.rot.premultiply(q.setFromAxisAngle(axis.copy(p.spin).normalize(),speed*dt)).normalize()
    // The projected support radius follows the rotating panel. A wheel
    // rolling upright contacts the road on its tread, then falls onto a hub.
    axis.copy(up).applyQuaternion(q.copy(p.rot).invert())
    const e=p.half
    const support=wheel?Math.abs(axis.x)*e.x+Math.hypot(axis.y,axis.z)*e.y:
      Math.abs(axis.x)*e.x+Math.abs(axis.y)*e.y+Math.abs(axis.z)*e.z
    if(p.pos.y>ground+support)return
    if(ground<=-4.9&&offshore(p.pos.x,p.pos.z)){p.submerged=true;scene.userData.onChipSplash?.(p.pos,.45);return}
    p.pos.y=ground+support
    if(p.vel.y< -1.6){
      p.vel.y*=wheel?-.49:-.27
      p.bounces++
      p.vel.x*=wheel?.84:.68;p.vel.z*=wheel?.84:.68
      p.spin.multiplyScalar(wheel?.81:.59)
    }else{
      p.vel.y=0
      const drag=Math.exp(-dt*(wheel&&p.age<2.8?1.55:5.7))
      p.vel.x*=drag;p.vel.z*=drag;p.spin.multiplyScalar(drag)
      if(!wheel||p.age>2.12){
        axis.copy(p.normal).applyQuaternion(p.rot)
        if(axis.y<0)axis.negate()
        q.setFromUnitVectors(axis,up).multiply(p.rot)
        p.rot.slerp(q,1-Math.exp(-dt*12))
      }
      if(p.age>1.8&&p.vel.lengthSq()<.0025&&p.spin.lengthSq()<.025&&Math.abs(p.normal.dot(vec.copy(up).applyQuaternion(q.copy(p.rot).invert())))>.997){
        p.rest=true;p.ground=ground
      }
    }
  }
  function shadow(x,y,z,w,d) {
    pose.makeScale(w,1,d).setPosition(x,y+.033,z)
    batches.put('shadow',pose,white)
  }
  function update(dt,floor,tossed,splash){
    if(!wrecks.size)return
    let active=dirty||particles.length>0
    for(const w of wrecks) {
      const c=w.car
      if(c.dead){if(w.wasFlying){active=true;w.wasFlying=false}continue}
      if(tossed.has(c))active=true
      else{
        const bottom=c.y-c.h*.5
        let height=floor(c.x,c.z,bottom)+c.h*.5
        if(c.wet||Math.abs(height-c.y)>.002||Math.abs(w.vy)>.006||Math.abs(w.rock)>.0005||Math.abs(w.vx)+Math.abs(w.vz)>.005){
          const drag=Math.exp(-dt*3.1)
          c.x+=dt*w.vx;c.z+=dt*w.vz
          height=floor(c.x,c.z,bottom)+c.h*.5
          w.vx*=drag;w.vz*=drag
          w.age+=dt
          w.rock=w.kick*Math.exp(-w.age*7)*Math.cos(19*w.age)
          w.vy-=22*dt
          c.y+=dt*w.vy
          if(c.wet||height-c.h*.5<=-4.9&&offshore(c.x,c.z)&&c.y<=height){
            if(!c.wet)splash?.(c)
            w.vy=-2.9
            if(c.y<=-8.3)c.dead=true
          }else if(c.y<=height){c.y=height;w.vy=0}
          active=true
        }
      }
      // Re-render the last settling frame, including an overturned car.
      if(c.toss&&w.wasFlying)active=true
      w.wasFlying=tossed.has(c)
    }
    for(const part of loose){
      if(!part.rest||Math.abs(floor(part.pos.x,part.pos.z,part.pos.y)-part.ground)>.03){active=true;break}
    }
    if(!active)return
    dirty=false
    batches.clear()
    for(const w of wrecks){
      const c=w.car
      if(c.dead)continue
      bodyPose(w)
      const base=floor(c.x,c.z,c.y-c.h*.5)
      if(!offshore(c.x,c.z)||base>-4.9)shadow(c.x,base,c.z,c.w*1.92,c.d*1.62)
      for(const piece of w.sections){
        world.copy(w.pose).multiply(move.makeTranslation(piece.center.x,piece.center.y,piece.center.z))
        batches.draw(piece,world,w.stage===1?.94:w.stage===2?.68:.47)
      }
    }
    const steps=Math.max(1,Math.ceil(dt*100))
    for(let i=loose.length-1;i>=0;i--){
      const part=loose[i]
      for(let j=0;j<steps&&!part.submerged;j++)stepPart(part,dt/steps,floor)
      if(part.submerged){loose.splice(i,1);continue}
      world.compose(part.pos,part.rot,one)
      batches.draw(part,world,.9)
      const p=part.pos,base=floor(p.x,p.z,p.y)
      if(p.y-base<1.6&&(!offshore(p.x,p.z)||base>-4.9))shadow(p.x,base,p.z,part.radius*3.4,part.radius*2.9)
    }
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i],pos=p.pos
      p.age+=dt
      if(p.age>=p.lifetime){particles.splice(i,1);continue}
      p.vel.y-=19*dt;pos.addScaledVector(p.vel,dt)
      const base=floor(pos.x,pos.z,pos.y)
      if(base<=-4.9&&offshore(pos.x,pos.z)&&pos.y<=base){particles.splice(i,1);continue}
      if(pos.y<base){pos.y=base+.016;p.vel.y*=-.39;p.vel.multiplyScalar(.77)}
      const fade=1-p.age/p.lifetime
      const r=p.width*Math.sqrt(fade)
      if(p.spark){
        q.setFromUnitVectors(up,axis.copy(p.vel).normalize())
        scale.set(r,.021*p.vel.length()*fade,r)
      }else{
        q.setFromEuler(euler.set(p.age*16,i+p.age*8,p.age*12))
        scale.set(r*1.7,r*2,r*.33)
      }
      batches.put(p.spark?'spark':'glass',pose.compose(pos,q,scale),p.spark?orange:p.tint,p.spark?fade*6.2:1.04)
    }
    batches.flush()
  }
  const ray=new T.Ray(),bounds=new T.Box3(),contact=new V()
  function trace(w,origin,dir,maxDist,radius) {
    // Test in the current body frame. After a rollover or roof detachment
    // the original axis-aligned box would block shots through empty space.
    ray.set(origin,dir).applyMatrix4(world.copy(w.pose).invert())
    let result=null
    function testBox(){
      if(!ray.intersectBox(bounds,contact))return
      const distance=contact.distanceTo(ray.origin)
      if(distance>maxDist)return
      const normal=new V()
      for(const key of ['y','x','z']){
        if(Math.abs(contact[key]-bounds.min[key])<1e-5){normal[key]=-1;break}
        if(Math.abs(contact[key]-bounds.max[key])<1e-5){normal[key]=1;break}
      }
      if(normal.dot(ray.direction)>0)return
      maxDist=distance
      result={distance,normal:normal.applyQuaternion(w.orientation),point:contact.clone().applyMatrix4(w.pose),id:w.car.id}
    }
    for (const piece of w.sections) {
      bounds.min.copy(piece.center).sub(piece.half).addScalar(-radius)
      bounds.max.copy(piece.center).add(piece.half).addScalar(radius)
      if(piece.kind!=='chassis'){testBox();continue}
      if(!ray.intersectsBox(bounds))continue
      for(const part of piece.parts){
        bounds.copy(part.bounds).expandByScalar(radius)
        testBox()
      }
    }
    return result
  }
  function reset(){
    for(const {car} of wrecks){car.wreck=null;car.h=car.height??1.6}
    wrecks.clear();loose.length=0;particles.length=0
    dirty=false;batches.clear()
  }
  function stats(){
    const result={total:wrecks.size,stages:[0,0,0],parts:loose.length,rolling:0,wheels:0,doors:0,hoods:0,particles:particles.length}
    for(const w of wrecks)result.stages[w.stage-1]++
    for(const p of loose){
      if(p.kind==='wheel'){result.wheels++;if(!p.rest)result.rolling++}
      if(p.kind==='door')result.doors++
      if(p.kind==='hood')result.hoods++
    }
    return result
  }
  return {hit,update,reset,stats,trace}
}
