import {MathUtils as M,Quaternion,Vector3} from 'three'
import {makeMotionLayers} from './motion32.js'

const {lerp,clamp,smoothstep:fade}=M
const {cos,sin,atan2,acos,hypot,max,min,abs,PI}=Math
const TAU=2*PI
const decay=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-dt*k))
const bell=(t,a,b,c,d)=>fade(t,a,b)*(1-fade(t,c,d))
// Cubic Hermite with tangents in units per complete recovery. Both
// derivatives at the stance boundaries match the conveyor speed of the road.
function curve(t,a,b,x,y,u=0,v=0){
  const q=(t-a)/(b-a), p=1-q
  return x+(y-x)*q*q*(1+2*p)+(b-a)*p*q*(p*u-q*v)
}
function arcStep(t,span,slope){
  if(t<.18)return curve(t,0,.18,.651,0.823,slope/span,-.18)
  if(t<.58)return curve(t,.18,.58,0.823,-.026,-.18,-2.14)
  if(t<.856)return curve(t,.58,.856,-.026,-0.504,-2.14,0)
  return curve(t,.856,1,-0.504,-.349,0,slope/span)
}
function liftStep(t){
  if(t<.345)return curve(t,0,.345,0,0.448,1.35,0)
  if(t<.654)return curve(t,.345,.654,0.448,0.28,0,-.93)
  return curve(t,.654,1,0.28,0,-.93,0)
}
function toeAngle(t){
  if(t<.29)return curve(t,0,.29,-.73,-1.07,-1.2,0)
  if(t<.72)return curve(t,.29,.72,-1.07,-.127,0,.94)
  if(t<.904)return curve(t,.72,.904,-.127,.106,.94,0)
  return curve(t,.904,1,.106,.071,0,-.34)
}
function stanceAngle(t){
  return .071*(1-fade(t,0,.235))-.73*fade(t,.468,1.069)
}

// Stride is measured in world space. A foot that has touched down retains
// its point of support through compression and heel raise. All targets are
// solved as rigid links (451 mm femur, 445 mm shin), never scaled bones.
function solveLeg(leg,body,st,loc,air){
  const {s,thigh,knee,boot}=leg
  const {run,step,cycle,span,pace,sprint,swingAngle,reverse}=loc
  const {root,hip,pivot}=body
  const contact=step<cycle
  const t=contact?step/cycle:(step-cycle)/(1-cycle)
  const travel=pace*(1-cycle)
  const recovery=contact?0:arcStep(t,span,travel)
  const backTangent=min(5.2,travel/span)
  const backLeg=contact?0:t<.18?curve(t,0,.18,.651,.665,backTangent,-.86):
    t<.836?curve(t,.18,.836,.665,-.614,-.86,0):curve(t,.836,1,-.614,-.349,0,backTangent)
  const leading=(contact?t-.349:lerp(recovery,backLeg,reverse))*span
  const support=contact?0:liftStep(t)
  const braceStep=st.plant||0, rear=s===1?braceStep:0
  const bound=loc.bound,trail=s<0
  const footRoll=lerp(lerp((contact?stanceAngle(t):toeAngle(t))*run*(1-1.144*reverse),-1.03,rear),trail?-.42:-.25,bound)
  const heel=footRoll>0?.079:-.166-.016*rear
  const rise=.141*cos(footRoll)+heel*sin(footRoll)
  const swingY=support*(.78+.14*sprint)*(1-.32*loc.windup)*(1-.43*reverse)*run
  const height=rise+lerp(swingY,trail?.047+.028*loc.extend:.171-.048*loc.extend,bound)
  const set=loc.set||0
  const anchorWidth=.141+.012*set-.059*run+.073*loc.windup*run+.098*st.landing+.042*st.guard+.067*st.ko+.074*st.dodge
  // Absorb a hard landing on the lead boot and trailing toe. The ankle
  // travels around the toe as the heel rises. Both legs still use the
  // regular two-link solve, including the limits on knee flexion.
  let stagger=lerp(s*(.036*(1-run)-.079*set+st.landing*.14+st.guard*.14+.086*st.melee),s===1?.60:-.402,braceStep)
  let stance=lerp(anchorWidth,s===1?.175:.236,braceStep)*s+.004*set
  const lead=s===st.skateSide
  stance=lerp(stance,s*(lead?.332:.613),st.skate)
  stagger=lerp(stagger,lead?-.334:.146,st.skate)
  stance=lerp(stance,s*.214,st.gather)
  stagger=lerp(stagger,.068*s,st.gather)
  // Project the stepping lane into root coordinates, then rotate the end
  // effector into pelvis coordinates independently of its counter-twist.
  // Shorten the catch step under braking. Aim the arriving boot into the
  // new lane while the pelvis is still absorbing the previous stride.
  const loadStep=contact?1-fade(t,.05,.85):fade(t,.8,1)
  const path=run*leading*(1-(.52+.315*abs(loc.side))*loc.stopRun*loadStep)
  const cx=cos(swingAngle),sx=sin(swingAngle)
  let x=stance*cx+stagger*sx-loc.side*path-.24*loc.cutX*loadStep
  let z=stagger*cx-stance*sx+loc.ahead*path-.24*loc.cutZ*loadStep
  // Stretch the final split stride from the push-off, with the
  // trailing boot still grazing the light from the launch rail.
  x=lerp(x,trail?-.18-.056*loc.extend:.105-.024*loc.extend,bound)
  z=lerp(z,trail?.486+.096*loc.extend:-.179-.053*loc.extend,bound)
  const yaw=root.rotation.y,c=cos(yaw),r=sin(yaw)
  let toeYaw=swingAngle-s*((.082+.046*set)*(1-run)+.032*run+.14*st.guard+.32*st.kick+st.skate*(lead?.482:.605)+.15*st.gather)
  toeYaw+=1.05*loc.cutX*fade(abs(loc.cutX),.02,.16)
  const l=leg.lock
  l.footRoll=footRoll
  const wX=root.position.x+x*c+z*r, wZ=root.position.z+z*c-x*r
  if(st.skate<.02&&st.gather<.02&&contact&&run>.77&&loc.valid&&loc.ground>.97&&st.dodge<.1&&st.melee<.1){
    if(!l.on||step<l.step){
      l.x=wX;l.z=wZ;l.yaw=yaw+toeYaw;l.axis=l.yaw
    }
    // Swivel around the active heel or toe. Rotating about the ankle
    // instead would sweep the end of the boot across the pavement.
    const d=l.yaw-yaw-toeYaw
    const facing=yaw+toeYaw+clamp(atan2(sin(d),cos(d)),-.085,.085)
    l.x+=heel*(sin(l.axis)-sin(facing));l.z+=heel*(cos(l.axis)-cos(facing))
    l.axis=facing
    l.dx=l.x-wX;l.dz=l.z-wZ
    // If the body is catching up to the planted toe, keep it anchored longer.
    l.front=fade(l.dx*loc.dx+l.dz*loc.dz,.04*loc.moved,.3*loc.moved)
    l.turn=facing-yaw-toeYaw;l.release=0
    l.on=true
  }else{
    l.on=false
    l.release=loc.ground>.97&&loc.valid&&run>.12&&st.dodge<.1&&st.melee<.1&&st.gather<.02&&st.skate<.02?(l.release??1)+loc.dt*9.5:1
  }
  // Carry the last world-space correction through the first 105 ms of swing.
  if(l.release<1){
    const mismatch=hypot(l.dx,l.dz)
    const ease=lerp((1-l.release)**1.39,1-fade(l.release,.09,1),l.front)
    const keep=ease*(1-(.1-.03*l.front)*fade(mismatch,.16,.655))
    x+=keep*(l.dx*c-l.dz*r);z+=keep*(l.dx*r+l.dz*c)
    toeYaw+=keep*l.turn
  }
  l.step=step
  const ankle=.141*sin(footRoll)+heel*(1-cos(footRoll))
  x+=ankle*sin(toeYaw)-pivot.position.x
  z+=ankle*cos(toeYaw)-pivot.position.z
  const y=hip.rotation.y+swingAngle
  const rim=s*.093*cos(hip.rotation.z)
  x-=rim*cos(y)
  z+=rim*sin(y)
  const turn=toeYaw-y
  let across=x*cos(toeYaw)-z*sin(toeYaw)
  let along=x*sin(toeYaw)+z*cos(toeYaw)
  const drop=max(.028,pivot.position.y+s*.093*sin(hip.rotation.z)-height)
  // Ease full extension on swing and in a rapid cut. In a straight
  // run the support leg still uses the exact contact target.
  const length=hypot(drop,across,along)
  const reserve=max(contact?0:.046*fade(t,0,.031)*(1-fade(t,.953,1)),.038*loc.plantCut)
  const limit=.8959-reserve
  const reach=length<=limit||reserve===0?clamp(length,.048,.8959):
    limit+reserve*(1-Math.exp(-(length-limit)/reserve))
  // At the reach limit, give up horizontal extension before lifting a
  // loaded boot. The two rigid links still solve to the same knee angle.
  if(l.on&&reach<length&&drop<reach){
    const ratio=Math.sqrt((reach*reach-drop*drop)/(length*length-drop*drop))
    across*=ratio;along*=ratio
  }
  let bend=acos(clamp((reach*reach-.451**2-.445**2)/(.902*.445),-1,1))
  // Absorb a sudden release over the first part of the free swing.
  // Limit flexion only while unloaded. Preserve the sole height as the
  // two rigid links extend the trailing foot behind the hip.
  if(!contact&&loc.ground>.98&&run>.6&&loc.valid&&l.flex!==undefined&&
     loc.plantCut>.08&&l.release<1&&t<.21){
    const target=min(bend,l.flex+loc.dt*29)
    if(target<bend){
      const offset2=.451**2+.445**2+.902*.445*cos(target)-drop*drop
      const horizontal=hypot(across,along)
      if(horizontal>.001&&offset2>0){
        const span=min(horizontal+min(.044,2.45*loc.dt),Math.sqrt(offset2))
        const scale=span/horizontal
        across*=scale;along*=scale
        bend=acos(clamp((span*span+drop*drop-.451**2-.445**2)/(.902*.445),-1,1))
      }
    }
  }
  l.flex=bend
  const upper=atan2(-along,hypot(across,drop))+atan2(.445*sin(bend),.451+.445*cos(bend))
  const pitch=atan2(across,drop)
  let hipX=upper,hipZ=pitch,hipY=turn,kneeX=-bend,ankleX=footRoll-upper+bend
  if(s===1&&st.kick>0){
    // Lead knee chambers first, the shin snaps open on the strike beat.
    hipX=lerp(hipX,1.29+.48*st.strike,st.kick)
    hipZ=lerp(hipZ,.077-.1*st.strike,st.kick)
    hipY=lerp(hipY,.08,st.kick)
    kneeX=lerp(kneeX,-2.08+1.961*st.strike,st.kick)
    ankleX=lerp(ankleX,-.22+.33*st.strike,st.kick)
  }
  if(st.ko>.04){
    const slump=st.ko
    hipX=lerp(hipX,.61+s*.21,slump)
    hipZ=lerp(hipZ,s*.19,slump)
    kneeX=lerp(kneeX,-.52-s*.2,slump)
    ankleX=lerp(ankleX,-.18,slump)
  }
  // A flying kick leads with the heel while the trailing leg keeps balance.
  // The supporting leg uses the normal flight pose, with no foot plant.
  const blendAir=air.weight*(1-(s===1?st.kick:0))
  thigh.rotation.set(lerp(hipX,air.hip,blendAir),hipY*(1-air.weight),lerp(hipZ,air.spread,blendAir),'YZX')
  if(hip.rotation.z)thigh.quaternion.premultiply(loc.unroll)
  knee.rotation.set(lerp(kneeX,air.knee,blendAir),0,0)
  // Cancel the knee rotation BEFORE the lateral thigh angle so the toe
  // stays nailed to a single world point even on a diagonal stride.
  const rollCorrection=footRoll*(1-air.weight)*(1-st.kick)*(1-st.ko)
  boot.rotation.set(lerp(ankleX,air.ankle,blendAir)-rollCorrection,0,-pitch*(1-air.weight),'XZY')
  if(rollCorrection)boot.rotateX(rollCorrection)
}

