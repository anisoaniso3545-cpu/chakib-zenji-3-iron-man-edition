import {patrolKit} from './people21.js'
import * as T from 'three'

const V=T.Vector3, UP=new V(0,1,0), DOWN=new V(0,-1,0)
const {PI,sin,cos,max,min,abs,exp}=Math
const clip=(x,l=0,h=1)=>max(l,min(h,x))
const approach=(a,b,n,dt)=>a+(b-a)*(1-exp(-n*dt))
const smooth=t=>{t=clip(t);return t*t*(3-2*t)}
const ahead=a=>new V(sin(a),0,cos(a))
const offset=(p,h)=>p.clone().addScaledVector(UP,h)
const flat=v=>v.clone().setY(0)
const pad=n=>String(n).padStart(2,'0')

// A single rigid-weight skinned draw for each opponent. Primitive profiles
// describe the *rest* pose, in metres relative to the owning joint. All
// opponents face +Z in local space. The visor and palms use HDR vertex colours.
function fighter(role,index){
 const elite=role!=='raider', jet=role==='wing', leader=role==='warden'
 const scale=leader?1.27:elite?1.14:.975+.025*(index%3)
 const jacket=elite?(jet?0x355170:0x302d37):[0xc22a19,0xc16414,0x522179,0x942840][index%4]
 const trim=elite?(jet?0xcbd6dc:0xf05728):0xefe4ca
 const hood=elite?0x252b37:0x252431, charcoal=0x1b1b25, black=0x0b0b11, steel=0x737882
 const lamps=jet?0x81dffa:0xff4122
 const bones=[],pos=[],normals=[],tints=[],ids=[],weights=[],indices=[]
 function joint(parent,x,y,z){
  const b=new T.Bone()
  b.position.set(x,y,z);parent?.add(b)
  b.offset=b.position.clone().add(parent?.offset||new V())
  b.slot=bones.length;bones.push(b);return b
 }
 function shape(b,g,c,x,y,z,rx=0,ry=0,rz=0,power=1){
  g.rotateX(rx).rotateY(ry).rotateZ(rz)
  g.translate(x+b.offset.x,y+b.offset.y,z+b.offset.z)
  const start=pos.length/3, color=new T.Color(c).multiplyScalar(power)
  const a=g.attributes
  pos.push(...a.position.array);normals.push(...a.normal.array)
  for(let i=0;i<a.position.count;i++){
   tints.push(color.r,color.g,color.b);ids.push(b.slot,0,0,0);weights.push(1,0,0,0)
  }
  if(g.index){for(let i of g.index.array)indices.push(i+start)}
  else for(let i=0;i<a.position.count;i++)indices.push(i+start)
  g.dispose()
 }
 function oval(b,c,x,y,z,w,h,d,...rot){
  shape(b,new T.SphereGeometry(1,12,9).scale(w,h,d),c,x,y,z,...rot)
 }
 function slab(b,c,x,y,z,w,h,d,...rot){
  shape(b,new T.BoxGeometry(w,h,d),c,x,y,z,...rot)
 }
 function shell(b,c,x,y,z,wTop,wBase,h,d,...rot){
  shape(b,new T.CylinderGeometry(wTop,wBase,h,12).scale(1,1,d),c,x,y,z,...rot)
 }
 const hips=joint(null,0,.93,0),chest=joint(hips,0,.115,0),head=joint(chest,0,.51,0)
 const legs=[],arms=[]
 for(const s of [-1,1]){
  const thigh=joint(hips,s*.103,0,0),calf=joint(thigh,0,-.407,0),foot=joint(calf,0,-.419,0)
  legs.push({s,thigh,calf,foot})
  const arm=joint(chest,s*(elite?.27:.235),.357,0),elbow=joint(arm,0,-.31,0),fist=joint(elbow,0,-.291,0)
  arms.push({s,arm,elbow,fist})
 }
 let geo=patrolKit(role,index,hips,chest,head,legs,arms)
 const fitted=!!geo
 if(!fitted){
  // Keep the 0.20 fallback available for offline builds without the pack.
  oval(hips,hood,0,.015,0,.184,.135,.137)
  shell(hips,black,0,.107,0,.191,.187,.076,.78)
  slab(hips,steel,0,.105,.148,.072,.054,.018)
  shell(chest,jacket,0,.204,0,.239,.181,.41,.69)
  oval(chest,jacket,0,.35,0,.235,.133,.16)
  shell(chest,hood,0,.425,0,.127,.195,.093,.88)
  shell(chest,black,0,.475,0,.086,.102,.136,.91)
  if(elite){
   shell(chest,hood,0,.286,0,.278,.219,.209,.68)
   for(let k=0;k<3;k++)shell(chest,0x424454,0,.049+k*.059,.028,.194+k*.012,.187+k*.011,.057,.69)
   slab(chest,trim,0,.309,.193,.085,.085,.032,.04,0,PI/4)
   slab(chest,lamps,0,.309,.215,.058,.058,.01,.04,0,PI/4,4)
   oval(head,hood,0,.1,0,.145,.164,.155)
   slab(head,black,0,.123,.119,.23,.086,.072,-.075)
   slab(head,lamps,0,.132,.157,.21,.023,.009,0,0,0,5)
   shell(head,0x52535b,0,.035,.075,.106,.074,.101,.94,-.18)
   for(let i=-1;i<=1;i++)slab(head,black,.026*i,.038,.165,.009,.05,.009,.15)
   slab(chest,charcoal,0,.246,-.194,.266,.365,.155)
   if(leader){
    shell(chest,trim,0,.473,-.04,.221,.24,.084,.81,-.32)
    shell(chest,charcoal,0,.488,-.048,.218,.221,.087,.8,-.32)
   }
  }else{
   slab(chest,black,0,.225,.151,.02,.37,.017,.089)
   oval(head,hood,0,.087,-.048,.165,.202,.162,-.13)
   oval(head,black,0,.075,.047,.118,.139,.111)
   oval(head,0x8c5344,0,.115,.104,.104,.063,.057)
   oval(head,hood,0,.04,.088,.117,.086,.085)
   for(let k=0;k<3;k++)slab(head,0x676978,0,.029+k*.017,.175,.057,.006,.003)
   shell(head,hood,0,.188,.014,.099,.149,.112,1.11,-.27)
   for(let k=0;k<3;k++)slab(chest,trim,-.103,.341-k*.024,.151,.081,.009,.012,0,-.27,-.13)
   slab(chest,black,.108,.188,.141,.094,.1,.036,0,.21)
  }
  for(const i of [0,1]){
   const {s,thigh,calf,foot}=legs[i]
   const {arm,elbow,fist}=arms[i]
   slab(hips,charcoal,s*.165,.084,.06,.062,.092,.105,0,s*.18)
   shell(thigh,hood,0,-.187,0,.112,.084,.379,1.07)
   oval(thigh,hood,0,-.081,0,.115,.132,.121)
   shell(thigh,black,0,-.214,0,.115,.114,.048,1.05)
   slab(thigh,elite?jacket:charcoal,s*.087,-.226,.008,.075,.16,.154,.03,.03,s*.03)
   shell(calf,hood,0,-.158,-.013,.09,.062,.374,1.25)
   oval(calf,charcoal,0,0,0,.09,.099,.093)
   oval(calf,elite?trim:0x333443,0,-.024,.072,.081,.106,.054,.09)
   shell(calf,black,0,-.343,0,.081,.067,.172,1.13)
   oval(foot,black,0,-.037,.044,.089,.059,.146,-.05)
   slab(foot,0x373542,0,-.085,.054,.172,.037,.27)
   oval(arm,jacket,0,-.024,0,.104,.123,.116)
   shell(arm,jacket,0,-.163,0,.097,.078,.297,1.04)
   shell(arm,trim,0,-.122,0,.101,.098,.039,1.04)
   shell(arm,elite?0x454451:charcoal,0,-.169,0,.096,.092,.026,1.04)
   oval(elbow,hood,0,-.003,0,.073,.086,.075)
   shell(elbow,charcoal,0,-.156,0,.099,.069,.243,1.03)
   shell(elbow,trim,0,-.111,0,.099,.092,.059,1.05)
   shell(elbow,steel,0,-.252,0,.084,.082,.026,1.06)
   oval(fist,hood,0,-.051,0,.077,.082,.079)
   for(let i=0;i<4;i++)oval(fist,black,s*.043,-.063,.028*i-.042,.044,.051,.016)
   slab(fist,lamps,0,-.126,0,.079,.019,.066,0,0,0,4)
   if(elite){
    slab(chest,0x515565,s*.115,.325,.159,.178,.149,.065,-.034,s*.26,s*.14)
    slab(chest,trim,s*.122,.359,.193,.135,.018,.012,0,s*.25,s*.14)
    oval(arm,jacket,s*.025,-.009,0,.147,.137,.166)
    shell(arm,trim,s*.024,-.008,0,.151,.154,.044,1.11,0,0,-s*.2)
    slab(elbow,0x4d4f62,s*.082,-.136,0,.054,.202,.149,.01,0,-s*.12)
    shell(elbow,jacket,0,-.188,0,.111,.077,.137,1.05)
    slab(calf,jacket,0,-.231,.059,.136,.21,.072,-.109)
    slab(head,trim,s*.128,.097,.016,.045,.112,.092,-.175)
    shell(chest,0x474654,s*.145,.29,-.227,.076,.059,.44,1)
    shell(chest,lamps,s*.145,.052,-.227,.046,.048,.045,1,0,0,0,6)
    if(jet)slab(chest,trim,s*.253,.305,-.27,.099,.558,.062,-.35,0,-s*.39)
   }else{
    slab(head,black,s*.051,.118,.151,.109,.041,.018,-.22,.19*s,s*.08)
    slab(head,lamps,s*.05,.118,.164,.079,.013,.01,-.22,.19*s,s*.08,3.8)
    slab(chest,black,s*.152,.33,.109,.042,.257,.056,.16,.48*s,-.22*s)
    oval(chest,jacket,s*.089,.425,-.128,.104,.076,.09)
   }
  }
  geo=new T.BufferGeometry()
  for(const [key,data,size] of [['position',pos,3],['normal',normals,3],['color',tints,3],['skinWeight',weights,4]]){
   geo.setAttribute(key,new T.Float32BufferAttribute(data,size))
  }
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));geo.setIndex(indices)
 }
 const material=new T.MeshStandardMaterial({
  vertexColors:true,
  roughness:fitted?(elite?.435:.73):(elite?.35:.66),
  metalness:fitted?(elite?.47:.09):(elite?.57:.16)
 })
 const body=new T.SkinnedMesh(geo,material)
 body.name='Patrol · '+role
 body.add(hips);body.bind(new T.Skeleton(bones))
 body.frustumCulled=false;body.receiveShadow=true
 const root=new T.Group()
 root.add(body);root.scale.setScalar(scale)
 return {root,body,hips,chest,head,arms,legs,scale,elite,leader,jet}
}

