import {motionData} from '../models/generated/motion32-clips.js'

// 26 channels per frame. Torso pitch/yaw/roll, drop, R/L knee drive, then
// R and L upper arm XYZ, elbow, wrist XYZ, closure, collar reach and lift.
// Decode once for all pilots, including hangar instances. No curves,
// key searches, or animation mixer objects on the frame path.
const STRIDE=26, RAD=Math.PI/180
const tracks=Object.create(null)
for(const name of Object.keys(motionData)){
  const [steps,encoded]=motionData[name]
  const bytes=atob(encoded),frames=new Float32Array((steps+1)*STRIDE)
  const prior=new Int16Array(STRIDE)
  let offset=0
  for(let i=0;i<frames.length;i++){
    let word=0,shift=0,b
    do{
      b=bytes.charCodeAt(offset++)
      word|=(b&127)<<shift
      shift+=7
    }while(b&128)
    const channel=i%STRIDE
    prior[channel]+=(word>>>1)^-(word&1)
    const scale=channel===3||channel===14||channel===15||channel===24||channel===25?.001:
      channel===13||channel===23?.01:RAD
    frames[i]=prior[channel]*.1*scale
  }
  if(offset!==bytes.length)throw Error('AEGIS motion data: '+name)
  tracks[name]={steps,frames}
}

const saturate=x=>Math.min(1,Math.max(0,x))
function smooth(x){x=saturate(x);return x*x*(3-2*x)}
function sample(name,p,out,add=0){
  const {steps,frames}=tracks[name]
  const cursor=saturate(p)*steps, index=Math.min(steps-1,cursor|0), f=cursor-index
  let a=index*STRIDE
  for(let j=0;j<STRIDE;j++,a++){
    const v=frames[a]+(frames[a+STRIDE]-frames[a])*f
    if(add)out[j]+=add*v
    else out[j]=v
  }
}

// Entry / release as a fraction of gameplay time. Held poses return
// independently of the gameplay state, so releasing a key mid-gesture
// cannot teleport a hand back to its running or flight position.
const gates={
  pulse:[.2,.63],orb:[.2,.71],twin:[.2,.69],beam:[.23,1],rotary:[.24,1],flame:[.14,.84],
  fracture:[.16,.77],chest:[.12,.84],salvo:[.14,.81],shock:[.085,.69],sweep:[.098,.886],
  shield:[.20,.68],tether:[.14,1],
  punch:[.18,.73],cross:[.16,.74],kick:[.17,.73],uppercut:[.15,.74],
  block:[.24,1],parry:[.14,.61],hurt:[.09,.49],slam:[.12,.62],dodge:[.17,.71],launch:[.18,.56],
  lift:[.16,1],carry:[0,1],throw:[0,.69],airdrop:[0,.83]
}

