import * as T from 'three'

const V=T.Vector3,M=T.Matrix4,Q=T.Quaternion,tau=2*Math.PI
const {sin,cos,atan2}=Math
const teal=0x13878a,aqua=0x55ded0,navy=0x15344a,ink=0x102034,red=0xe83e32,
  wine=0x901c33,pearl=0xffefcb,gold=0xffaf3f,ice=0xd6f8ff,sky=0x3c74b0,
  light=0xffdb82,metal=0xaac6d5,gem=0x6adfd7
const colours=[red,teal,sky,0xf3922e,0x126e98,0xcf2856]
const xAxis=new V(1,0,0)
const clamp=x=>Math.max(0,Math.min(x,1))
const smooth=x=>x*x*x*(10+x*(6*x-15))
const area=x=>x*x*x*x*(2.5+x*(x-3))

// Integrate a quintic acceleration ramp analytically. Each drive completes
// exactly two turns, including a full stationary changeover between cycles.
// The same matrices feed passengers, first-person eyes and ride hardware.
function drive(origin,count,period,phase,ramp,delay,run){
  const loadTime=8,span=period-loadTime-2*delay,rate=2*tau/(span-ramp)
  const seats=Array.from({length:count},()=>new M())
  let time=phase,previousNear,lag=0
  function update(dt,near=true){
    time=(time+dt)%period
    lag+=dt
    if(!near&&!previousNear&&lag<1/15&&dt>0)return
    lag=0;previousNear=near
    const age=time-loadTime
    const t=Math.max(0,Math.min(age-delay,span)),reverse=t>span*.5
    const s=reverse?span-t:t,u=clamp(s/ramp)
    const omega=rate*smooth(u)
    const alpha=(reverse?-1:1)*rate*30*u*u*(1-u)*(1-u)/ramp
    const angle=(reverse?-1:1)*rate*(s<=ramp?ramp*area(u):s-ramp*.5)
    run(seats,angle,omega,alpha,age,near)
  }
  function seat(index,out){
    const pose=seats[index]
    out.position.setFromMatrixPosition(pose).add(origin.position)
    out.forward.setFromMatrixColumn(pose,2).negate()
    out.up.setFromMatrixColumn(pose,1)
    out.right.setFromMatrixColumn(pose,0)
    return out
  }
  update(0)
  return {count,loadTime,period,seat,update,
    get loading(){return time<loadTime},
    get phaseTime(){return time},
    reset(){time=phase;update(0)}}
}

function cluster(assembly,count,y,r,name){
  const [mesh]=assembly.finish(count)
  mesh.name=name
  mesh.boundingSphere=new T.Sphere(new V(0,y,0),r)
  mesh.castShadow=false
  return mesh
}
// Different paint batches share one dynamic instance stream. The distant
// proxies also follow the real drive, but skip tiny trim and shadow draws.
function proxy(parent,kit,bindings,assemble){
  const distant=kit.group(parent)
  const {painted,detail,lights}=bindings
  detail.instanceMatrix=lights.instanceMatrix=painted.instanceMatrix
  const body=assemble(distant)
  body.instanceMatrix=painted.instanceMatrix;body.instanceColor=painted.instanceColor
  distant.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=false})
  return near=>{
    if(distant.visible===!near)return
    for(const child of parent.children)child.visible=child===distant?!near:near
  }
}
function repaint(mesh){
  const c=new T.Color()
  for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,c.set(colours[(i+Math.floor(i/6))%colours.length]))
}