// A contact can interrupt a running step, a wind-up or a previous impact.
// Keep a local transform snapshot on each rig so a redirected hit takes
// the shoulder out of its current pose rather than resetting it to guard.
function takeImpact(e,shove,type,point,amount,flinch){
 const {rig}=e, {scale,hips}=rig
 if(!flinch&&e.response)return
 const x=cos(e.face),z=-sin(e.face)
 const side=shove.x*x+shove.z*z,front=shove.x*z-shove.z*x
 const location=point?clip(((point.x-e.p.x)*x+(point.z-e.p.z)*z)/(.34*scale),-1,1):0
 const height=point?clip(((point.y-e.p.y)/scale-1.11)*1.69,-1,1):0
 const lift=type==='uppercut', kick=type==='kick', parry=type==='parry'
 const hand=type==='punch'?1:type==='cross'?-1:parry?e.swing:0
 const swing=clip(.81*hand+.76*location*front-.48*side,-1,1)
 const weight=rig.leader?.68:rig.elite?.86:1
 const strength=weight*(flinch?1:clip(.24+amount*.009,.25,.5))
 const length=parry?1.29:lift?.79:kick?.567:!e.hp?.52:flinch?e.duration:.206
 const brief=!flinch
 if(flinch){
   const pose=rig.saved??=rig.body.skeleton.bones.map(()=>new T.Quaternion())
   for(const bone of rig.body.skeleton.bones)pose[bone.slot].copy(bone.quaternion)
   rig.savedHip??=new V()
   rig.savedHip.copy(hips.position)
 }
 // Keep the planted heel on the street until the opposite leg absorbs
 // the shove. An airborne launch has no grounded anchor.
 let support=0,heel=null
 if(!brief&&!e.air&&e.kick.y<2&&e.p.y-e.floor<.056){
   support=abs(side)>.6?Math.sign(side):front<0?1:-1
   const leg=rig.legs[support>0?1:0]
   heel=leg.foot.getWorldPosition(new V())
   if(heel.y-e.floor>.024+.14*scale)heel=null
 }
 e.response={age:0,length,strength,side,front,swing,height,kick,lift,parry,brief,heel,support}
}

// Timings in seconds. A hand breaks guard first, the sternum follows,
// then the hip and balancing step. The three pulses finish independently.
function impactMotion(e,dt,drop){
 const r=e.response
 if(!r)return null
 r.age+=dt
 const {age:t,length:d,front,side,swing,height,kick,lift,parry,brief}=r
 const gain=r.strength*(1-drop)
 if(t>=d||gain<.001){e.response=null;return null}
 const pulse=(rise,hold,release)=>smooth(t/rise)*(1-smooth((t-hold)/(release-hold)))*gain
 const snap=pulse(.052,min(.09,d*.38),min(.32,d*.9))
 const twist=pulse(.09,min(.164,d*.48),min(.57,d))
 const weight=brief?0:pulse(.136,min(.245,d*.71),d)
 const recover=smooth(t/d*2)*(1-smooth((t/d-.57)/.43))*gain
 const bowed=parry?recover:0
 const curl=kick?.57*twist:height<0?-.24*height*twist:0
 const arch=(lift?.55:parry?.27:.22)*twist+.16*max(0,height)*snap
 const hold=r.heel?1-smooth((t-(parry?.104:.157))/.116):0
 let ankleX=0,ankleZ=0,retain=0
 if(hold){
   const dx=(r.heel.x-e.p.x)/e.rig.scale,dz=(r.heel.z-e.p.z)/e.rig.scale
   ankleX=dx*cos(e.face)-dz*sin(e.face)
   ankleZ=dx*sin(e.face)+dz*cos(e.face)
   const stretch=Math.hypot(ankleX-.103*r.support,ankleZ)
   retain=hold*(1-smooth((stretch-.35)/.29))
 }
 return {snap,twist,weight,bowed,curl,arch,front,side,swing,
   lift:lift?weight:0,kick:kick?weight:0,
   // Keep the delayed shoulder motion readable from the chase camera.
   spin:swing*(.49*twist+.17*snap-.23*recover),
   lean:side*(.35*twist+.11*snap)-swing*.14*twist,
   settle:brief?0:smooth(t/.07)*(1-smooth((t/d-.68)/.32)),
   hold,ankleX,ankleZ,retain,support:r.support,
   shift:r.heel?smooth((t-.086)/.067):0,
   blend:brief?0:1-smooth(t/.075)}
}