// Secondary action. Work in the authored clip's leading-hand space. The
// solver below mirrors these channels before the wrist's reticle constraint.
function workCycle(layer,pose,name,p,state,suit,t){
  const load=(suit===2||suit===19||suit===26)?1.19:(suit===1||suit===20)?.84:1
  const peak=(x,a,b,c)=>smooth((x-a)/(b-a))*(1-smooth((x-b)/(c-b)))
  let recoil=0,vent=0
  if(name==='pulse'||name==='orb'||name==='twin'){
    const twin=name==='twin',orb=name==='orb'
    const gather=peak(p,.01,.126,.22),push=peak(p,.093,.21,.316)
    const kick=peak(p,.206,.37,orb?.75:.602)*load
    const reset=peak(p,.373,.592,.805)
    recoil=kick*(orb?1.17:1)
    vent=.26*gather+.4*push+.65*recoil+.21*reset
    pose[0]+=.046*kick-.021*push-.024*reset
    pose[1]+=(twin?0:.106*push-.131*kick+.039*reset)
    pose[2]+=(twin?0:.063*recoil-.019*push)
    pose[3]+=.011*kick
    for(let i=6;i<=(twin?16:6);i+=10){
      pose[i]+=.046*push-.113*gather-.111*recoil+.033*reset
      pose[i+1]+=.085*gather+.049*recoil
      pose[i+3]+=.24*gather+.185*recoil-.041*push
      pose[i+6]+=.27*gather-.073*push+.119*kick
      pose[i+7]+=.26*gather+.13*reset
      pose[i+8]+=.022*push-.036*recoil+.01*reset
      pose[i+9]+=.015*recoil
    }
    if(!twin){
      pose[16]+=.174*kick-.104*push
      pose[18]+=.147*push
      pose[19]+=.213*recoil
      pose[24]+=.018*recoil-.022*push
    }
  }else if(name==='beam'||name==='rotary'||name==='flame'){
    // A held trigger originally reached a constant pose after 340 ms.
    // Brace slowly from side to side and transfer load at each firing beat.
    const flame=name==='flame',rotary=name==='rotary'
    const stride=.5+.5*Math.sin(t*(flame?7.4:5.7)+suit*.51)
    const settle=smooth((p-.12)/.77),push=peak(p,.03,.35,.72)
    const cycle=state.shotDelay==null||flame?(.5+.5*Math.sin(t*23)):saturate(1-state.shotDelay/(rotary?.073:.092))
    const hit=peak(cycle,0,.24,.89)
    recoil=load*(.52*push+.18*hit+.12*settle)
    vent=.52+.19*hit+.155*stride
    pose[0]+=.049*push+.012*hit-.053*settle
    pose[1]+=(stride-.5)*.167*settle
    pose[2]-=(stride-.5)*.106*settle
    pose[3]+=.013*settle+.005*recoil
    for(let i=6;i<=16;i+=10){
      const offset=(i===6?stride:1-stride)*settle
      const torque=flame?.228:rotary?.066:.136
      pose[i]-=torque*offset+.053*recoil
      pose[i+1]+=.069*offset
      pose[i+2]+=.08*offset
      pose[i+3]+=1.62*torque*offset+.094*recoil
      pose[i+6]+=.16*offset-.09*settle
      pose[i+8]+=.016*settle-.044*offset-.023*recoil
      pose[i+9]+=.024*offset+.006*recoil
    }
  }else if(name==='chest'){
    const coil=peak(p,.028,.29,.421)
    const kick=peak(p,.412,.493,.666)*load
    const hold=peak(p,.477,.68,.886)
    recoil=kick+.07*hold*(1+Math.sin(t*33))
    vent=.776*coil+kick+.86*hold
    pose[0]+=.048*recoil-.058*coil
    pose[3]+=.022*coil
    pose[4]+=.134*kick
    pose[5]-=.081*kick
    for(let i=6;i<=16;i+=10){
      pose[i]-=.154*kick
      pose[i+2]+=.25*kick+.143*hold
      pose[i+3]+=.18*coil
      pose[i+7]-=.15*kick
      pose[i+8]+=.019*coil-.027*kick
      pose[i+9]+=.012*coil
    }
  }else if(name==='salvo'){
    vent=.86*smooth(p/.32)*(1-smooth((p-.714)/.25))
    for(let j=0;j<6;j++){
      const i=j%2?6:16
      const v=peak((p-.35-.066*j)/.066,0,.327,1.42)
      pose[i+9]-=.014*v
      pose[i+3]+=.159*v
      pose[2]+=(j%2?-.037:.037)*v
      recoil+=.37*v
    }
  }else if(name==='sweep'){
    vent=.53*peak(p,.03,.27,.937)
  }
  layer.recoil=recoil
  layer.vent=saturate(vent)
}