// The two access lanes face the promenade. Both are flush at street level
// so a visitor can walk from a queue onto the turntable in a single motion.
function platform(ride,key,kit,r,start,end,title,col){
  const {batch,hitbox,box,sign}=kit
  const mesh=batch(ride),{cyl,b,beam,part,orb}=mesh
  const {x,z}=ride.position
  const steps=6
  for(let i=0;i<steps;i++){
    const t=(2*i+1)/steps-1
    hitbox(x,.21,z+r*t,2*r*Math.sqrt(1-t*t),.42,2*r/steps,key)
  }
  cyl(0,.15,0,r,.30,navy)
  cyl(0,.32,0,r+.01,.095,gold)
  cyl(0,.396,0,r-.09,.048,0xcac1b2)
  const lengths=end-start,rise=.42
  const slope=new Q().setFromAxisAngle(xAxis,Math.atan(rise/lengths))
  const z0=(start+end)*.5
  for(const s of [-1,1]){
    part(box,2.25*s,.143,z0,3.83,.147,Math.hypot(lengths,rise),0xb9c4c6,slope)
    for(let i=1;i<=5;i++){
      const u=i/6
      part(box,2.25*s,.22+rise*(.5-u),start+u*lengths,3.54,.02,.08,pearl,slope)
    }
  }
  for(const p of [-4.3,0,4.3]){
    for(const h of [.46,.91])beam(p,h,start,p,h-rise,end,.042,gold)
    for(const q of [start,end-.1])cyl(p,q===start?.67:.47,q,.072,q===start?1.34:.94,navy)
  }
  const front=start+.62
  for(const s of [-1,1]){
    const p=s*4.34
    cyl(p,1.93,front,.16,3.86,col);cyl(p,.64,front,.29,.8,navy)
    cyl(p,3.13,front,.22,.52,gold)
    orb(p,4.12,front,.31,light,true)
    hitbox(x+p,2,z+front,.46,4,.46,key)
  }
  b(0,3.64,front,8.64,1.26,.34,navy)
  for(const h of [3.013,4.267])b(0,h,front,8.83,.084,.44,gold)
  for(let j=0;j<=2;j++)b(0,4.4+.137*j,front,7.15-j*1.72,.14,.33,j%2?gold:col)
  const width=title.length>5?5.68:4.31
  sign(0,3.63,front+.18,width,1.07,title,'#15344a','#fff2c7')
  for(const s of [-1,1])for(let i=0;i<3;i++){
    b((3.41+i*.09)*s,3.36+i*.26,front+.2,.57-i*.14,.12,.064,light,0,true)
  }
  hitbox(x,3.85,z+front,8.6,1.65,.4,key)
  return mesh
}