function moments(state,guard,landing,hand){
  const p=clamp(state.phase||0,0,1), a=state.action||'idle'
  const gate=(name,start,full,hold,end)=>a===name?bell(p,start,full,hold,end):0
  const isStrike=a==='punch'||a==='cross'||a==='uppercut'||a==='kick'
  const strikingSide=a==='cross'?-1:1
  const melee=isStrike?bell(p,0,.19,.64,.97):0
  const coil=isStrike?bell(p,0,.17,.22,.435):0
  const strike=isStrike?bell(p,.217,.472,.522,.812):0
  const kick=gate('kick',.025,.245,.663,.944)
  const uppercut=gate('uppercut',.01,.167,.674,.943)
  const hurt=gate('hurt',-.02,.13,.24,.92)
  const block=a==='block'?fade(p,-.02,.191):0
  const parry=gate('parry',-.01,.19,.42,.865)
  const dodge=gate('dodge',-.02,.22,.58,.98)
  const chest=gate('chest',0,.318,.779,1)
  const load=gate('chest',0,.212,.274,.43)
  const beam=a==='beam'?fade(p,0,.142):0
  const salvo=gate('salvo',0,.225,.745,1)
  const burn=gate('flame',-.08,.118,.838,1.035)
  const shock=gate('shock',0,.174,.47,.984)
  const fracture=gate('fracture',.01,.262,.63,.94)
  const pulse=gate('pulse',-.086,.108,.27,.87)
  const ko=a==='ko'?fade(p,.048,.783):0
  const slam=gate('slam',-.06,.156,.391,.977)
  const grab=gate('lift',-.05,.218,.268,.811)
  const toss=gate('throw',.177,.465,.52,.971)
  // The thorax leads the palms. The load leaves at .46, with the
  // elbows still extending. The legs catch up after the release.
  const loadBack=gate('airdrop',0,.198,.22,.435)
  const driveDown=gate('airdrop',.215,.532,.554,.821)
  const fan=gate('airdrop',.487,.71,.744,.988)
  const carry=a==='carry'?1:a==='lift'?fade(p,.281,.962):
    a==='throw'?1-fade(p,.191,.436):a==='airdrop'?1-fade(p,.302,.52):0
  return {a,p,grab,toss,carry,loadBack,driveDown,fan,melee,coil,strike,kick,uppercut,strikingSide,hurt,block,parry,dodge,chest,load,beam,
    salvo,burn,shock,fracture,pulse,ko,slam,guard,landing,hand}
}