export function makeMotionLayers(){
  const pose=new Float32Array(STRIDE),flight=new Float32Array(STRIDE)
  const layer={
    pose,flight,weight:0,wing:0,side:1,name:'',ranged:false,carry:0,
    right:6,left:16,vent:0,recoil:0,tilt:0,yaw:0,roll:0,drop:0,
    update
  }
  let tetherAge=0,shieldAge=1,shield=false,cycleTime=0
  function update(dt,state,suit,act,snap,free,prone,disabled){
    const t=state.time||0
    const shieldUp=state.shieldLife>0
    shieldAge=shieldUp&&!shield?0:shieldAge+dt
    shield=shieldUp
    tetherAge=state.tetherTarget?tetherAge+dt:0
    if(disabled||snap){
      layer.name=''
      layer.weight=layer.wing=cycleTime=0
      if(disabled){shieldAge=1;tetherAge=0}
    }
    let name=act.a,p=act.p
    if(name==='idle'){
      if(tetherAge){name='tether';p=tetherAge/.41}
      else if(shieldAge<.54){name='shield';p=shieldAge/.54}
    }else if(name==='pulse'){
      if(suit===26)name='orb'
      else if(suit===11&&state.twinPulse)name='twin'
      // The wind-up can span two or more ticks depending on refresh rate.
      // Land on extension while the launch is actually pending.
      if(state.winding&&state.shotDelay!==undefined)p=Math.min(.21,Math.max(p,(.051-state.shotDelay)*.21/.051))
    }else if(name==='beam'&&suit===26&&state.shotDelay!==undefined)name='rotary'
    else if(name==='carry')p=(t*.63)%1

    const gate=!disabled&&gates[name]
    if(gate){
      const entry=gate[0]?smooth(p/gate[0]):1
      const exit=gate[1]===1?1:smooth((1-p)/(1-gate[1]))
      if(layer.name!==name)cycleTime=0
      layer.name=name
      layer.weight=entry*exit
      layer.ranged=name==='beam'||name==='pulse'||name==='orb'||name==='twin'||name==='flame'||name==='fracture'
      layer.side=(name==='cross'||(name==='dodge'&&state.dodgeSide<0)||(act.a==='pulse'&&act.hand===0))?-1:1
      layer.right=layer.side===1?6:16
      layer.left=layer.side===1?16:6
      layer.carry=name==='carry'||name==='throw'||name==='airdrop'?1:name==='lift'?smooth((p-.28)/.57):0
      if(name==='airdrop')layer.carry*=smooth((.76-p)/.21)
      if(name==='throw')layer.carry*=smooth((.74-p)/.23)
      sample(name,p,pose)
      if(name==='rotary'||name==='beam'||name==='flame'){
        const period=name==='rotary'?.073:name==='beam'?.092:.19
        // Combat sends the next pulse's countdown. Flame is continuous
        // and its left and right pressure waves alternate.
        cycleTime=(cycleTime+dt/period)%1
        const elapsed=state.shotDelay!==undefined&&name!=='flame'?
          saturate(1-state.shotDelay/period):cycleTime
        sample('cycle',elapsed,pose,name==='rotary'?1.3:name==='beam'?.42:.91)
        if(name==='flame')sample('cycle',(elapsed+.5)%1,pose,-.54)
      }
      workCycle(layer,pose,name,p,state,suit,t)
    }else{
      layer.weight*=Math.exp(-dt*20)
      if(layer.weight<.003){
        layer.name=''
        layer.weight=0
        layer.carry=0
        layer.ranged=false
      }
    }
    const w=layer.weight,sign=layer.side
    layer.wing=disabled?0:free*(1-w)
    if(layer.wing>.001){
      if(prone<.998){
        sample('hover',(t/2.39)%1,flight)
        if(prone>.002){
          for(let i=0;i<STRIDE;i++)flight[i]*=1-prone
          sample('glide',(t/1.49)%1,flight,prone)
        }
      }else sample('glide',(t/1.49)%1,flight)
    }
    layer.tilt=w*pose[0]+layer.wing*flight[0]
    layer.yaw=w*sign*pose[1]+layer.wing*flight[1]
    layer.roll=w*sign*pose[2]+layer.wing*flight[2]
    layer.drop=w*pose[3]
    return layer
  }
  return layer
}