function carousel(ride,kit){
  const {hitbox,batch,group,ball}=kit
  const {x,z}=ride.position
  const fixed=platform(ride,'orbit',kit,17.92,16.75,19.5,'ORBIT',red)
  const drum=group(ride),frame=batch(drum)
  const fine=frame
  hitbox(x,6,z,5.4,12,5.4,'orbit')
  hitbox(x,12.41,z,28.5,2.2,28.5,'orbit')
  hitbox(x,15.2,z,16.7,3.4,16.7,'orbit')
  // Gilded centre column, shell-lined canopy and edge lighting.
  for(const [h,r,t,c] of [[.45,16.6,.06,wine],[.5,16.12,.06,gold],[.54,16,.035,0xe2bb85],
    [.7,4.52,.46,teal],[.96,4.17,.18,pearl],[1.27,3.7,.53,red],[1.62,3.35,.17,gold],
    [6.9,2.78,10.43,teal],[10.61,3.44,.38,red],[11.3,4.4,.62,gold],[12.33,17.41,1.94,red],
    [11.3,17.56,.36,gold],[13.46,17.72,.35,gold],[17.7,3,1,gold],[19,1.35,2.3,teal]])
    frame.cyl(0,h,0,r,t,c)
  frame.orb(0,20.44,0,1.15,light,true)
  for(let i=0;i<32;i++){
    const a=i*tau/32,s=sin(a),c=cos(a)
    frame.part(new T.CylinderGeometry(.13,1,1,2,1,false,a,tau/32),0,15.46,0,17.52,4,17.52,i%2?pearl:red)
    frame.orb(17.2*s,11.86,17.2*c,.54,light,true)
    frame.b(17.35*s,12.76,17.35*c,2.85,.51,.22,i%2?teal:sky,a)
    frame.cyl(s*2.7,6.58,c*2.7,.18,9.71,gold)
    fine.b(10.73*s,11.062,10.73*c,.16,.28,13.2,pearl,a)
    fine.b(10.73*s,10.91,10.73*c,.055,.05,12.4,light,a,true)
    if(i%2){
      fine.b(2.81*s,6.19,2.81*c,.29,7.94,.075,gem,a,true)
      for(const h of [2.26,9.92])fine.b(2.83*s,h,2.83*c,.78,.28,.14,wine,a)
    }
  }
  // Twin brass guides are behind each capsule. Their booms connect to the
  // tail carriage, leaving its cockpit and the forward view unobstructed.
  for(let i=0;i<24;i++){
    const a=(i%12+(i>=12?.5:0))*tau/12,s=sin(a),c=cos(a)
    const r=i<12?13.95:8.56,x=s*r-c*1.56,z=c*r+s*1.56
    frame.cyl(x,5.82,z,.094,10.48,gold)
    for(const y of [.66,10.76])fine.cyl(x,y,z,.265,.29,teal)
  }
  fixed.finish();frame.finish()
  const shell=batch(ride),trim=batch(ride),extra=batch(ride)
  const white=0xffffff
  // Each capsule faces local -Z; local origin is the top of the cushion.
  shell.part(ball,0,-.485,0,.92,.418,1.95,white)
  for(const s of [-1,1]){
    shell.b(s*.571,-.01,-.063,.284,.661,1.883,white)
    shell.b(s*1.04,-.414,.557,.87,.13,.71,white,-s*.2)
    shell.b(s*1.41,-.24,.818,.075,.39,.45,white)
    trim.b(s*.568,.335,-.066,.315,.085,1.92,pearl)
    trim.b(s*.76,-.193,-.065,.149,.061,1.85,gold)
    extra.b(s*1.4,-.14,.826,.072,.062,.36,ice,0,true)
  }
  shell.part(ball,0,-.166,-1.16,.71,.505,.946,white)
  shell.b(0,.19,.592,1.135,.94,.229,white)
  trim.b(0,-.075,.088,.89,.15,.835,ink)
  trim.b(0,.331,.422,.833,.796,.186,navy)
  trim.part(ball,0,.668,.44,.441,.288,.131,ink)
  trim.part(ball,0,-.153,-.89,.61,.486,.361,navy)
  trim.b(0,.261,-.89,.91,.088,.228,ink)
  trim.b(0,.16,-.565,.845,.055,.087,metal)
  for(const s of [-1,1]){
    trim.b(.393*s,.068,-.565,.055,.247,.09,metal)
    extra.b(s*.236,.315,-.888,.25,.015,.081,s>0?light:gem,0,true)
    extra.b(s*.64,.112,-.829,.19,.15,.107,light,0,true)
  }
  trim.beam(0,-.335,1.156,0,-.335,2.058,.351,navy)
  trim.beam(0,-.335,1.92,0,-.335,2.117,.274,gold)
  trim.cyl(0,.156,1.56,.175,1.22,teal)
  extra.beam(0,-.335,2.117,0,-.335,2.165,.222,gem,true)
  const pods=cluster(shell,24,2.8,18,'Orbit • enamel hulls')
  const seats=cluster(trim,24,2.8,18,'Orbit • cockpits')
  const lamps=cluster(extra,24,2.8,18,'Orbit • thrusters')
  repaint(pods)
  let distant
  const level=proxy(ride,kit,{painted:pods,detail:seats,lights:lamps},far=>{
    distant=group(far)
    const cap=batch(distant),shell=batch(far)
    cap.cyl(0,.27,0,17.92,.54,pearl);cap.cyl(0,6,0,2.77,12,teal)
    cap.cyl(0,12.41,0,17.48,2.24,red)
    cap.cyl(0,18,0,2.34,2.42,gold)
    cap.orb(0,20.44,0,1.15,light,true)
    for(let i=0;i<32;i++){
      const a=i*tau/32
      cap.part(new T.CylinderGeometry(.13,1,1,2,1,true,a,tau/32),0,15.46,0,17.52,4,17.52,i%2?pearl:red)
      cap.b(17.33*sin(a),11.86,17.33*cos(a),1.01,1.01,1,light,a,true)
    }
    for(let i=0;i<12;i++){
      const a=i*tau/12
      cap.b(13.95*sin(a)-1.56*cos(a),5.87,13.95*cos(a)+1.56*sin(a),.18,10.48,.18,gold)
    }
    cap.finish()
    shell.part(new T.SphereGeometry(1,6,4),0,-.196,0,.92,.62,2.03,white)
    shell.b(0,-.33,0,2.76,.14,.67,white)
    return cluster(shell,24,2.8,18,'Orbit • skyline')
  })
  return drive(ride,24,40,10,4.95,0,(poses,theta,speed,acc,age,near)=>{
    level(near)
    drum.rotation.y=distant.rotation.y=theta
    const climb=smooth(clamp(Math.min(age,32-age)/4.3))
    for(let i=0;i<24;i++){
      const a=(i%12+(i>=12?.5:0))*tau/12+theta
      const r=i<12?13.95:8.56
      const h=1.493+climb*(2.291+1.236*sin(theta*4+i*tau/6+(i>=12?Math.PI:0)))
      const pose=poses[i].makeRotationY(a-Math.PI/2).setPosition(r*sin(a),h,r*cos(a))
      pods.setMatrixAt(i,pose)
    }
    pods.instanceMatrix.needsUpdate=true
  })
}