// Place a supporting boot after the pelvis turns. Transform the target
// through the inverse pelvis and toe-out before solving the two rigid links.
const footGoal=new V(),inv=new T.Quaternion(),joint=new T.Quaternion()
const toeEuler=new T.Euler()
function braceLeg(hips,leg,z,x,lift,blend){
 const {thigh,calf,foot,s}=leg
 const yaw=-.14*s
 footGoal.set(x,.104+lift,z).sub(hips.position)
    .applyQuaternion(inv.copy(hips.quaternion).invert()).sub(thigh.position)
    .applyAxisAngle(UP,-yaw)
 const depth=Math.hypot(footGoal.x,footGoal.y)
 const bend=Math.acos(clip((footGoal.lengthSq()-.407**2-.419**2)/(2*.407*.419),-1,1))
 const pitch=-Math.atan2(footGoal.z,depth)-Math.atan2(.419*sin(bend),.407+.419*cos(bend))
 const roll=Math.atan2(footGoal.x,-footGoal.y)
 thigh.quaternion.slerp(joint.setFromEuler(toeEuler.set(pitch,yaw,roll,'YZX')),blend)
 calf.rotation.x+=(bend-calf.rotation.x)*blend
 inv.copy(hips.quaternion).multiply(thigh.quaternion).multiply(calf.quaternion).invert()
 foot.quaternion.slerp(inv.multiply(joint.setFromAxisAngle(UP,yaw)),blend)
}

// Pose phases are driven by attack clocks and distance travelled, never by
// display frame count. A planted lead leg precedes the contact phase.
function animate(e,t,dt){
 const {root,body,hips,chest,head,arms,legs,scale,jet}=e.rig
 const {state,age,seed}=e
 const wave=sin(t*3.1+seed), gait=e.gait
 const dead=state==='fall', hurt=state==='stun'
 const draw=state==='draw', contact=state==='strike', back=state==='recover'&&e.kind!=='landing'
 const cast=state==='charge'||state==='cast'
 const u=clip(age/e.duration)
 const wind=draw?smooth(u):contact?1-smooth(u*2.7):0
 const strike=contact?smooth(u*2.6):back?1-smooth(u*1.55):0
 const shoot=cast?(state==='charge'?smooth(u*2):1-smooth(u)):0
 const drop=dead?smooth(age/.56):0
 const r=impactMotion(e,dt,drop)
 const stagger=hurt?max(r?.twist||0,r?.weight||0):0
 const landing=e.landing
 const plant=landing?smooth(landing.age/.096)*(1-smooth((landing.age-.12)/.256))*landing.gain*(1-drop):0
 const wall=e.wallAge<.32?smooth(e.wallAge/.062)*(1-smooth((e.wallAge-.09)/.23)):0
 if(landing&&(landing.age+=dt)>.376)e.landing=null
 if(e.wallAge<.32)e.wallAge+=dt
 const hop=e.state==='dropin'?1-smooth(u):0
 const airborne=clip((e.p.y-e.floor)*.7)
 const run=e.run*(1-stagger)*(1-drop)*(1-airborne)*(1-plant*.84)
 const guard=clip(1-max(wind,strike,shoot,stagger,drop))
 const isSwing=e.swing
 const hammer=e.kind==='smash'
 const turn=hammer?-.17*wind:.93*wind*isSwing-.74*strike*isSwing
 root.position.copy(e.p);root.rotation.y=e.face
 root.scale.setScalar(scale*(dead?1-smooth((age-2.6)/.63):1))
 const hopOffset=jet?.055*sin(t*3.7+seed):0
 const base=.878-.086*run+.032*run*cos(gait*2)-.123*wind-.094*strike-.092*stagger+.012*wave-.158*plant
 // Fold at the pelvis while the upper body recoils, then settle onto the back.
 hips.position.set(.038*run*sin(gait),base*(1-drop)+drop*.184+hopOffset,.217*strike-.071*wind)
 hips.rotation.set(-1.39*drop,-.112*run*sin(gait)+turn*.4+e.fallYaw*drop,.26*drop*e.flank+.03*wave,'YXZ')
 chest.rotation.set(.086+.22*run-(hammer?.47:.19)*wind+(hammer?.59:.22)*strike+.34*hop+.055*wave+.34*plant+.24*wall,
    .235*run*sin(gait)+turn*.7-.22*shoot+.25*guard,
    .08*run*sin(gait)+.15*strike*isSwing,'YXZ')
 head.rotation.set(-.065-.175*run+.15*wind-.29*strike-.33*drop-e.pitch*.58-.22*plant+.11*wall,
    -.65*chest.rotation.y-.32*turn,0)
 if(r){
   const {weight,twist,lean,front,side,spin,bowed,kick,lift,curl,arch}=r
   const give=weight*(.076+.047*airborne)+.051*kick
   hips.position.x+=side*give+.033*r.swing*weight
   hips.position.z-=front*give*(1-wall)
   hips.position.y+=.083*lift-.063*bowed
   hips.rotation.x-=.106*front*weight*(1-wall)
   hips.rotation.y+=.154*r.swing*weight
   hips.rotation.z-=.12*side*weight
   chest.rotation.x+=front*(curl-arch*(1-wall))+.47*bowed
   chest.rotation.y+=spin
   chest.rotation.z-=lean
   head.rotation.x+=front*(.31*curl-.43*arch)+.14*bowed
   head.rotation.y+=.29*spin+.15*side*twist
   head.rotation.z-=.38*lean
 }
 for(const leg of legs){
  const {s,thigh,calf,foot}=leg
  // Solve the forward-facing chain from the foot target. The stance
  // segment moves back at road speed; the airborne heel follows an arc.
  const phase=(gait/(PI*2)+(s<0?.5:0))%1
  const support=.304, flight=clip((phase-support)/(1-support))
  const span=support*e.stride
  const z=run*(phase<support?(support*.5-phase)*e.stride:
     span*.5*-cos(flight*PI)-.12*sin(2*PI*flight))+
     (1-run)*(s*.124+s*turn*.033-.113*strike+.046*wind)
  const lift=run*sin(PI*flight)*(.231+.074*cos(PI*flight))
  const angle=s*(.157+.084*wind+.103*strike-.125*run+.156*drop)
  const dy=clip((base-.103-lift)/cos(angle),.35,.819)
  const reach2=clip(z*z+dy*dy,.09,.826*.826)
  const bend=Math.acos(clip((reach2-.407**2-.419**2)/(2*.407*.419),-1,1))
  const pitch=-Math.atan2(z,dy)-Math.atan2(.419*sin(bend),.407+.419*cos(bend))
  thigh.rotation.set(pitch-(s===1?.37:.041)*airborne,-.14*s,angle)
  calf.rotation.x=bend+.352*airborne-.295*drop
  foot.rotation.set((-pitch-bend)+lift*1.77+.187*airborne,0,-angle)
  const raised=smooth((e.p.y-e.floor-.06)/.32)
  if(r&&raised>0){
    // The lead knee folds as the upper body is thrown back. Let the
    // trailing leg descend first so it is available for the landing.
    const tucked=(.41+.24*s)*r.lift+(.63-.27*s)*r.kick+(.18-.09*s)*r.weight
    thigh.rotation.x-=tucked*raised
    thigh.rotation.z+=(.126*s*r.weight-.18*r.side*r.twist)*raised
    calf.rotation.x=min(2.42,calf.rotation.x+raised*(.79*tucked+.15*r.lift))
    foot.rotation.x+=.26*raised*r.weight
  }
  const brace=max(plant,r?.settle||0)*(1-raised)*(1-drop)
  if(brace>.001){
    const lane=r?.swing||0,step=r?.weight||0
    const back=r?.support?+(s!==r.support):clip(.5+.5*lane*s)
    let targetZ=z-.14*back*step,targetX=s*(.222+.062*step+.086*plant)
    let rise=.116*back*(r?.twist||0)*(1-step*.57)*(1-(r?.shift||0))
    if(r?.hold&&s===r.support){
      targetX+=(r.ankleX-targetX)*r.retain
      targetZ+=(r.ankleZ-targetZ)*r.retain
      rise+=.078*sin(PI*r.hold)-r.retain*max(0,(e.p.y-e.floor-.024)/scale)
    }
    braceLeg(hips,leg,targetZ,targetX,rise,brace)
  }
 }
 for(const {s,arm,elbow,fist} of arms){
  const active=s===isSwing||hammer
  const straight=active?strike:0
  const drawArm=active?wind:0
  const lift=shoot*(s===1?1:.56)
  arm.rotation.set(
   -.16-.39*guard+.054*wave-.806*run*cos(gait-.79)*s+
   (hammer?-2.31:.87)*drawArm-.31*(active?0:wind+strike)+
   (hammer?-1.03:-1.73-e.pitch)*straight+(-1.64-e.pitch)*lift-.42*drop-.26*plant,
   -.31*s*guard+.57*s*straight-.29*s*drawArm,
   s*(.255+.11*guard+.55*wind+.35*plant+.65*drop-.13*run+.06*wave-.21*straight-.12*lift),'YXZ')
  elbow.rotation.x=-(1.37+.53*guard+.085*wave+.31*run*sin(gait)*s-.39*drawArm-.92*drop)*(1-.93*max(straight,lift))
  fist.rotation.set(.07-.24*shoot,.98*s*straight,.11*s)
  if(r){
    const lead=clip(.5+.5*s*r.swing),sway=1-lead
    const spread=(.25+.68*lead)*r.twist+.48*r.lift+.28*r.kick
    arm.rotation.z+=s*(spread+.14*r.bowed)
    arm.rotation.x+=(.21+.53*lead)*r.snap-.57*r.lift-.22*r.kick+.24*r.bowed
    arm.rotation.y+=s*(.22*r.twist-.43*r.bowed*sway)
    elbow.rotation.x=clip(elbow.rotation.x+(.33+.61*lead)*r.twist+.37*r.lift+.51*r.bowed,-2.36,-.045)
    fist.rotation.x+=.29*r.twist-.14*r.weight
    fist.rotation.z-=s*.29*spread
  }
 }
 if(r?.blend){
   hips.position.lerp(e.rig.savedHip,r.blend)
   for(const bone of body.skeleton.bones)bone.quaternion.slerp(e.rig.saved[bone.slot],r.blend)
 }
 // The pose snapshot is local to the moving actor. Solve the support
 // leg last to keep it at the same place in the street during that blend.
 if(r?.blend&&r.hold){
   const leg=legs[r.support>0?1:0]
   braceLeg(hips,leg,r.ankleZ,r.ankleX,(e.floor+.024-e.p.y)/scale,r.retain)
 }
 // Land the shoulder pads, release the hands, and leave one knee bent.
 // Skip the floor pose until a falling airborne actor nears the street.
 if(dead&&age>.32){
   const rest=smooth((age-.32)/.26)*(1-smooth((e.p.y-e.floor-.13)/.69))
   const settle=(bone,x,y,z)=>bone.quaternion.slerp(joint.setFromEuler(toeEuler.set(x,y,z,'YXZ')),rest)
   const thick=e.rig.elite
   hips.position.y+=((thick?.269:.185)-hips.position.y)*rest
   settle(hips,-1.553,e.fallYaw,.135*e.flank)
   settle(chest,jet?.204:thick?.078:.015,-.045*e.flank,-.085*e.flank)
   settle(head,-.155,.45*e.flank,.084*e.flank)
   for(const {s,thigh,calf,foot} of legs){
     const knee=s===e.flank?.872:.186
     settle(thigh,-knee*.506+(thick?.214:.112),-.085*s,.19*s)
     settle(calf,knee,0,0)
     settle(foot,-.24-.29*knee,0,-.339*s)
   }
   for(const {s,arm,elbow,fist} of arms){
     settle(arm,jet?.285:thick?.269:.163,s*((thick?.266:.171)+.084*s*e.flank),s*(.785+.248*s*e.flank))
     settle(elbow,-.146,0,.39*s)
     settle(fist,.066,-.49*s,.045*s)
   }
 }
 body.material.emissive.setHex(e.flash>0?0xffab7e:cast||draw?0xff3814:0x000000)
 body.material.emissiveIntensity=e.flash>0?e.flash*5:.066*u
 root.updateMatrixWorld(true)
}