function arms(leg,i,act,loc,pose){
  const {s,arm,elbow,wrist}=leg
  const {show,walk,grounded,hover,prone,boost,tuck,bank,stop,strafe,launch,turn,drift,dive,fall,wave,tilt,heading,aim,fire}=pose
  const {sprint,reverse,step}=loc
  const {burn,fracture,pulse,ko,guard,landing,hand}=act
  const {clip}=pose
  const side=s*strafe
  // Apex of the arm swing trails the opposite knee. The elbow closes
  // before the fist rises and opens as the shoulder drives backwards.
  const drive=-cos(TAU*(step+.066))*(1-1.51*reverse)
  const bend=-cos(TAU*(step+.128))
  let x=lerp(-.188,-.072+drive*(.788+.135*sprint),walk)
  let y=lerp(.033,.21+.158*drive,walk)*s
  let z=lerp(.136,.117-.043*drive,walk)*s
  let e=lerp(.296,1.445+.247*bend+.083*sprint,walk)
  let wx=-.137-.067*walk,wy=s*(1.585-.219*walk),wz=0
  let grip=.532+.41*walk
  function poseArm(alpha,ax,ay,az,b,handX,handY,handZ,closed){
    x=lerp(x,ax,alpha); y=lerp(y,ay,alpha); z=lerp(z,az,alpha)
    e=lerp(e,b,alpha); wx=lerp(wx,handX,alpha);wy=lerp(wy,handY,alpha);wz=lerp(wz,handZ,alpha);grip=lerp(grip,closed,alpha)
  }
  const flare=Math.min(1,stop+drift)
  const fin=max(0,bank*s),angle=sin(pose.time*3.1+s)
  const wing=lerp(.312+.063*angle+.21*abs(strafe),.628-.127*boost+.33*fin,prone)+
    .756*flare+.19*launch+.12*abs(turn)-.12*dive+.122*side
  poseArm(1-grounded,-.296-.205*prone+.652*flare-.198*launch+.077*wave+.19*side,
    s*(.075-.278*flare)+bank*.244,s*wing,
    .367-.172*prone+.328*flare+.18*launch+.088*wave+.103*side,
    -1.305+.43*flare+.04*angle,s*(.184+.11*fin),s*(.12+.071*wave),.143+.264*boost)
  poseArm(pose.float,-.681+.036*wave,.015*s,s*(.109+.017*angle)+.19,
    .439+.064*angle,-1.38,s*.474,.477*s,.053)
  // Lay the outer arm into the turn. Counter-steer through the elbow
  // before the hips catch up, independently of the camera's roll.
  const inside=s*pose.slip
  poseArm(pose.carve,-.317-.066*inside,.016*s,s*(1.02-.11*inside+.031*wave),
    .287+.146*inside,-1.34+.174*inside,s*.18,.12*s,.127)
  poseArm(pose.spread,-1.017-.041*s,.078*s,s*(.512+.068*s),
    .214+.11*s,-1.51,s*.213,.087*s,.036)
  poseArm(pose.catchAir,-.411+.057*s,-.172*s,s*(.915+.033*s+.019*wave),
    .754-.109*s,-.617,s*1.92,s*.25,.015)
  poseArm(pose.lower,-.354-.098*s,.012*s,s*(.53-.058*s+.054*angle),
    .468+.095*s,-1.22,s*.321,s*.088,.059)
  // Brace the right shoulder and fold the forearms across the chest
  // just before a high speed impact. Keep one elbow clear of the visor.
  poseArm(pose.breach,1.22+.26*s,.47*s,s*(.235-.144*s),1.58-.18*s,-.16,1.24*s,.19*s,1)
  // On the launch straight the swing settles into an elbow-led sweep.
  // Palms turn outwards before the boots fire, then swing back at lift-off.
  const loading=pose.windup
  const front=s===act.skateSide
  poseArm(pose.prep,-.59+.138*s,.12*s,s*(.634+.048*s),.27,-1.23,s*.659,-.09*s,.16)
  poseArm(act.skate,front?.132:-.74,.23*s,s*(front?.68:.49),front?.965:.66,
    front?-.63:-1.012,s*(front?1.13:.77),s*.26,.222)
  poseArm(act.gather,.547+.49*act.fold,.233*s,s*(.583-.305*act.fold+.096*s),
    1.423+.324*act.fold+.104*s,-.257,1.43*s,-.226*s,.845)
  poseArm(pose.ready,-.754+.025*wave,.04*s,.317*s-.009*loc.set,.423+.026*wave,-.669,s*3.102,.034*s,.72)
  poseArm(loading,-.781+.027*drive,.508*s,s*(.325-.011*drive),1.207-.016*drive,-.872,s*3.114,.031*s,.802)
  // The last bound is asymmetric. The leading knee tucks under the
  // centreline as the opposite elbow drops and the right forearm folds.
  const sweep=loading*loc.bound
  x+=sweep*(-.019-.065*s)
  y+=sweep*(.094-.031*s)
  z+=sweep*(.066+.048*s)
  e+=sweep*(.183+.19*s)
  wx+=sweep*(.182+.16*s)
  wy+=sweep*(.012-.038*s)
  poseArm(pose.stopRun,-.43+s*.24,.079*s,s*(.42+.18*s),.773+.22*s,-.351,s*1.133,0,.49)
  poseArm(pose.flare,-.56,.14*s,s*.92,.28,-1.03,1.175*s,.08*s,.16)
  poseArm(landing,-.31+.46*s,.205*s,s*(.53-.25*s),.49-.31*s,-.257,.22*s,0,.71)
  poseArm(fall,-.34+.16*s,.06*s,s*(1.211+wave*.107),.366+.167*s,-.62,.49*s,.32*s,.29)
  // As the main plume takes over, let the elbows unfold before the
  // shoulder sweep. Bring both palms in once the torso is horizontal.
  const cradle=fade(pose.opening,.77,.95)*(1-aim)*(1-fire)
  poseArm(cradle,-.602,.191*s,.438*s,.753,-1.30,s*.34,.08*s,.172)
  const exit=(1-cradle)*max(pose.opening,pose.glideWing*.91)*prone*(1-aim)*(1-fire)*(1-stop)*(1-drift)
  poseArm(exit,-.11+.087*wave,.17*s,s*1.73,.135,-1.23,s*.28,s*.038,.13)
  poseArm(tuck,.42,.11*s,.14*s,1.795,-.21,1.6*s,.14*s,.994)
  poseArm(show,-.278+.059*s+.014*wave,.422*s,s*(.196+.016*s+.007*wave),.447-.04*s,-.09,s*(1.865+.06*wave),0,.968)
  poseArm(guard*(1-.42*walk),.572+.175*s+.047*wave,s*.292,s*.157,2.067-.071*s,-.085,s*1.32,-.13*s,.942)
  // The authored pose drives all upper-body channels. Camera-space pitch
  // and yaw are applied only to the emitting arm(s), after sampling.
  const slot=i?clip.right:clip.left,airSlot=i?6:16
  const air=clip.flight,w=clip.wing
  x+=w*air[airSlot]
  y+=s*w*air[airSlot+1]
  z+=s*w*air[airSlot+2]
  e+=w*air[airSlot+3]
  const single=clip.name==='pulse'||clip.name==='orb'
  const emitter=clip.ranged&&(!single||i===hand)
  const alternate=act.a==='pulse'&&!pose.special?fire*(i===hand?.402:fade(act.p,.43,.815)):0
  const charge=clip.name==='rotary'?0:max(burn,fracture,aim,act.beam,
    act.a==='idle'&&!pose.special?fire:0,i===hand||clip.name==='twin'?pulse:0,alternate)
  const shooting=leg.shot=pose.snap?charge:decay(leg.shot||0,charge,charge>leg.shot?58:21,pose.dt)
  if(clip.weight){
    const row=clip.pose
    const singleSupport=single&&!emitter
    const blend=emitter?max(shooting,clip.weight):singleSupport?clip.weight*.58:clip.weight
    const jab=(clip.name==='punch'||clip.name==='cross'||clip.name==='uppercut')&&slot===6
    // In a dive or a fast intercept, keep the line of a strike in front of
    // the helmet. The acceleration lean belongs to the torso, not the target.
    const reach=emitter?pose.pitch-tilt:jab?act.strike*prone*(pose.pitch-tilt):-tilt*clip.carry
    const yaw=emitter?-heading:jab?-heading*act.strike:0
    poseArm(blend,row[slot]+reach,s*row[slot+1]+yaw,s*row[slot+2],
      row[slot+3],row[slot+4],s*row[slot+5],s*row[slot+6],row[slot+7])
  }
  // An alternating pair begins priming the free palm while the first is
  // still recovering. Preserve its reticle line until its own clip starts.
  if(shooting>.001&&!emitter){
    const prime=shooting*(clip.ranged?1:1-clip.weight)
    poseArm(prime,1.505+pose.pitch-tilt,-heading+s*.128,s*.04,.145,-1.632,.017*s,2.93*s,.068)
  }
  poseArm(act.springLoad,-.562-.26*s,.147*s,.45*s,1.097+.281*s,-.165,1.36*s,.12*s,.704)
  poseArm(act.springAir,.175+1.016*s,.102*s,s*(.751-.108*s),.453-.299*s,-1.03,.62*s,.026*s,.092)
  if(s===1)poseArm(act.plant,.961,.09*s,.237,.241,-.2,1.51,-.034,.97)
  else poseArm(act.plant,-.318,-.116,-.52,1.053,-.16,-1.12,-.092,.94)
  poseArm(pose.fit,-.087,.021*s,s*.581,.2,-.26,s*1.52,0,.208)
  poseArm(pose.airReturn,-.374,.087*s,s*.872,.51,-1.05,s*.253,.024*s,.25)
  poseArm(ko,-.195+.09*s,.11*s,s*.657,.36,-.179,s*.58,0,.285)
  arm.rotation.set(x,y,z,'YXZ')
  elbow.rotation.set(e,0,.117*s*pose.float+1.267*s*pose.catchAir-.174*s*loc.set+.153*s*pose.windup+sweep*(-.028+.032*s))
  wrist.rotation.set(wx,wy,wz,'XYZ')
  // The right glove seats into its cuff as the knuckles take the landing.
  if(s===1)wrist.position.y=-.287+.0075*act.plant
  leg.flex(grip)

}