function skyspin(ride,kit){
  const {hitbox,batch,group}=kit
  const {x,z}=ride.position
  const base=platform(ride,'swings',kit,13.43,12.3,15.5,'SKYSPIN',teal)
  const spinner=group(ride),cap=batch(spinner),fins=cap
  hitbox(x,19,z,4.5,38,4.5,'swings')
  const cover=hitbox(x,33,z,20.54,4.75,20.54,'swings')?.box
  for(const [h,r,t,c] of [[.51,7.63,.19,navy],[.65,7.51,.12,gold],[.93,6.12,.51,teal],
    [1.32,5.1,.32,red],[1.55,3.8,.29,pearl],[37.32,2.1,1.38,teal],[38.1,1.65,.34,gold]])
    base.cyl(0,h,0,r,t,c)
  for(let i=0;i<14;i++)base.cyl(0,1.42+i*2.7,0,2.38-i*.076,2.7,i%2?pearl:teal)
  for(let i=0;i<16;i++){
    const a=i*tau/16
    base.beam(3.1*sin(a),1.46,3.1*cos(a),1.58*sin(a),36.41,1.58*cos(a),.059,gold)
  }
  base.orb(0,39.12,0,1.83,gold)
  base.cyl(0,41.3,0,.14,2.17,teal);base.orb(0,42.56,0,.43,light,true)
  for(const [h,r,t,c] of [[.14,11.72,.35,navy],[.38,11.85,.19,gold],[1.36,11.9,1.79,teal],
    [2.41,12.08,.32,gold],[4.29,5.77,.68,sky],[4.78,4.14,.42,gold],[5.16,3.46,.44,red]])
    cap.cyl(0,h,0,r,t,c)
  for(let i=0;i<24;i++){
    const a=i*tau/24,s=sin(a),c=cos(a)
    cap.part(new T.CylinderGeometry(.445,1,1,2,1,false,a,tau/24),0,3.245,0,11.92,1.55,11.92,i%2?teal:pearl)
    cap.b(11.89*s,1.348,11.89*c,2.86,1.39,.18,i%2?sky:red,a)
    cap.orb(s*12,1.35,c*12,.51,light,true)
    fins.b(7.5*s,-.11,7.5*c,.14,.21,7.59,red,a)
    fins.b(7.5*s,-.217,7.5*c,.067,.053,7.44,light,a,true)
    cap.cyl(10.25*s,-.154,10.25*c,.187,.39,metal)
    for(const k of [-1,1]){
      const u=a+k*.088
      fins.b(12*sin(u),1.35,12*cos(u),.098,1.21,.11,ice,u,true)
    }
  }
  base.finish();cap.finish()

  // Local origin is the top face of the seat pad. The chains and the bench
  // form one rigid hanging frame, with two people abreast facing local -Z.
  const length=17.88
  const chair=batch(ride),cage=batch(ride),trim=batch(ride)
  chair.b(0,-.183,0,2.04,.21,.97,0xffffff)
  chair.b(0,.387,.476,2.03,1.192,.15,0xffffff)
  const white=0xffffff
  for(const k of [-1,1]){
    const p=k*.932
    chair.b(p,.204,0,.155,.48,.89,white)
    cage.b(k*.49,-.04,0,.756,.08,.718,navy)
    cage.b(k*.49,.426,.315,.741,.954,.195,navy)
    cage.b(p,.495,.026,.097,.192,.859,navy)
    cage.beam(p,.43,.017,p,length-.51,0,.042,metal)
    cage.beam(p,.374,.39,p,1.546,0,.038,navy)
    cage.beam(p,.374,-.39,p,1.546,0,.038,navy)
    cage.cyl(p,1.537,0,.062,.197,gold)
    cage.b(p,.256,-.42,.09,.278,.068,metal)
    trim.b(k*.57,-.135,.569,.65,.089,.056,ice,0,true)
  }
  cage.beam(-.983,length-.51,0,.983,length-.51,0,.083,navy)
  cage.cyl(0,length-.268,0,.092,.572,metal)
  cage.b(0,.266,-.432,1.923,.09,.095,gold)
  cage.b(0,.273,-.437,1.51,.105,.094,ink)
  cage.b(0,.096,0,.11,.203,.757,navy)
  cage.b(0,-.327,.44,1.893,.087,.121,ink)
  const enamel=cluster(chair,24,12,30,'Skyspin • twin chairs')
  const structure=cluster(cage,24,13,31,'Skyspin • suspension and restraints')
  const tails=cluster(trim,24,12,30,'Skyspin • seat lights')
  repaint(enamel)
  let crown
  const level=proxy(ride,kit,{painted:enamel,detail:structure,lights:tails},far=>{
    crown=group(far)
    const cap=batch(crown),mast=batch(far),seat=batch(far)
    mast.cyl(0,.21,0,13.43,.42,navy)
    for(let i=0;i<14;i++)mast.cyl(0,1.42+i*2.7,0,2.38-i*.076,2.7,i%2?pearl:teal)
    mast.orb(0,39.12,0,1.83,gold)
    cap.cyl(0,1.24,0,11.91,2.51,teal)
    cap.cyl(0,4.4,0,5.51,1.36,sky)
    for(let i=0;i<24;i++){
      const a=i*tau/24
      cap.part(new T.CylinderGeometry(.445,1,1,2,1,true,a,tau/24),0,3.245,0,11.92,1.55,11.92,i%2?teal:pearl)
      cap.b(sin(a)*12,1.35,cos(a)*12,1.09,.98,.44,light,a,true)
    }
    mast.finish();cap.finish()
    for(const s of [-1,1])seat.b(s*.89,length*.5,0,.102,length,.09,0x959595)
    seat.b(0,.29,0,2.06,1.17,1.04,white)
    return cluster(seat,24,13,31,'Skyspin • skyline')
  })
  // At steady speed tan(theta) = omega² (R + L sin theta) / g.
  // Solve the conical pendulum together with the tangential acceleration
  // during spin-up and braking. Swing height follows the fixed chain length.
  const euler=new T.Euler(0,0,0,'YZX'),matrix=new M(),pivot=new V()
  const seatPosition=new V()
  return drive(ride,48,37,29,7.4,.8,(poses,theta,speed,acc,age,near)=>{
    level(near)
    const lift=smooth(clamp(Math.min(age,29-age)/7.6))
    const y=1+length+11.87*lift
    const radius=10.25,omega2=speed*speed
    let roll=0
    for(let i=0;i<8;i++)roll=atan2(omega2*(radius+length*sin(roll)),9.81)
    const pitch=-atan2(acc*(radius+length*sin(roll))*cos(roll),9.81)
    spinner.position.y=crown.position.y=y;spinner.rotation.y=crown.rotation.y=theta
    if(cover){cover.min.y=y-.12;cover.max.y=y+4.63}
    for(let i=0;i<24;i++){
      const a=i*tau/24+theta
      matrix.makeRotationFromEuler(euler.set(pitch,a-Math.PI/2,roll))
      pivot.set(radius*sin(a),y,radius*cos(a))
      seatPosition.setFromMatrixColumn(matrix,1).multiplyScalar(-length).add(pivot)
      matrix.setPosition(seatPosition)
      enamel.setMatrixAt(i,matrix)
      for(let j=0;j<2;j++){
        const right=seatPosition.setFromMatrixColumn(matrix,0)
        right.multiplyScalar(j?-.49:.49).add(pivot.setFromMatrixPosition(matrix))
        poses[2*i+j].copy(matrix).setPosition(right)
      }
    }
    enamel.instanceMatrix.needsUpdate=true
  })
}

export function roundRides(orbit,swings,kit){
  return {orbit:carousel(orbit,kit),swings:skyspin(swings,kit)}
}