function interfaceLayer(){
 const hud=typeof document!=='undefined'&&document.getElementById?.('hud')
 if(!hud)return {clear(){},status(){},marker(){return null}}
 const container=document.createElement('div')
 container.id='incidentDisplay'
 container.innerHTML=`<style>
 #incidentDisplay{position:absolute;inset:0;pointer-events:none;color:#f2f6fa;font:600 12px Type,Arial,sans-serif;text-transform:uppercase;overflow:hidden}
 #incidentDisplay .callout{position:absolute;right:3.5vw;top:4.5vh;text-align:right;padding:8px 13px 10px 24px;border-right:3px solid var(--hot,#ff653d);background:linear-gradient(90deg,transparent,#07101ce8);text-shadow:0 1px 5px #000;min-width:185px}
 #incidentDisplay .callout span{display:block;color:var(--gold,#ffbd52);letter-spacing:.14em;font-size:10px}
 #incidentDisplay .callout b{display:block;font:800 clamp(18px,2.4vh,24px)/1.07 Display,Impact,sans-serif;letter-spacing:.035em;margin:4px 0}
 #incidentDisplay .callout div{font-size:11px;letter-spacing:.065em;color:#eaf4ff}
 #incidentDisplay .callout.secure{border-color:var(--cyan,#89e8ff)}
 #incidentDisplay .callout.secure span{color:var(--cyan,#89e8ff)}
 #incidentDisplay .enemyTag{position:absolute;left:0;top:0;width:58px;line-height:1;text-align:center;will-change:transform;text-shadow:0 1px 3px #090711,0 0 3px #140b00;--tint:#ff653d}
 #incidentDisplay .enemyTag.elite{width:80px;--tint:#ffb84c}
 #incidentDisplay .enemyTag span{display:inline-block;font:600 10px Type,Arial,sans-serif;letter-spacing:.05em;color:white;white-space:nowrap;margin-bottom:3px}
 #incidentDisplay .enemyTag i{display:block;height:4px;background:#1a141add;box-shadow:0 0 0 1px #0f1724aa;overflow:hidden}
 #incidentDisplay .enemyTag b{display:block;height:100%;background:var(--tint);transform-origin:left}
 #incidentDisplay .enemyTag u{display:block;width:0;height:0;margin:6px auto 0;border-style:solid;border-width:6px 5px 0;border-color:var(--tint) transparent transparent;filter:drop-shadow(0 1px 1px #000)}
 #incidentDisplay .enemyTag.danger{--tint:#ff402b}
 #incidentDisplay .enemyTag.danger span{background:#a02111;color:white;padding:2px 6px}
 #incidentDisplay .enemyTag.danger i{box-shadow:0 0 9px #ff4319}
 #incidentDisplay .enemyTag.tracker i{display:none}
 #incidentDisplay .enemyTag.tracker u{border-width:10px 6px 0}
 #incidentDisplay .enemyTag.tracker span{color:#fff3d4}
 @media(max-width:850px){#incidentDisplay .callout{right:1.6vw;top:2.2vh}}
 </style><div class="callout" hidden><span></span><b></b><div></div></div>`
 hud.appendChild(container)
 const panel=container.querySelector('.callout'),reserved=[]
 function write(el,text){if(el.textContent!==text)el.textContent=text}
 function status(wave,kills,title,detail,complete){
  panel.hidden=false;panel.classList.toggle('secure',complete)
  write(panel.children[0],'Patrol '+pad(wave)+'   /   '+pad(kills)+' KO')
  write(panel.children[1],title);write(panel.children[2],detail)
 }
 function marker(rig){
  const el=document.createElement('div')
  el.className='enemyTag'+(rig.elite?' elite':'')
  el.innerHTML='<span></span><i><b></b></i><u></u>'
  container.append(el);el.hidden=true
  const label=el.firstChild,bar=el.querySelector('b'),triangle=el.lastChild
  function move(e,cam,dist){
   const {p,state,age,duration}=e
   el.hidden=e.hp<=0
   if(el.hidden)return
   const c=offset(p,rig.scale*2.02).applyMatrix4(cam.matrixWorldInverse)
   const behind=c.z>-.01
   c.z=-max(.01,abs(c.z));c.applyMatrix4(cam.projectionMatrix)
   if(behind&&Math.abs(c.x)<.001)c.x=.1
   const tracker=behind||abs(c.x)>.905||c.y>.8||c.y<-.78
   const danger=(state==='draw'||state==='charge')&&e.againstHero
   el.classList.toggle('tracker',tracker);el.classList.toggle('danger',danger)
   let x=c.x,y=c.y
   if(tracker){
    if(behind)y=-.48
    const f=max(abs(x)/.91,abs(y)/.73)
    x/=f;y/=f
    triangle.style.transform='rotate('+Math.atan2(-x*cam.aspect,-y)+'rad)'
   }else triangle.style.transform=''
   const tx=(1+x)*.5*innerWidth
   let ty=(1-y)*.5*innerHeight
   // Put distant tags above nearer ones. Keep close-range wind-ups visible
   // when enemies approach along the same sight line or go off screen.
   const maxY=innerHeight*.86, minY=tx>innerWidth*.91-180?136:53
   ty=clip(ty,minY,maxY)
   const sign=ty>minY+112?-1:1
   for(let i=0;i<5;i++){
    const at=reserved.find(a=>abs(tx-a.x)<84&&abs(ty-a.y)<38)
    if(!at)break
    ty=at.y+sign*40
   }
   reserved.push({x:tx,y:ty})
   el.style.transform='translate3d('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px,0) translate(-50%,-100%)'
   const warning=state==='charge'?'Pulse':e.kind==='smash'?'Slam':'Strike'
   write(label,tracker?Math.round(dist)+' m':danger?warning:state==='stun'&&duration>.65?'Stunned':rig.leader?'Warden':rig.jet?'Wing':rig.elite?'Enforcer':'')
   bar.style.transform='scaleX('+clip(danger?age/duration:e.hp/e.maxHP).toFixed(3)+')'
  }
  return {move,hide:()=>el.hidden=true}
 }
 return {begin(){reserved.length=0},status,marker,clear(){panel.hidden=true;for(const m of container.querySelectorAll('.enemyTag'))m.hidden=true}}
}