export function makeMotion(rig){
  const {root,hip,pivot,head,spine,limbs}=rig
  const clips=makeMotionLayers()
  const continuity=limbs.map(()=>({arm:new Quaternion(),elbow:new Quaternion(),wrist:new Quaternion()}))
  let releaseTime=0
  const previous=new Vector3()
  const spin=new Quaternion(),line=new Vector3(),axis=new Quaternion()
  const reachAxis=new Quaternion(),sightAxis=new Quaternion()
  const palmForward=new Vector3(),spanAxis=new Vector3(),toward=new Vector3()
  const pullDir=new Vector3(0,-1,0),pullRotation=new Quaternion()
  let pull=0
  // Flight load follows actual airspeed. The pelvis recoils first, then
  // the shoulders and boots catch up. Times are seconds, independent of FPS.
  let airspeed=0,responseLoad=0,trail=0,turnLag=0,drive=0,flareBack=0
  let follow=0,loaded=0,leanInto=0,trimHands=0,trimSoles=0
  const toFrame=new Quaternion(),vector=new Vector3()
  function direct(joint,parent,upper,lower,hand,pitch,roll,weight){
    // The acceleration vector is defined in the pivot frame. Transform the
    // normal into the distal joint's frame after the individual suit pass.
    // The shortest swing leaves the glove's pronation / ankle yaw intact.
    toFrame.multiplyQuaternions(parent.quaternion,upper.quaternion).multiply(lower.quaternion).invert()
    vector.set(sin(roll),-cos(pitch)*cos(roll),-sin(pitch)*cos(roll)).applyQuaternion(toFrame)
    palmForward.set(0,hand?0:-1,hand?-1:0).applyQuaternion(joint.quaternion)
    spin.setFromUnitVectors(palmForward,vector).multiply(joint.quaternion)
    joint.quaternion.slerp(spin,weight)
  }
  let aimRoll=0,travelYaw=0,palmAim=0
  for(const l of limbs)l.lock={on:false}
  let phase=0,paceSpeed=0,prone=0,flying=0,boost=0,strafe=0,vertical=0,brake=0,lastFly=0
  let run=0,side=0,ahead=1,drift=0,dive=0,launch=0,landing=0,accelerate=0
  let cutX=0,cutZ=0,stopping=0,plantCut=0,cut=0,priorSpeed=0,priorHeading=0
  let sprint=0,guard=0,bank=0,fall=0,heading=0,show=0,wasMenu=true
  const unroll=new Quaternion(),outward=new Vector3(0,0,1)
  let bounding=false,bound=0,boundTime=0
  let thrust=0,jetGain=0,jetPitch=0,handPitch=0
  function pose(dt,state,suit){
    const {time:t=0,speed=0,fly=0,aim=0,fire=0,pitch=0,turn=0,vy=0}=state
    const action=state.action||'idle',statue=!!state.statue,menu=!!state.showcase
    const stable=state.grounded??!fly
    const attached=state.tetherTarget&&action==='idle'&&!aim&&!fire
    pull=menu?0:decay(pull,+!!attached,attached?23:16,dt)
    const heavy=+(suit===2),sport=+(suit===1)
    const snap=menu||wasMenu
    wasMenu=menu
    const damping=(value,target,k)=>snap?target:decay(value,target,k,dt)
    show=menu?1:0
    const transport=state.transport
    if(transport&&(transport.x||transport.z)){
      previous.add(transport)
      for(const {lock} of limbs)if(lock.on){lock.x+=transport.x;lock.z+=transport.z}
    }
    const dx=root.position.x-previous.x,dz=root.position.z-previous.z
    previous.copy(root.position)
    const moved=hypot(dx,dz),valid=moved>.000001&&moved<1.6&&!snap
    const velocity=valid?moved/max(.0001,dt):0
    // Centripetal lean follows the travelled arc, independently of camera yaw.
    const facing=valid?atan2(dx,-dz):priorHeading
    const change=atan2(sin(facing-priorHeading),cos(facing-priorHeading))
    const steady=valid&&stable&&priorSpeed>2&&!snap
    const bendIn=steady?clamp(change*min(priorSpeed,velocity)/max(.001,dt)/36,-1,1):0
    cut=damping(cut,bendIn,abs(bendIn)>abs(cut)?14:8)
    const halt=stable&&!menu?clamp((priorSpeed-velocity)/max(.001,dt)/64,0,1)*fade(priorSpeed,1.5,6.6):0
    stopping=damping(stopping,halt,halt>stopping?36:8)
    priorSpeed=snap||!stable?0:velocity;priorHeading=facing
    const intensity=stable&&!menu?fade(velocity,.085,3.8):0
    if(snap){phase=0;side=0;ahead=1;launch=0;landing=0;accelerate=0}
    // Begin a runway sprint by pushing off the loaded leg.
    if(stable&&!menu&&state.ready>.99&&velocity<.02&&run<.005)phase=.582
    const preRun=run
    run=damping(run,intensity,intensity>run?9+8*fade(run,.01,.42):16)
    accelerate=damping(accelerate,clamp((run-preRun)/max(.001,dt)*.3,0,1),12)
    sprint=damping(sprint,max(+state.sprint||0,fade(velocity,7.2,12.4))*intensity,12)
    // Ease stride length separately from travelling distance. The phase
    // freezes on obstruction while the lifted heel settles back to the road.
    const targetSpeed=clamp(velocity,.5,14)
    paceSpeed=damping(paceSpeed,targetSpeed,velocity>paceSpeed?36:14)
    const rate=1.335+0.072*paceSpeed
    const pace=max(.815,paceSpeed/rate)
    const assisting=(state.runwayBound||0)>.08&&stable&&valid&&ahead>.86&&action==='idle'
    if(!assisting)bounding=false
    if(valid&&stable){
      const theta=root.rotation.y,c=cos(theta),s=sin(theta)
      const response=7+17*fade(velocity,1,7)
      side=damping(side,(dx*c-dz*s)/moved,response)
      ahead=damping(ahead,-(dx*s+dz*c)/moved,response)
      // Wait until the left toe has released. Delay the next contact
      // until the pilot aborts the launch or transitions to flight.
      const advance=Math.min(.198,moved/pace)
      if(assisting&&phase<=.725&&phase+advance>=.725)bounding=true
      phase=bounding?.725:(phase+advance)%1
    }
    if(snap||!bounding&&bound<.002)boundTime=bound=0
    else if(bounding){
      boundTime+=dt
      bound=fade(boundTime,0,.254)
    }else{
      bound=damping(bound,0,fly?12:19)
      if(stable&&(phase<.725||phase>.96))boundTime=bound=0
    }
    const extend=fade(boundTime,.06,1.31)
    const reverse=fade(-ahead,.05,.79)
    const cycle=min(.442,(.854+0.012*sprint-0.324*reverse)/pace)
    const span=pace*cycle
    if(fly>.5&&lastFly<=.5&&!snap&&action!=='carry')launch=1
    if(stable&&!lastFly&&fall>.2&&vy>=0)landing=max(landing,.38)
    if(stable&&lastFly>.5&&!snap)landing=.642
    lastFly=fly
    landing=snap?0:max(landing*Math.exp(-dt*6.2),state.land||0)*(1-fly)
    launch*=Math.exp(-dt*5.2)*fly
    const airborne=fly&&!statue
    flying=damping(flying,+airborne,fly?12:26)
    fall=damping(fall,!stable&&!fly&&!menu?1:0,stable?24:7)
    boost=damping(boost,(state.boost||0)*fly,11)
    drift=damping(drift,clamp(state.drift||0,0,1)*fly,13)
    dive=damping(dive,clamp(state.dive||0,0,1)*fly,11)
    strafe=damping(strafe,state.strafe||0,11)
    vertical=damping(vertical,state.vertical||0,12)
    brake=damping(brake,(state.brake||0)*fly,13)
    bank=damping(bank,state.bank||0,14)
    guard=damping(guard,(state.stance||0)*(1-.48*flying),11)
    const plant=clamp(state.kneel||0,0,1)*(1-show)*(1-fly)
    const flare=clamp(state.flare||0,0,1)*fly*(1-show)
    const softLand=landing*(1-plant)
    const act=moments(state,guard,softLand,state.hand??0)
    // Landing with horizontal momentum and rolling out of melee use
    // different foot targets. Keep the two planted feet in the leg solve.
    const skate=act.skate=clamp(state.skate||0,0,1)*(1-fly)*(1-show)*(1-plant)
    const skateSide=act.skateSide=state.skateSide||1
    const prep=clamp(state.skatePrep||0,0,1)*fly
    const q=action==='backroll'?clamp(state.phase,0,1):0
    const gather=act.gather=bell(q,0,.135,.814,1)
    const fold=act.fold=bell(q,.097,.287,.625,.87)
    const spinBack=TAU*fade(q,.108,.881)
    const vault=state.spring||0
    const rebound=action==='somersault'
    const springLoad=act.springLoad=rebound?0:bell(vault,0,.112,.135,.224)
    const springAir=act.springAir=bell(vault,.145,.284,.638,.917)
    const springFoot=vault>0&&!rebound?1-fade(vault,.137,.24):0
    const solar=action==='sweep'?act.p:0
    const rotor=act.rotor=bell(solar,0,.098,.886,1)
    const spreadArms=act.spreadArms=bell(solar,.127,.234,.863,.968)
    const turnCycle=fade(solar,.235,.862)
    const sweepLoad=rotor*(1-spreadArms)*(1-fade(solar,.18,.4))
    const squat=max(gather,skate,rotor,springLoad)
    act.plant=plant
    const {melee,kick,strike,coil,uppercut,strikingSide,chest,load,salvo,shock,
      fracture,dodge,block,parry,hurt,ko,slam,grab,carry,toss,loadBack,driveDown,fan}=act
    const airWind=state.airWind||0,airDrive=state.airDrive||0,airReturn=state.airReturn||0
    const fit=state.assembly>=0?bell(state.assembly,0,.37,1.51,2.1):0
    const dodgeSide=state.dodgeSide||1
    const cork=state.cork||0,circuit=state.loop||0,kickOut=state.wallKick||0
    const rollAngle=cork+(state.roll||0),flipAngle=state.flip||0
    const tuck=sin(flipAngle*.5)**2,spiral=sin(rollAngle*.5)**2
    const deploying=max(aim,fire,rotor,chest,carry,grab,act.burn,salvo,melee,driveDown,fan)
    const breach=(state.breach||0)*fly*(1-deploying)*(1-tuck)*(1-spiral)*(1-show)
    const free=fly*(1-deploying)*(1-show)*(1-plant)*(1-tuck)*(1-spiral)*(1-breach)*(1-dive)
    const carve=(state.carve||0)*free,slip=(state.slip||0)*free
    const age=state.brakeAge??3,arrest=(state.arrest||0)*free
    const spread=bell(age,0,.142,.298,.492)*arrest
    const catchAir=bell(age,.239,.49,.695,1.094)*arrest
    const lower=bell(age,.704,.982,1.026,1.484)*arrest
    const raise=bell(age,.188,.502,.748,1.219)*arrest
    const stop=max(brake*(1-breach),drift*.86)*(1-deploying)*(1-show)*(1-plant)*(1-carve)*(1-arrest)
    const airPath=state.pathYaw!==undefined
    const cruise=airPath?fade(speed,3.8,13.8):fade(speed,4,30)
    const ranged=state.pathPitch!==undefined?max(aim,fire,act.beam,act.burn):0
    const pivotBusy=max(0,deploying-ranged)
    const streamlining=cruise*(1-prep)*fly*(1-flare)*(1-(airPath?.21:.878)*pivotBusy)*(1-.914*stop)*(1-show)*(1-abs(kickOut)*.94)
    // Energy fades faster than the rotation of the torso. Hold the
    // horizontal pose while the hands swing up past the shoulder line.
    const carryThrough=(1-fade(age,.198,.427))*arrest
    // Pitch into the climb when the thrust takes over. Keep the first
    // few frames upright while the feet are separating from the track.
    const tipIn=fade(state.ignition||0,.25,.58)*fly*fade(speed,8,26)*(1-tuck)*(1-stop)
    const lastProne=prone
    prone=damping(prone,max(tipIn,spiral,streamlining,carryThrough,carve*.984)*(1-dive),tipIn>.1?17:arrest>.24?21:stop>.1?14:airPath?17:8.5)
    // A vertical descent turns through nearly twice the arc of a level
    // departure. Cap entry only, leaving the landing flare responsive.
    if(state.pathPitch<-.9&&!snap)prone=min(prone,lastProne+4.4*dt)
    prone*=1-.88*fade(prep,.22,.93)
    if(circuit||cork)prone=max(prone,fade(abs(circuit||cork),0,.49))
    if(fly&&airPath&&!snap&&!kickOut&&!rollAngle&&!circuit&&!flipAngle&&deploying<.001&&dive<.001){
      // A hard tap on boost can take us through the whole hover band in
      // one tick. Give the weight transfer a few frames at any refresh rate.
      prone=clamp(prone,lastProne-6.1*dt,lastProne+5.25*dt)
    }
    const hover=flying*(1-prone)
    const speedDelta=snap||!fly?0:clamp((speed-airspeed)/max(.001,dt)/172,-1,1)
    airspeed=speed
    responseLoad=damping(responseLoad,speedDelta,16)
    trail=damping(trail,responseLoad,6.6)
    turnLag=damping(turnLag,bank,5.5)
    const freePose=free*(1-flare)*(1-prep)*(1-pull)*(1-spread)*(1-catchAir)*
      (1-min(1,abs(kickOut)))*(1-clamp(state.launchChase||0,0,1))
    drive=damping(drive,freePose*prone,12)*fly
    follow=clamp(drive,0,1)*freePose*(1-stop)*(1-arrest)
    loaded=clamp(max(0,responseLoad)*.77+max(0,trail)*.45+(state.surge||0)*.32,0,1)*freePose
    flareBack=clamp(-trail*.79-responseLoad*.39,0,1)*freePose
    leanInto=clamp((bank-turnLag)*1.71+bank*.44,-1,1)*follow
    const liftOff=launch*freePose
    const stabilise=fly*(1-show)*(1-fit)*(1-prep)*(1-plant)*(1-flare)*(1-dive)*
      (1-tuck)*(1-spiral)*(1-(state.liftBurst||0))*(1-springFoot)
    trimHands=stabilise*(1-deploying)*(1-catchAir)*(1-breach)*(1-abs(kickOut))*(1-pull)
    trimSoles=stabilise*(1-melee)*(1-airDrive)*(1-springAir)*(1-abs(kickOut))*(1-rotor)
    const float=hover*free*(1-raise)*(1-launch)*(1-flare)*(1-fit)*(1-stop)*(1-fade(speed,1,13))*(1-abs(strafe))
    const restTrim=suit===0?float:0
    const grounded=1-(1-springFoot)*clamp(flying+fall,0,1)*(1-plant)*(1-fade(skate,0,.33))
    const walk=run*grounded*(1-ko)*(1-squat)
    const speedPulse=sin(t*2.15),breathe=sin(t*2.816+.24)
    const trim=hover*sin(3.13*t)*(1-plant)
    const clip=clips.update(dt,state,suit,act,snap,freePose*(1-stop)*(1-arrest)*(1-launch),prone,
      menu||statue||fit>.001||plant>.9)
    const transitioning=clip.name==='beam'||clip.name==='pulse'||clip.name==='twin'||
      clip.name==='orb'||clip.name==='rotary'||clip.name==='flame'||clip.name==='block'
    releaseTime=transitioning&&clip.weight>.001?.18:Math.max(0,releaseTime-dt)
    if(snap||plant||fit||rotor||tuck||springAir||act.carry)releaseTime=0
    const pump=cos(TAU*(phase+.11))*walk
    const compress=cos(2*TAU*(phase-cycle*.42))*walk
    const weightShift=cos(TAU*(phase-cycle*.44))*walk
    heading=damping(heading,-side*(1-2*reverse)*1.28*walk*(1-.475*deploying),16)
    const flightPitch=state.pathPitch??pitch
    const lean=(.144*prep+.012*float+.154*raise-.094*lower-.033*carve+.148*loadBack-.485*driveDown+.092*fan+.109*airWind-.472*airDrive+.223*airReturn+lerp(prone*(-1.511+flightPitch)-.058*hover+.41*stop-.14*launch,-3.067,dive))*(1-squat)
    const roll=(-.068*leanInto-.081*float+.568*slip+.054*raise-.37*breach+bank*(.43+.58*prone)*flying*(1-.81*carve)-.12*strafe*hover+.022*trim)*(1-plant)
    const yawSlip=-.65*drift*(strafe<0?-1:1)*(1-carve)
    const brace=max(guard,block,parry)*(1-carry)
    const stopRun=stopping*grounded*(1-deploying)*(1-guard)
    const imbalance=fade(1-hypot(side,ahead),.035,.432)*walk
    plantCut=damping(plantCut,imbalance,imbalance>plantCut?24:4.7)
    // Shift the pelvis towards the last lane during a sharp reversal.
    // If a planted foot is already ahead of us, the body can travel to
    // that support without an extra lean. All offsets are in root space.
    const cx=cos(root.rotation.y),sx=sin(root.rotation.y)
    let pressure=walk
    if(valid)for(const {lock} of limbs)if(lock.on){
      const offset=dx*(lock.x-root.position.x)+dz*(lock.z-root.position.z)
      pressure*=1-fade(offset,.04*moved,.4*moved)
    }
    const stoppingX=valid&&stable?clamp(side-(dx*cx-dz*sx)/moved,-1,1)*pressure:0
    const stoppingZ=valid&&stable?clamp(-ahead-(dx*sx+dz*cx)/moved,-1,1)*pressure:0
    cutX=damping(cutX,stoppingX,abs(stoppingX)>abs(cutX)?22:5)
    cutZ=damping(cutZ,stoppingZ,abs(stoppingZ)>abs(cutZ)?22:5)
    const groundedY=1.021-.097*stopRun-.144*walk*plantCut-.0042*speedPulse-walk*(.09+.027*compress)-.038*accelerate
       -.068*brace*(1-walk)-.038*block-.117*dodge-.092*coil-.095*uppercut*coil
       -.046*load-.064*shock-.1*hurt-.257*max(landing,slam)-.295*grab
    // Keep a little compression from the final stride as the boots leave
    // the deck. Unload the hips over the first 120 ms of powered lift.
    const recoilLift=.062*fade(state.ignition||0,.812,1)
    const hanging=1.061+(.041*trim+.033*speedPulse*hover)*(1-.83*show*(state.inspection||0))+.065*launch-recoilLift
    const rest=(1-walk)*(1-brace)*(1-show)*(1-deploying)*grounded
    // Load the right leg and counter-lean before the first step. Let the
    // hands settle into this pose a little later than the pelvis.
    const set=clamp(state.ready||0,0,1)*rest*(1-plant)*(1-softLand)
    const weight=rest*sin(t*1.107)*.015+.019*set
    let height=lerp(lerp(groundedY,hanging,1-grounded),.514,plant)
    height=lerp(height,.637,skate)
    height=lerp(height,.688+.208*fold,gather)
    height=lerp(height,.671,springLoad)
    height=lerp(height,1.035+.356*(1-fly)*spreadArms+.038*sin(solar*12)-.067*sweepLoad,rotor)
    pivot.position.set(.24*cutX*walk+.021*weightShift+weight+.037*strafe*hover+.113*dodge*dodgeSide-.116*kick+.128*skate*skateSide+.061*fold,
       lerp(height,.219,ko),.24*cutZ*walk+.066*softLand-.029*walk-.061*strike+.032*coil-.053*toss+.02*plant)
    pivot.position.y-=clip.drop*(1-plant)*(1-squat)
    pivot.position.z+=clip.weight*clip.recoil*(.058+.042*fly)*(1-prone*.49)
    pivot.rotation.set(lean*(1-plant)+flipAngle+.049*show+ko*1.50,heading+yawSlip,roll,'ZXY')
    if(follow>.001&&abs(roll)>.001&&abs(flightPitch)>.001&&!circuit){
      // Carry the bank around the actual climb path. A fixed world roll
      // would swing the helmet off the path in a steep turn.
      line.set(0,-sin(flightPitch*follow),cos(flightPitch*follow))
      pivot.rotation.z=0
      pivot.quaternion.premultiply(spin.setFromAxisAngle(line,roll))
    }
    // The tilt follows a continuous world axis so Euler interpolation
    // cannot reverse the roll when the boots pass above the head.
    if(spinBack>0){
      // A curled pilot spins about the upper trunk. Counter the pelvis
      // excursion and leave space for the crown before opening the legs.
      pivot.position.y+=-.427*bell(q,.128,.31,.397,.551)+.171*bell(q,.437,.561,.613,.749)
      line.set(.996,.024,-.085).normalize()
      pivot.quaternion.premultiply(spin.setFromAxisAngle(line,spinBack))
    }
    if(Math.abs(slip)>.0001){
      // Rotate the femurs toward the previous path in world yaw, keeping
      // the face free to lead into the new path beneath the reticle.
      line.set(0,1,0)
      pivot.quaternion.premultiply(spin.setFromAxisAngle(line,-.327*slip))
    }
    if(circuit) pivot.rotation.x+=circuit
    if(kickOut){
      pivot.rotation.x+=.39*abs(kickOut)
      pivot.rotation.z+=.51*kickOut
    }
    if(rollAngle!==0){
      line.set(0,-sin(pitch),cos(pitch))
      pivot.quaternion.premultiply(spin.setFromAxisAngle(line,rollAngle))
    }
    // The flight vector carries the long axis of the suit. A bank about
    // that same axis presents the palms to the target, even flying astern.
    const yawWeight=prone*(1-pivotBusy)*(1-dive)*(1-tuck)*(1-stop)
    // A close-combat action can take over from a beam while flying
    // backwards. Unwind the previous heading over the shortest arc.
    const yawTarget=!circuit&&!cork&&!rollAngle&&!kickOut?(state.pathYaw||0)*yawWeight:0
    const turnTo=yawTarget-travelYaw
    travelYaw=snap||!fly?yawTarget:travelYaw+clamp(atan2(sin(turnTo),cos(turnTo)),-10*dt,10*dt)
    travelYaw=atan2(sin(travelYaw),cos(travelYaw))
    if(travelYaw)pivot.quaternion.premultiply(spin.setFromAxisAngle(line.set(0,1,0),travelYaw))
    const twistToAim=ranged>.24?-travelYaw:0
    const delta=twistToAim-aimRoll
    // Ease out of the shooting bank before the next free-flight pose.
    // Limit angular speed even when the reticle is 180° off the path.
    const twistStep=atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*13))
    aimRoll=!fly||snap?0:aimRoll+clamp(twistStep,-12*dt,12*dt)
    aimRoll=atan2(sin(aimRoll),cos(aimRoll))
    if(abs(aimRoll)>.0001)pivot.quaternion.multiply(spin.setFromAxisAngle(line.set(0,1,0),aimRoll))
    if(rotor){
      pivot.rotation.set(lerp(pivot.rotation.x,0,rotor),pivot.rotation.y*(1-rotor),
        lerp(pivot.rotation.z,0,rotor),'ZXY')
      pivot.quaternion.premultiply(spin.setFromAxisAngle(line.set(0,1,0),TAU*turnCycle))
    }
    hip.rotation.set(0,-.213*rotor+.121*pump+.036*trim-.054*show+clip.yaw*.291*melee+.064*set-.23*skateSide*skate,0)
    if(bound){
      hip.rotation.y+=bound*(.235+.092*extend)
      hip.rotation.z=bound*(.06+.039*extend)
      unroll.setFromAxisAngle(outward,-hip.rotation.z)
    }
    const windup=clamp(state.windup||0,0,1)*(1-.73*fly)*(1-deploying)*(1-tuck)*(1-guard)
    const ready=clamp(state.ready||0,0,1)*(1-deploying)*(1-guard)*grounded*(1-show)
    const runLean=-.38*windup-.053*ready+.319*stopRun+walk*(-.224-.135*sprint+.319*reverse-.029*compress)-.16*accelerate
    // Head leads the turn. The ribcage rides over the loaded hip and
    // eases back as the boot jets take over from the palms.
    hip.rotation.y+=.057*leanInto+.041*loaded
    const hunch=-.052*loaded+.083*flareBack-.116*raise+.096*carve-1.173*plant+(.27*flare+.046*hover+.066*prone+.009*speedPulse*(1-walk))*(1-plant)+runLean-.605*softLand
      -.117*airWind+.092*airDrive-.132*stop-.548*tuck-.076*brace
      +clip.tilt-.21*fall-.009*bound
    const shoulders=-.098*leanInto+.045*loaded-.072*float-.061*slip+.092*raise+.277*plant+.307*breach-(.196-.125*(state.windup||0))*pump*(1-.89*deploying)-.144*strafe*hover-.038*trim+
      (-.155+.459*(state.inspection||0))*show-.096*spiral-.455*heading+
      clip.yaw+.113*brace-.052*bound
    const shouldersZ=.082*leanInto+.142*slip-.052*set-.143*plant-.246*cut*walk+.023*trim+.34*weight-(.036+.066*windup)*weightShift+(.037-.025*(state.inspection||0))*show-.263*bank*walk+
      clip.roll+.099*bound
    spine.rotation.set(lerp(lerp(hunch,-.418,skate),-.524-.372*fold,gather),
       lerp(lerp(shoulders,.516*skateSide,skate),-.17,gather),shouldersZ+.224*skateSide*skate+.153*fold,'YXZ')
    // Resize only the shell, including detached assembly panels. A
    // non-uniform parent scale would stretch arms as the torso pitches.
    const build=.071*heavy-.031*sport
    const depth=1+.067*heavy+.005*breathe
    for(const child of spine.children)if(child.isMesh&&child.material===rig.plateMaterial)child.scale.set(1+build,1,depth)
    rig.chest.position.z=-.204*depth
    head.position.y=.612-.023*float
    head.position.z=-.022+.069*prone-.017*show
    const glance=sin(t*.72)*sin(t*.93)*.126*(1-walk)*(1-brace)*(1-deploying)
    const gaze=lerp(-.277*plant+.644*pitch*(1-flare)+.052*hover-.73*hunch+.039*compress-.14*stop,
      1.174,prone)
    head.rotation.set(gaze-.16*windup-.26*loadBack-.31*driveDown-.31*fan-.31*breach-.36*airDrive+.072*fit-.014*speedPulse-.261*tuck-(.045+.068*(state.inspection||0))*show+.125*hurt,
      clamp(-.009*float+.154*slip-shoulders*.78-.61*heading+.26*turn+glance*(1-.82*show)+show*(.049-.074*(state.inspection||0)),-.89,.89),-roll*.344-.57*shouldersZ)
    head.rotation.y+=.18*leanInto
    head.rotation.x+=.048*loaded-.056*flareBack
    head.rotation.x=lerp(lerp(head.rotation.x,.394,skate),.142-.596*fold,gather)
    head.rotation.y=lerp(head.rotation.y,-.442*skateSide,skate)
    spine.rotation.x=lerp(spine.rotation.x,-.759,springLoad)
    head.rotation.x=lerp(head.rotation.x,.557,springLoad)
    if(rotor){
      spine.rotation.set(lerp(spine.rotation.x,-.194*sweepLoad+.043*spreadArms,rotor),
        lerp(spine.rotation.y,.147*spreadArms-.05*sweepLoad,rotor),spine.rotation.z*(1-rotor),'YXZ')
      head.rotation.x=lerp(head.rotation.x,.08*sweepLoad-.082*spreadArms,rotor)
      head.rotation.y=lerp(head.rotation.y,.37*spreadArms*sin(turnCycle*Math.PI),rotor)
    }
    const lock=ranged*prone*(1-tuck)*(1-dive)*(1-spiral)
    // The palms also track a stationary or hovering reticle. The full
    // shoulder solve is reserved for a banked, prone pilot.
    palmAim=state.sightPitch!==undefined&&clip.ranged?max(lock,clip.weight):lock
    if(lock>.001){
      sightAxis.multiplyQuaternions(pivot.quaternion,spine.quaternion).invert()
      sightAxis.multiply(spin.setFromAxisAngle(line.set(1,0,0),state.sightPitch||0))
      line.set(0,0,-1).applyQuaternion(sightAxis)
      head.rotation.x=lerp(head.rotation.x,clamp(atan2(line.y,-line.z),-1.11,1.17),lock)
      head.rotation.y=lerp(head.rotation.y,clamp(-Math.asin(clamp(line.x,-1,1)),-.92,.92),lock)
    }
    const cutWeight=fade(walk,.1,.7)
    const loc={bound,extend,unroll,stopRun,cutX:cutX*cutWeight,cutZ:cutZ*cutWeight,dt,dx,dz,moved,plantCut,set,windup,run:walk,cycle,span,pace,sprint,swingAngle:heading,reverse,valid,ground:grounded,side,ahead}
    const p={dt,snap,show,clip,special:suit===26&&state.shotDelay!==undefined,glideWing:state.glideWing||0,opening:state.ignition||0,float,prep,slip,carve,spread,catchAir,lower,walk,grounded,windup,ready,breach,flare,stopRun,airReturn,airDrive,fit,hover,prone,boost,tuck,bank,stop,strafe,launch,turn,drift,dive,
      fall,time:t,tilt:lean+hunch,heading:heading+shoulders+yawSlip,aim,fire,pitch}
    for(let i=0;i<limbs.length;i++){
      const leg=limbs[i]
      const {s,guard:cap,blade,fin}=leg
      const wave=cos(t*2.9+s*1.1)
      loc.step=(phase+(s===1?0:.5))%1
      const raisedKnee=flare*(s===1?-.22:.63)+hover*((s===1?.37:.096)+.052*wave-.079*vertical+.126*strafe*s-show*((s===1?.325:.046)+.046*wave))
      const folded=prep*(.414+.267*s)-float*(.103+.072*s)+raise*(.238+.189*s)+spread*(.211+.05*s)+carve*(.061+.047*slip*s)
      const recovery=folded+fall*(.427+.201*s)+airWind*(.516+.286*s)+airReturn*(.176-.103*s)
        +loadBack*(.286+.176*s)+fan*(.234-.12*s)
      const flex=raisedKnee+recovery+stop*(.745+.28*s)+launch*(.52-.26*s)+.21*drift*s*(1-carve)
      solveLeg(leg,rig,act,loc,{
        hip:lerp(-driveDown*(.251+.155*s)-airDrive*(.242+.156*s)+.103*prone+flex+.049*trim-.082*dive,1.56-.14*s,tuck),
        knee:lerp(-.066-.118*prone-1.42*(raisedKnee+recovery)-.934*stop-.993*launch+.066*dive,-1.92+.19*s,tuck),
        spread:s*(.014+.003*hover+.017*prone+.146*stop+(.121-.12*s)*show-.063*dive+.184*fall+.197*airReturn)+.16*strafe+.164*drift*(1-carve)+.084*slip-.012*s*float-.012*float+s*(.117*raise-.022*spread),
        ankle:-.256*hover+.191*show-.193*prone+.21*stop-.216*fall,
        weight:1-grounded
      })
      // Raise the inside knee and stagger the feet as load builds.
      // Keep space between the boot shells in a hover and on boosted turns.
      const bendLoad=.144*leanInto*s+.124*loaded*(1+.58*s)+.101*flareBack*(1-.44*s)
      // Only free legs receive the offset. Ground contacts stay in IK.
      const drive=(1-grounded)*(1-tuck)*(clip.pose[(s===clip.side)?4:5]*clip.weight+clip.flight[i?4:5]*clip.wing)
      leg.thigh.rotation.x+=bendLoad+.146*liftOff*s+drive
      leg.knee.rotation.x-=1.22*bendLoad+.078*liftOff+1.32*drive
      leg.thigh.rotation.z+=s*((suit===20?.059:.023)*follow+.027*abs(leanInto)+.053*flareBack)
      // Knees pull to either side of the chest while the boots clear
      // the ground. Keep one shin slightly ahead through the rotation.
      if(fold>0){
        leg.thigh.rotation.x=lerp(leg.thigh.rotation.x,1.884+s*.135,fold)
        leg.thigh.rotation.z=lerp(leg.thigh.rotation.z,s*.268,fold)
        leg.thigh.rotation.y=lerp(leg.thigh.rotation.y,-s*.174,fold)
        leg.knee.rotation.x=lerp(leg.knee.rotation.x,-2.253+.155*s,fold)
        leg.boot.rotation.x=lerp(leg.boot.rotation.x,-.334,fold)
      }
      // In an airborne finisher the knee makes contact. The shin stays
      // folded until the heel comes forward to drive the disengagement.
      const impactKnee=state.kneeDrive?act.kick:rebound?1-fade(vault,.135,.32):0
      if(impactKnee&&s===1){
        leg.thigh.rotation.x=lerp(leg.thigh.rotation.x,1.81+.182*strike,impactKnee)
        leg.knee.rotation.x=lerp(leg.knee.rotation.x,-1.792+.302*strike,impactKnee)
        leg.thigh.rotation.z=lerp(leg.thigh.rotation.z,.174,impactKnee)
        leg.boot.rotation.x=lerp(leg.boot.rotation.x,-.31,impactKnee)
      }
      if(springAir){
        leg.thigh.rotation.x=lerp(leg.thigh.rotation.x,.447+.645*s+.397*tuck,springAir)
        leg.thigh.rotation.z=lerp(leg.thigh.rotation.z,s*.217,springAir)
        leg.knee.rotation.x=lerp(leg.knee.rotation.x,-.794-.427*s-.495*tuck,springAir)
        leg.boot.rotation.x=lerp(leg.boot.rotation.x,-.36,springAir)
      }
      if(rotor){
        const lift=s===1?1:.17
        leg.thigh.rotation.x=lerp(leg.thigh.rotation.x,.143+spreadArms*(.91*lift-.11),rotor)
        leg.thigh.rotation.y=lerp(leg.thigh.rotation.y,-s*.13,rotor)
        leg.thigh.rotation.z=lerp(leg.thigh.rotation.z,s*(.064+.079*spreadArms),rotor)
        leg.knee.rotation.x=lerp(leg.knee.rotation.x,-.298-(.29+lift*.62)*spreadArms,rotor)
        leg.boot.rotation.x=lerp(leg.boot.rotation.x,.14-.296*spreadArms,rotor)
      }
      p.wave=wave
      // Slide the collar along the rib cage, with the striking side
      // reaching forward and the opposite scapula retracting.
      const working=walk*(1-windup)*(1-ready)*(1-deploying)
      const swing=-cos(TAU*(loc.step+.066))*working
      const extension=(strikingSide===s?1:-.37)*strike*(1-kick)
      leg.arm.position.set(s*(.221*(1+build)+.02*show*(state.inspection||0)+(.009-.017*s)*windup-.031*ready-.042*float+.012*hover*(1-show)-.012*extension),
        .458+.039*float+.009*working+.01*swing+.016*extension+.016*ready+(.003-.014*s)*windup+.018*set*s,
        -.035*plant*s-.034*swing-.069*extension+(.001-.02*s)*windup+.02*coil*strikingSide*s)
      const slot=i?clip.right:clip.left,airSlot=i?6:16
      leg.arm.position.y+=clip.weight*clip.pose[slot+9]+clip.wing*clip.flight[airSlot+9]
      leg.arm.position.z+=.028*loaded-.032*leanInto*s-clip.weight*clip.pose[slot+8]-clip.wing*clip.flight[airSlot+8]
      leg.arm.position.x+=s*(suit===19?.046:.008)*follow
      if(bound){
        leg.arm.position.x+=(s*.035-.007)*windup*bound
        leg.arm.position.y+=(.006-.008*s)*windup*bound
        leg.arm.position.z+=(.022-.005*s)*windup*bound
      }
      arms(leg,i,act,loc,p)
      // Let the shoulders relax after the brake. The standard boot has
      // less lateral plating than the reinforced shin sets.
      leg.arm.rotation.z-=.031*s*restTrim
      leg.thigh.rotation.z-=.019*s*restTrim
      if(lock>.001&&leg.shot>.02){
        // Aim in the shoulder's local frame. Both hands follow the same
        // reticle. The elbow flexes through the recoil without losing it.
        reachAxis.copy(sightAxis).multiply(spin.setFromAxisAngle(line.set(1,0,0),PI/2-.5*leg.elbow.rotation.x))
        leg.arm.quaternion.slerp(reachAxis,lock*fade(leg.shot,.05,.88))
      }
      // Held attacks can be interrupted on any frame. Bound the handoff in
      // joint space, before final nozzle alignment, so an input edge cannot
      // snap the whole limb between the trailing and aiming hemispheres.
      const history=continuity[i]
      if(releaseTime>0&&!pull){
        const fast=action==='pulse'&&act.p<.32&&(i===act.hand||clip.name==='twin')
        const rate=fast?34+19*prone:action==='idle'?19:31
        leg.arm.quaternion.copy(history.arm.rotateTowards(leg.arm.quaternion,dt*rate))
        leg.elbow.quaternion.copy(history.elbow.rotateTowards(leg.elbow.quaternion,dt*Math.min(rate,18)))
        leg.wrist.quaternion.copy(history.wrist.rotateTowards(leg.wrist.quaternion,dt*(rate+8)))
      }else{
        history.arm.copy(leg.arm.quaternion)
        history.elbow.copy(leg.elbow.quaternion)
        history.wrist.copy(leg.wrist.quaternion)
      }
      if(!i&&pull>.002&&action==='idle'){
        // Keep a small elbow bend and point the left arm toward the actual
        // anchor even when the torso banks away from the reticle.
        if(attached){
          leg.arm.getWorldPosition(toward)
          toward.subVectors(state.tetherTarget,toward).normalize()
          leg.arm.parent.getWorldQuaternion(axis)
          toward.applyQuaternion(axis.invert())
          pullRotation.setFromUnitVectors(pullDir,toward)
        }
        leg.arm.quaternion.slerp(pullRotation,pull)
        leg.elbow.rotation.x=lerp(leg.elbow.rotation.x,.15,pull)
        leg.wrist.rotation.x=lerp(leg.wrist.rotation.x,-1.62,pull)
      }
      if(cork||circuit||kickOut){
        // Fold the leading elbow, extend the opposite arm. Each affected
        // limb is recomputed by the pose solver on the following tick.
        const curl=sin(cork*.5)**2,loopLoad=sin(circuit*.5)**2
        const reach=(Math.sign(cork)===s?.91:.21)*curl
        const plant=abs(kickOut)*(Math.sign(kickOut)===s?1:.27)
        leg.arm.rotation.x+=.49*loopLoad+reach*1.72+plant*1.67
        leg.arm.rotation.z+=s*(.22*loopLoad+.41*curl+.74*plant)
        leg.elbow.rotation.x+=.44*reach+.78*plant
        leg.thigh.rotation.x+=.21*loopLoad+.38*reach+.94*plant
        leg.knee.rotation.x-=.33*loopLoad+.66*reach+1.29*plant
      }
      if(state.liftBurst){
        const lift=state.liftBurst*(1-deploying)
        leg.arm.rotation.z+=s*.31*lift
        leg.thigh.rotation.x+=(s===1?.59:-.11)*lift
        leg.knee.rotation.x-=(s===1?.83:.42)*lift
      }
      // Split the shoulder covers during build-up. Back vanes follow
      // the impulse with a short mechanical lag after the palm closes.
      const prime=state.winding&&act.a==='pulse'&&(i===act.hand||clip.name==='twin')
      leg.palm.userData.induction=prime?clamp(1-(state.shotDelay??0)/.055,.03,1):0
      const lead=clip.name==='pulse'||clip.name==='orb'?i===act.hand?1:.24:1
      const heat=clip.vent*clip.weight*lead
      const slide=clip.recoil*clip.weight*lead
      cap.position.set(-.007*show*s+s*.016*heat,-(.010+.008*s)*show+.013*heat,.012*show+.018*slide)
      cap.scale.setScalar(1+heavy*.163-sport*.06+.122*windup)
      cap.rotation.set(-(.31+.45*show)*leg.arm.rotation.x-.083*salvo+.551*windup,(.033*salvo-.21*show)*s,s*(.147*heat+.081*slide-.067*hover-.0865*show+.17*windup+.076*heavy-.08*stop+.226*salvo))
      // Opposite surfaces open by different amounts during a bank. A
      // small lag prevents the brake panels jumping at boost transitions.
      const surface=prone*clamp(bank*s+.32*strafe*s,0,1)
      const want=clamp(.56*heat+.19*slide+.689*rotor+.584*skate+.609*prep+.86*spread+.98*catchAir+.633*lower+.38*surface+.128*windup+.072*prone+.19*hover*(1-show)+.24*launch+.9*stop+.45*drift+.4*spiral+.3*chest+.6*salvo,0,1)
      const open=leg.louver=damping(leg.louver??0,want,want>.6?17:11)
      blade.rotation.set(-.11-.62*open,0,s*(.015+.25*sport+.75*open))
      blade.scale.set(.72+.38*open+heavy*.45,.68+sport*.67+heavy*.11+open*.59,.87+heavy*.22)
      fin.rotation.set(.13+.28*open,-.48*s*float,-s*(.085*open+.26*float))
      fin.position.x=(.102-.022*float)*s+.044*float
      fin.scale.set(.86+heavy*.2+.109*float,.04+open*1.45+1.055*hover*(1-show)*(1-.79*open),.41+.53*open)
      fin.visible=open>.08||!!sport
      blade.visible=open>.08||!!sport
    }
    // The deck catapult has its own takeoff pose. Keep both knees long,
    // lead with the sternum, and switch to free flight before the first turn.
    const age31=state.deckAge??5
    const load31=fade(state.deckLoad||0,0,1)
    const release31=fly*(1-fade(age31,.31,.52))*(1-max(aim,fire,stop,guard))
    const stance=Math.max(load31,release31)
    if(stance>0){
      const extend=fade(age31,0,.235)*fly
      const blend=(a,b)=>lerp(a,b,stance)
      pivot.rotation.x=blend(pivot.rotation.x,-.14-1.31*extend)
      pivot.position.y=blend(pivot.position.y,1.008+.052*extend)
      pivot.position.z=blend(pivot.position.z,-.124*(1-extend))
      spine.rotation.x=blend(spine.rotation.x,-.32+.34*extend)
      head.rotation.x=blend(head.rotation.x,.42+.74*extend)
      for(const l of limbs){
        const s=l.s
        l.thigh.rotation.set(blend(l.thigh.rotation.x,.117+.025*s),0,blend(l.thigh.rotation.z,.087*s))
        l.knee.rotation.x=blend(l.knee.rotation.x,-.202+.076*extend)
        l.boot.rotation.x=blend(l.boot.rotation.x,.216-.68*extend)
        l.arm.rotation.x=blend(l.arm.rotation.x,-.26+.112*extend)
        l.arm.rotation.z=blend(l.arm.rotation.z,s*(.29-.121*extend))
        l.elbow.rotation.x=blend(l.elbow.rotation.x,.195-.109*extend)
        l.wrist.rotation.x=blend(l.wrist.rotation.x,-.46-.49*extend)
      }
    }
    pivot.position.y+=.018*bell(q,.697,.793,.822,.894)
    thrust=(1-.81*fit)*flying*(.83+.17*prone+.32*launch+.114*vertical+.25*stop+.63*airDrive+.17*airReturn)*(1-ko)
    jetGain=clamp(boost+prone*.68+airDrive*.95-.79*launch,0,1)*(1-.82*catchAir)
    thrust*=1-springFoot
    thrust=Math.max(thrust,.756*rotor*spreadArms)
    thrust*=1+.38*(state.surge||0)-.5*spread
    jetPitch=.32*stop-.14*prone-.49*airDrive+.28*airReturn-.37*driveDown+.23*fan
    handPitch=.75*stop-.17*prone+.046*loaded
  }
  function exhaust(state,suit){
    pivot.getWorldQuaternion(axis)
    const t=state.time||0
    // A sweep is a pair of opposed beams rather than reticle aim.
    // Preserve each drive's wrist roll, but steer the palms along the
    // extended arms while both beams are live. Read the wrists once,
    // before steering either hand, so the two sides remain symmetric.
    const sweeping=state.action==='sweep'?bell(state.phase,.17,.235,.862,.93):0
    if(sweeping){
      limbs[0].wrist.getWorldPosition(spanAxis)
      spanAxis.sub(limbs[1].wrist.getWorldPosition(line)).setY(0).normalize()
    }
    for(const l of limbs){
      const {s}=l
      // The secondary suit pose has now applied recoil, wing clearance and
      // individual wrist twists. Align the emitter normal while retaining
      // that twist. All vectors are expressed in the forearm's local axes.
      if(sweeping||palmAim>.001&&l.shot>.35){
        const pitch=state.sightPitch||0
        // The wrist span is already in world space. Aiming at the reticle
        // uses the pilot's local yaw, just like the shoulder solver above.
        reachAxis.multiplyQuaternions(sweeping?axis:pivot.quaternion,spine.quaternion)
          .multiply(l.arm.quaternion).multiply(l.elbow.quaternion).invert()
        if(sweeping)line.copy(spanAxis).multiplyScalar(l===limbs[0]?1:-1).setY(-.043).normalize()
        else line.set(0,sin(pitch),-cos(pitch))
        line.applyQuaternion(reachAxis)
        palmForward.set(0,0,-1).applyQuaternion(l.wrist.quaternion)
        spin.setFromUnitVectors(palmForward,line).multiply(l.wrist.quaternion)
        l.wrist.quaternion.slerp(spin,sweeping||fade(l.shot,.35,.92)*fade(palmAim,.18,.79))
      }
      // The individual kit pose is now applied. Keep the distinctive
      // asymmetry but carry drag in the elbow rather than a bent wrist.
      if(follow>.001){
        const {arm,elbow,knee,thigh}=l
        const manta=suit===18,heavy=suit===19,comet=suit===20
        const inside=s*leanInto
        const returnFlight=follow*(1-fade(releaseTime,.015,.1))
        const load=returnFlight*(.24+.52*boost)
        const angle=arm.rotation.z*s
        const spread=manta?.56:heavy?.57:comet?.287:.466
        const hold=manta?.74:heavy?.455:comet?.39:.248
        const extend=manta?-.307:heavy?-.704:comet?-.456:-.378
        arm.rotation.z=lerp(angle,spread,hold*returnFlight+load*.321)*s+
          s*returnFlight*(.152*inside+.151*flareBack-.089*loaded)
        arm.rotation.x=lerp(arm.rotation.x,extend,(hold+.174)*returnFlight)-
          returnFlight*(.142*inside+.146*loaded-.132*flareBack)
        elbow.rotation.x=lerp(elbow.rotation.x,heavy?.614:manta?.19:.236,.362*returnFlight)+
          returnFlight*(.105*inside+.195*loaded+.122*flareBack)
        elbow.rotation.x=max(.055,elbow.rotation.x)
        // The leg drive locks into extension on boost, leaving the
        // stabilising knee bent until the trailing boot has caught up.
        if(comet){
          const take=follow*boost
          thigh.rotation.x=lerp(thigh.rotation.x,.098+.114*inside+.027*s,take*.63)
          knee.rotation.x=lerp(knee.rotation.x,-.14-.09*inside-.026*s,take*.75)
        }
        knee.rotation.x=min(-.026,knee.rotation.x)
      }
      const footRoll=.043*s-.115*strafe+.024*leanInto
      // Open the outside jet a little more on the long and broad drives.
      const fanOut=(suit===17||suit===19||suit===20)?.14*follow:0
      const handRoll=(.08+fanOut)*s-.09*strafe+.061*leanInto
      if(trimSoles>.001)direct(l.boot,hip,l.thigh,l.knee,false,jetPitch,footRoll,.946*trimSoles)
      const handTrim=trimHands*(clips.name==='launch'?1:1-clips.weight)
      if(handTrim>.001&&l.shot<.2)direct(l.wrist,spine,l.arm,l.elbow,true,handPitch,handRoll,
          .964*handTrim*(1-fade(l.shot,0,.2)))
      const wave=1+.044*cos(t*2.9+s*1.1)
      const flare=fade(launch,.169,.381)
      const u=state.action==='backroll'?state.phase:0
      const lift=.75*bell(u,.03,.109,.14,.196)+.54*bell(u,.747,.802,.842,.933)+.35*(state.skate||0)
      const springLight=.035*(state.runwayBound||0)*(1-flying)
      l.footJet(t+s,springLight+lift+.81*(state.chargeLift||0)+thrust*(1-.59*dive)*wave*(1-.37*(state.launchChase||0)),jetGain,suit,axis,jetPitch,footRoll,flare,state.chargeLift ? .81+.19*state.chargeLift:state.ignition||0)
      const holding=(state.breach||0)>.28||['sweep','carry','lift','throw','kick','uppercut','cross','punch','block'].includes(state.action)
      const closing=bell(state.brakeAge??3,.226,.399,.81,1.231)*(state.arrest||0)
      const palmsFree=holding?0:state.action==='airdrop'?fade(state.phase,.58,.75):l===limbs[0]?1-pull:1
      const gate=clamp((state.ignition||0)+.88*(state.launchChase||0),0,1)
      const freeHand=clips.name==='launch'||clips.name==='tether'&&s===1?1:1-clips.weight
      const palmPower=.068*(state.chargeLift||0)+.54*lift+.034*(state.windup||0)*(1-flying)+thrust*(1-l.shot)*(1-show)*wave*palmsFree*freeHand*(1-closing)*(1-.68*gate)
      l.handJet(t+s*.23,palmPower,jetGain,suit,axis,handPitch,handRoll,0,0)
    }
  }
  return {pose,exhaust,feedback:clips,get phase(){return phase}}
}