// Short-lived encounters run within the existing street map. Combat actors
// occupy a separate pool so a patrol can be restarted without rebuilding the city.
export function makeIncidents({scene,camera,fx,land,trace,sound,notify,hurt,alarm}){
 const group=new T.Group()
 group.name='Patrol';group.visible=false;scene.add(group)
 const hud=interfaceLayer(), enemies=[],pool=[],pulses=[]
 const markerShape=new T.RingGeometry(.947,1,44).rotateX(-PI*.5)
 const markerMat=new T.MeshBasicMaterial({transparent:true,opacity:.8,color:0xff5421,side:T.DoubleSide,depthWrite:false,toneMapped:false})
 const shadowShape=new T.CircleGeometry(1,18).rotateX(-PI*.5)
 const shadowMat=new T.MeshBasicMaterial({transparent:true,opacity:.46,color:0x05070a,depthWrite:false})
 const call=new T.Group();call.name='Emergency relay';group.add(call)
 const relayMat=new T.MeshBasicMaterial({color:0x58f6ff,toneMapped:false})
 function relay(shape,y,mat){
  const m=new T.Mesh(shape,mat);call.add(m);m.position.y=y;return m
 }
 const shell=new T.MeshStandardMaterial({color:0x273b4d,roughness:.36,metalness:.61})
 relay(new T.CylinderGeometry(.351,.526,.32,10),.16,shell)
 relay(new T.CylinderGeometry(.215,.275,.72,10),.64,relayMat)
 relay(new T.CylinderGeometry(.343,.35,.15,10),1,shell)
 relay(new T.CylinderGeometry(.137,.155,.245,10),1.2,relayMat)
 for(let i=0;i<5;i++){
  const mesh=relay(new T.BoxGeometry(.091,.8,.084),.66,shell)
  mesh.rotation.y=i*PI*.4;mesh.translateZ(.264)
 }
 const zone=relay(markerShape,.037,markerMat.clone());zone.scale.setScalar(2.07)
 zone.material.color.setHex(0x71edff)
 const beamGeo=new T.CylinderGeometry(.03,.138,1,8).rotateX(PI*.5)
 const beamMat=new T.MeshBasicMaterial({color:0xff3d12,transparent:true,opacity:.81,toneMapped:false,depthWrite:false})
 const orbGeo=new T.SphereGeometry(.156,10,7),orbMat=new T.MeshBasicMaterial({color:0xffdec6,toneMapped:false})
 const jetGeo=new T.ConeGeometry(.064,.55,10).rotateX(PI)
 let active=false,clock=0,wave=0,kills=0,clears=0,title='',countdown=0,event='',relayHP=0
 let grace=0,away=0,quota=0,won=false,slow=0
 const hero=new V(),mid=new V()
 function reserve(role){
  let actor=pool.find(a=>!a.used&&a.role===role)
  if(!actor){
   const rig=fighter(role,pool.filter(a=>a.role===role).length)
   const marker=new T.Mesh(markerShape,markerMat.clone())
   const shade=new T.Mesh(shadowShape,shadowMat)
   const jets=[]
   if(rig.elite)for(const s of [-1,1]){
    const j=new T.Mesh(jetGeo,rig.jet?relayMat:beamMat)
    j.position.set(s*.145,-.169,-.227);rig.chest.add(j);jets.push(j)
   }
   group.add(rig.root,shade,marker)
   actor={role,rig,shade,marker,jets,tag:hud.marker(rig)}
   pool.push(actor)
  }
  actor.used=true;actor.rig.root.visible=true;actor.marker.visible=false;actor.shade.visible=true
  return actor
 }
 function recycle(e){
  e.rig.root.visible=false;e.marker.visible=e.shade.visible=e.used=false;e.tag?.hide()
 }
 function set(e,state,duration=1){e.state=state;e.duration=duration;e.age=0}
 function renew(){
  for(const a of pool)recycle(a)
  enemies.length=0
  for(const s of pulses)s.orb.visible=s.tail.visible=false
  call.visible=false
 }
 function clear(){
  renew();group.visible=active=false;hud.clear()
  wave=kills=clears=relayHP=0;event=title='';clock=away=slow=countdown=0
 }
 const floor=p=>land.ground(p.x,p.z)
 function sight(a,b,r=.075){
  const d=b.clone().sub(a),len=d.length()
  return len<.1||!trace(a,d.divideScalar(len),len-.03,r,true)
 }
 function locate(pos,yaw,aheadBy,lateral,height){
  // Search along the line of sight. Reject car roofs, open water and walls.
  const air=height!==null
  const forward=ahead(yaw+PI),side=new V(cos(yaw),0,-sin(yaw))
  for(let i=0;i<30;i++){
   const q=pos.clone()
   if(!i)q.addScaledVector(forward,aheadBy).addScaledVector(side,lateral)
   else{
    const angle=(i%2?1:-1)*PI*i*.118
    const radius=clip(aheadBy*(.56+.21*(i%4)),3.3,25)
    q.addScaledVector(forward,radius*cos(angle)).addScaledVector(side,radius*sin(angle))
   }
   const y=floor(q)
   if(!air&&(y<=-4.9||abs(y-pos.y)>3.6))continue
   q.y=air?max(y+.05,pos.y+height):y+.021
   if(enemies.some(e=>e.hp>0&&e.p.distanceToSquared(q)<2))continue
   if(!sight(offset(pos,1.19),offset(q,1.19),.29))continue
   if(trace(offset(q,2.1),DOWN,1.83,.12))continue
   return q
  }
  return null
 }
 function spawn(role,p,index){
  if(!p)return
  const a=reserve(role),{rig}=a
  const maxHP=rig.leader?310:rig.jet?98:rig.elite?185:72
  const e=Object.assign(a,{p,vel:new V(),kick:new V(),aim:new V(),face:Math.atan2(hero.x-p.x,hero.z-p.z),
   maxHP,hp:maxHP,pitch:0,h:rig.scale*1.12,flank:index%2===0?1:-1,swing:index%2===0?-1:1,kind:'hook',
   seed:Math.random()*PI*2,air:rig.jet,flash:0,run:0,stride:2,gait:index*1.23,cool:.84+.411*index,poise:0,
   response:null,fallYaw:0,landing:null,wallAge:1,
   ranged:1.75+index*.394,againstHero:true,contact:false,blocked:0,floor:floor(p),hop:0,think:0,ignore:index%2===0})
  enemies.push(e)
  set(e,'watch',.16+.135*index)
  if(wave>1&&rig.elite&&e.p.y-e.floor<.5&&!trace(offset(p,1.9),UP,6,.45)){
   e.p.y+=4.5;set(e,'dropin',.56)
  }
  animate(e,clock,.016)
 }
 const names={sweep:'Street ambush',hold:'Protect the relay',hunt:'Stop the Warden',sky:'Sky intercept',siege:'Heavy hitters'}
 function dispatch(pos,yaw,first=false){
  renew()
  const above=pos.y-floor(pos)>5||floor(pos)<=-4.9
  const bag=['sweep','hold','hunt','siege'].filter(k=>k!==event)
  event=first?'sweep':above?'sky':bag[Math.floor(Math.random()*bag.length)]
  wave++;title=names[event];won=false;away=0;countdown=0;quota=0
  grace=first?1.12:.9;relayHP=0
  if(event==='hold'){
   const at=locate(pos,yaw,6.1,-2.5,null)
   if(at){
    call.visible=true;call.position.copy(at);relayHP=100
   }else{event='sweep';title=names[event]}
  }
  const lineup=first?['raider','raider','enforcer']:
   event==='sky'?['wing','wing','wing']:
   event==='hold'?['raider','raider','enforcer','raider']:
   event==='hunt'?['warden','raider','wing']:
   event==='siege'?['enforcer','enforcer','raider']:['raider','raider','raider','enforcer']
  const range=[5.5,8,13.2,14.4],width=[-.32,-4.5,-4.1,4.2]
  lineup.forEach((role,i)=>{
   const jet=role==='wing'
   const p=locate(pos,yaw,first?range[i]:jet?17+i*3:9+2.35*i,
    first?width[i]:[.5,-5.7,5.5,3.8][i]+2*Math.random()-1,
    jet?(above?[1.1,3.6,-2.1][i]:6):null)
   if(p)spawn(role,p,i)
  })
  if(!enemies.length){
   // A narrow alley or a floor with no street access. Re-scan after leaving it.
   wave--;event='';call.visible=false;countdown=1.5;title='Searching';return
  }
  if(event==='hunt'&&!enemies.some(e=>e.rig.leader)){event='sweep';title=names[event]}
  alarm?.(pos,32);alarm?.(enemies[0].p,28)
  notify?.(title,1.35)
 }
 function start(pos,yaw){
  clear();active=group.visible=true;hero.copy(pos);mid.copy(pos).y+=1
  dispatch(pos,yaw,true)
 }
 function resolve(success){
  if(countdown>0)return
  won=success
  if(success)clears++
  title=success?'Sector secure':event==='hold'&&relayHP<=0?'Relay lost':'Contact lost'
  countdown=success?5:3.3
  notify?.(title,1.8)
  for(const s of pulses)s.orb.visible=s.tail.visible=false
  for(const e of enemies)if(e.hp>0){set(e,'escape',2.4);e.tag?.hide();e.marker.visible=false}
  if(success)sound.trick?.('clear')
  if(call.visible&&!success){fx.hit(offset(call.position,1),UP,.71);call.visible=false}
 }
 function shot(e){
  let s=pulses.find(x=>!x.orb.visible)
  if(!s){
   const orb=new T.Mesh(orbGeo,orbMat),tail=new T.Mesh(beamGeo,beamMat)
   group.add(orb,tail);s={orb,tail,dir:new V()};pulses.push(s)
  }
  const o=e.rig.arms[1].fist.getWorldPosition(new V())
  s.orb.position.copy(o)
  s.targetHero=e.againstHero;s.dir.copy(e.aim).sub(o).normalize()
  s.tail.quaternion.setFromUnitVectors(new V(0,0,-1),s.dir)
  s.tail.position.copy(o);s.tail.visible=s.orb.visible=true
  s.life=3;s.speed=e.rig.jet?30:24;s.damage=e.rig.elite?12:8
  fx.flash(o,0xff842e,.82,.16);sound.combat?.('hostile')
 }
 function suffer(amount,dir,p,player){
  if(player){
   const loss=hurt(amount,dir)
   if(loss>0){sound.impact?.();fx.flash(p,0xf79160,1.5,.1)}
  }else if(call.visible){
   relayHP=max(0,relayHP-amount)
   fx.hit(p,UP,.32);sound.impact?.()
  }
 }
 function advanceBolts(dt){
  for(const s of pulses){
   if(!s.orb.visible)continue
   const o=s.orb.position,d=s.dir,len=s.speed*dt
   const h=trace(o,d,len,.11,true)
   const goal=s.targetHero?mid:offset(call.position,.74)
   const q=o.clone().addScaledVector(d,clip(goal.clone().sub(o).dot(d),0,h?h.distance:len))
   if(q.distanceTo(goal)<.79){
    suffer(s.damage,d.clone(),q,s.targetHero);s.life=0
   }else if(h){fx.hit(h.point,h.normal,.23);s.life=0}
   s.life-=dt
   if(s.life<=0){s.orb.visible=s.tail.visible=false;continue}
   o.addScaledVector(d,len);s.tail.position.copy(o).addScaledVector(d,-.52)
  }
 }

 function closest(pos,heading,range,cone,intercept=false){
  if(!active||countdown>0)return null
  let best=null,score=Infinity
  const eye=offset(pos,1.08)
  for(const e of enemies){
   if(e.hp<=0)continue
   const aim=offset(e.p,e.h)
   const d=aim.clone().sub(eye),length=d.length()
   if(length>range)continue
   const alignment=d.normalize().dot(heading)
   const weight=length*(1+.87*(1-alignment))
   const limit=intercept&&length<4.2?-.12:cone
   if((alignment<limit&&length>1.28)||weight>=score||!sight(eye,aim,intercept?.32:.095))continue
   best={enemy:e,point:aim};score=weight
  }
  return best
 }
 function target(pos,heading,range,cone=.52){
  return closest(pos,heading,range,cone)?.point??null
 }
 // Keep following the same moving actor while the pilot closes the gap.
 // A wall, a defeated opponent or an ended encounter breaks the approach.
 function intercept(pos,heading,lock){
  if(!lock)return closest(pos,heading,19,.68,true)
  const e=lock.enemy
  if(!active||countdown>0||!e.used||e.hp<=0)return null
  const eye=offset(pos,1.08)
  lock.point.copy(e.p).y+=e.h
  if(eye.distanceToSquared(lock.point)>22*22||!sight(eye,lock.point,.32))return null
  return lock
 }
 function ray(origin,dir,maxDistance,r=0){
  if(!active||countdown>0)return null
  let hit=null
  for(const e of enemies){
   if(e.hp<=0)continue
   const scale=e.rig.scale
   for(const [h,rad] of [[1.63,.24],[1.281,e.rig.elite?.458:.4],[.856,.32],[.44,.293],[.195,.221]]){
    const c=offset(e.p,h*scale),d=c.clone().sub(origin)
    const radius=rad*scale+r
    const a=dir.dot(d),disc=a*a-d.lengthSq()+radius*radius
    if(disc<0||a<0)continue
    const distance=max(0,a-Math.sqrt(disc))
    if(distance>maxDistance)continue
    const point=origin.clone().addScaledVector(dir,distance)
    const normal=point.clone().sub(c).normalize()
    if(normal.lengthSq()<.8)normal.copy(dir).negate()
    maxDistance=distance;hit={enemy:e,point,distance,normal}
   }
  }
  return hit
 }
 function damage(e,amount,dir,type='pulse',point=null){
  if(!active||countdown>0||!e||!e.used||e.hp<=0||!Number.isFinite(amount)||amount<0)return 0
  const dealt=min(e.hp,amount)
  e.hp-=dealt;e.flash=.109;e.poise-=dealt
  const shove=dir?.clone?.()||flat(e.p).sub(flat(hero))
  shove.y=0
  if(shove.lengthSq()<.01)shove.copy(ahead(e.face)).negate()
  shove.normalize()
  const parry=type==='parry',lift=type==='uppercut'
  const heavy=['kick','slam','shock','salvo','fracture','chest','ram','throw'].includes(type)
  const flinch=e.poise<=0||lift||parry||heavy||!e.hp
  if(flinch){
   e.poise=e.rig.elite?47:20
   e.kick.copy(shove).multiplyScalar((!e.hp?11:heavy?12.4:parry?4.7:lift?3.8:2.4)/(e.rig.elite?1.31:1))
   e.kick.y=lift?10:!e.hp?6.33:heavy?4.2:1.04
   e.vel.multiplyScalar(.21)
   e.cool=.6
   if(e.hp>0)set(e,'stun',parry?1.29:lift?.79:heavy?.567:e.rig.elite?.217:.32)
   else{
    kills++;set(e,'fall',3.3);e.tag?.hide()
    const yaw=Math.atan2(-shove.x,-shove.z)-e.face
    e.fallYaw=Math.atan2(sin(yaw),cos(yaw))
    fx.hit(offset(e.p,e.h),UP,e.rig.elite?.48:.29)
    sound.impact?.()
   }
   e.marker.visible=false
  }
  if(dealt>0)takeImpact(e,shove,type,point,dealt,flinch)
  if(e.hp>0)fx.flash(offset(e.p,e.h),0xffbd5e,1.135,.19)
  return dealt
 }
 function area(center,r,amount,dir,type='shock'){
  if(!active||countdown>0||r<=0)return 0
  let count=0
  for(const e of enemies)if(e.hp>0){
   const delta=offset(e.p,e.h).sub(center),dist=delta.length()
   if(dist>r+.46)continue
   if(['punch','cross','kick','uppercut','flame'].includes(type)&&dir&&dist>1.21){
    const limit=type==='flame'?.82:.019
    if(delta.dot(dir)/dist<limit)continue
   }
   damage(e,amount,delta.lengthSq()<.15?dir:delta,type,center)
   count++
  }
  return count
 }
 function move(e,dt,want){
  const rig=e.rig
  const air=e.air
  const dead=e.state==='fall'
  const before=e.p.clone(),knock=e.state==='stun'||dead
  const step=Math.min(1,1-exp(-(knock?12:8.6)*dt))
  e.vel.x+=(want.x-e.vel.x)*step;e.vel.z+=(want.z-e.vel.z)*step
  if(e.state==='dropin')e.vel.y=-16*e.age/.56
  else if(air&&!dead){
   e.vel.y=approach(e.vel.y,want.y,4.7,dt)
  }else if(!knock||e.p.y<e.floor+.034)e.vel.y=0
  const mov=e.vel.clone().add(e.kick).multiplyScalar(dt)
  e.kick.x*=exp(-4.4*dt);e.kick.z*=exp(-4.4*dt)
  if(!air||dead)e.kick.y=max(-41,e.kick.y-24.65*dt)
  else e.kick.y*=exp(-5*dt)
  if(!air&&e.p.y<e.floor+.053&&mov.y<0)mov.y=0
  const length=mov.length()
  if(length>.0002){
   const d=mov.clone().normalize(),height=(dead?.59:e.h)
   const origin=offset(e.p,height)
   const wall=trace(origin,d,length+.102,.335)
   if(wall){
    const applied=clip(wall.distance-.044,0,length)
    if(knock&&!dead&&e.wallAge>.31&&wall.normal.y<.58&&e.kick.dot(wall.normal)<-2.7)e.wallAge=0
    e.p.addScaledVector(d,applied)
    if(!knock&&wall.normal.y<.58){
     const n=wall.normal,slide=d.clone().addScaledVector(n,-min(0,d.dot(n)))
     if(slide.lengthSq()<.22)slide.set(e.flank*n.z,0,-e.flank*n.x)
     if(!trace(offset(e.p,height),slide.normalize(),length-applied+.016,.31))e.p.addScaledVector(slide,length-applied)
     e.blocked+=dt
    }else if(dead)e.kick.multiplyScalar(.6)
   }else{e.p.add(mov);e.blocked=max(0,e.blocked-dt*.42)}
  }
  e.floor=floor(e.p)
  if(!dead&&!air&&before.y-e.floor>.11&&e.p.y-e.floor<=.11&&mov.y< -2.7*dt){
    e.landing={age:0,gain:clip(-mov.y/dt*.108)}
  }
  if(e.p.y<=e.floor+.024){
   e.p.y=e.floor+.024;e.kick.y=max(0,e.kick.y);e.vel.y=max(0,e.vel.y)
  }else if(!air&&e.state!=='dropin'&&e.p.y-e.floor<.11&&e.kick.y<=0){
   e.p.y=e.floor+.024;e.kick.y=0
  }
  const travel=Math.hypot(e.p.x-before.x,e.p.z-before.z)
  const speed=travel/max(dt,.0005)
  e.stride=clip(1.46+speed*.352,1.67,3.55)
  e.gait+=travel*(2*PI/e.stride)
  e.run=approach(e.run,knock?0:clip(speed/4.38),15,dt)
  if(e.blocked>1.2){
   e.flank*=-1;e.blocked=.21
   if(rig.elite)e.air=true
  }
 }
 function advanceEnemy(e,dt){
  e.age+=dt;e.cool-=dt;e.ranged-=dt;e.flash-=dt;e.hop-=dt
  const rig=e.rig
  const dead=e.state==='fall',retreat=e.state==='escape'
  const p=e.p,desired=new V()
  if((dead||retreat)&&e.age>e.duration){recycle(e);return}
  if(!dead&&!retreat){
   const distanceToHero=hero.distanceTo(p)
   const moving=e.state==='pursue'||e.state==='watch'
   if(moving){
    e.againstHero=!call.visible||!e.ignore||distanceToHero<2.8
    if(rig.elite){
     if(rig.jet||hero.y-e.floor>3.9||e.floor<=-4.9)e.air=true
     else if(e.air&&e.blocked<=0&&e.p.y-e.floor<.41)e.air=false
    }
   }
   const focus=e.againstHero?mid:offset(call.position,.72)
   const delta=focus.clone().sub(offset(p,e.h)),range=delta.length()
   const flatDir=flat(delta).normalize()
   if(moving||(e.state==='draw'&&e.age<e.duration*.43)||(e.state==='charge'&&e.age<e.duration*.69)){
    e.aim.copy(focus)
    const face=Math.atan2(delta.x,delta.z)-e.face
    e.face+=Math.atan2(sin(face),cos(face))*(1-exp(-13*dt))
    e.pitch=clip(Math.atan2(delta.y,Math.hypot(delta.x,delta.z)),-1.34,1.34)
   }
   if(e.state==='watch'&&e.age>=e.duration)set(e,'pursue')
   if(e.state==='dropin'&&(e.age>=e.duration||p.y<e.floor+.07)){
    e.vel.y=0
    e.kind='landing'
    fx.hit(p,UP,.44)
    set(e,'recover',.44)
   }
   if(e.state==='pursue'){
    const heavy=rig.leader||rig.elite&&e.swing<0
    const reach=heavy?2.34:1.85
    const close=range<reach&&abs(delta.y)<1.17
    const free=grace<=0&&quota<2
    const aerial=e.air&&e.againstHero
    const standing=e.rig.jet?13.5:reach-.35
    const side=sin(e.seed+clock*1.63)
    let pace=range>14?5.29:4.09
    if(aerial)pace=clip(range*.98,5.5,26.8)
    desired.copy(flatDir).multiplyScalar(clip((Math.hypot(delta.x,delta.z)-standing)*2.12,-2.62,pace))
    if(range<12){
     const strafe=(rig.jet?3.5:range<2.85?.37:1.22)*side
     desired.x+=flatDir.z*strafe;desired.z-=flatDir.x*strafe
    }
    if(aerial){
     const targetY=max(e.floor+.041,hero.y+(rig.jet?1.5+1.07*side:hero.y>e.floor+2?.17:0))
     desired.y=clip((targetY-p.y)*2.13,-17,17)
    }
    if(free&&close&&e.cool<=0&&sight(offset(p,e.h),focus)){
     e.kind=heavy?'smash':'hook'
     e.swing*=-1;e.contact=false
     set(e,'draw',heavy?.746:.48);quota++
    }else if(free&&e.ranged<=0&&range<59&&range>3.49&&
       (rig.jet||range>10.9||abs(delta.y)>1.87||e.blocked>.402)&&sight(offset(p,e.h),focus)){
     set(e,'charge',rig.jet?.79:1.04)
     e.kind='pulse';quota++
    }
   }else if(e.state==='draw'){
    if(e.age>=e.duration){set(e,'strike',.244);e.vel.addScaledVector(ahead(e.face),5.18)}
   }else if(e.state==='strike'){
    const forward=ahead(e.face)
    if(e.age<.11)desired.addScaledVector(forward,4.22)
    if(!e.contact&&e.age>=.113){
     e.contact=true
     const heavy=e.kind==='smash'
     const fist=rig.arms[e.swing===1?1:0].fist.getWorldPosition(new V())
     fx.flash(fist,heavy?0xff7319:0xffddbc,1.4,.11)
     if(heavy){
      const hotspot=offset(p.clone().addScaledVector(forward,1.23),.065)
      fx.flash(hotspot,0xff7322,3.3,.28)
     }
     if(range<=(heavy?2.84:1.99)&&abs(delta.y)<1.36&&forward.dot(flatDir)>(heavy?.29:.524)&&sight(offset(p,e.h),focus)){
       suffer(heavy?17:rig.elite?12:8,forward,focus.clone(),e.againstHero)
     }
    }
    if(e.age>=e.duration){e.cool=1.42;set(e,'recover',rig.elite?.95:.63)}
   }else if(e.state==='charge'){
    if(e.age>=e.duration){
     shot(e);e.ranged=rig.jet?2.48:3.34;set(e,'cast',.44)
    }
   }else if(e.state==='stun'||e.state==='recover'||e.state==='cast'){
    if(e.age>=e.duration)set(e,'pursue')
   }
   // Gentle mutual separation keeps all fighters in reach without stacking.
   if(e.state==='pursue'||e.state==='recover'){
    for(const other of enemies){
     if(!other.hp||other===e)continue
     const away=flat(p).sub(flat(other.p)),len=away.length()
     if(len<1.87&&abs(other.p.y-p.y)<1.7)desired.addScaledVector(away.normalize(),(1.87-len)*4.1)
    }
    if(distanceToHero<1.1)desired.addScaledVector(flat(p).sub(flat(hero)).normalize(),(1.1-distanceToHero)*8.89)
   }
  }else if(retreat){
   desired.subVectors(e.p,hero).setY(0).normalize().multiplyScalar(6.7)
   e.face=Math.atan2(desired.x,desired.z)
   if(e.air)desired.y=8.2
  }
  move(e,dt,desired);animate(e,clock,dt)
  const height=e.p.y-e.floor
  e.shade.visible=height<6;e.shade.position.set(p.x,e.floor+.042,p.z)
  e.shade.scale.set(.4+.26*height,.43,.325+.14*height)
  for(const j of e.jets){j.visible=!dead&&e.air&&height>.21;j.scale.y=.74+.25*sin(clock*37+e.seed)}
  const warning=e.state==='draw'||e.state==='charge'
  const progress=e.age/e.duration
  e.marker.visible=warning
  if(warning){
   const center=e.state==='draw'?p:e.aim
   e.marker.position.set(center.x,floor(center)+.053,center.z)
   e.marker.material.opacity=.58+.41*progress
   e.marker.scale.setScalar((e.state==='draw'?(e.kind==='smash'?2.84:1.99):1.31)*(1.08-.21*progress))
   if(e.state==='charge'&&e.hop<=0){
    fx.flash(rig.arms[1].fist.getWorldPosition(new V()),0xff6327,1.25*progress,.108)
    e.hop=.065
   }
  }

  if(retreat&&e.age>1.82)rig.root.scale.multiplyScalar(clip((2.4-e.age)/.58))
 }
 function living(){return enemies.filter(e=>e.hp>0&&e.used&&e.state!=='escape')}
 function update(dt,pos,yaw,flying){
  if(!active)return
  clock+=dt;grace-=dt
  const rushed=flat(hero).distanceTo(flat(pos))>dt*45&&dt>0
  slow=rushed?0:slow+dt
  hero.copy(pos);mid.copy(pos).y+=1
  if(countdown>0){
   for(const e of enemies)if(e.used)advanceEnemy(e,dt)
   countdown=max(.001,countdown-dt)
   if(countdown<.002&&slow>.3)dispatch(pos,yaw)
   else hud.status(wave,kills,title,slow>.3?'Next signal   '+Math.ceil(countdown)+'s':'Scanning district',won)
   return
  }
  quota=enemies.filter(e=>e.hp>0&&['draw','charge','strike'].includes(e.state)).length
  for(const e of enemies)if(e.used)advanceEnemy(e,dt)
  advanceBolts(dt)
  const alive=living()
  hud.begin?.()
  alive.sort((a,b)=>a.p.distanceToSquared(hero)-b.p.distanceToSquared(hero))
  for(const e of alive)e.tag?.move(e,camera,e.p.distanceTo(hero))
  if(event==='hold'){
   call.position.y=floor(call.position)+.035
   zone.material.opacity=.66+.25*sin(5.2*clock)
   relayMat.color.setHex(relayHP<35?0xff6239:0x58f6ff)
  }
  if(event==='hold'&&relayHP<=0)resolve(false)
  else if(!alive.length||event==='hunt'&&!alive.some(e=>e.rig.leader))resolve(true)
  else{
   const distance=min(...alive.map(e=>e.p.distanceTo(hero)))
   away=distance>139?away+dt:0
   if(away>2.82){resolve(false);return}
   const status=away>.14?'Return to contact':event==='hold'?'Relay   '+relayHP+'%':event==='hunt'?'Elite target':'Hostiles   '+pad(alive.length)
   hud.status(wave,kills,title,status+'   /   '+Math.round(distance)+' m',false)
  }
 }
 function stats(){
  const live=living()
  return {active,wave,kills,clears,alive:live.length,title,countdown,event,relayHP,
   enemies:live.map(e=>({type:e.role,pos:e.p.toArray(),hp:e.hp,state:e.state}))}
 }
 return {get active(){return active},start,clear,update,ray,target,intercept,damage,area,stats}
}
