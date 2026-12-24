import * as T from 'three'
const V=T.Vector3,TAU=Math.PI*2
const sat=x=>Math.min(1,Math.max(0,x))
const smooth=x=>x*x*(3-2*x)
// A pressure wave follows the pilot at speed. At low speed and during a
// dash it expands from the point of ignition, fading before the lens.
export function ionFront(scene){
 const uniforms={u:{value:0},ink:{value:new T.Color(.14,.66,1)}}
 const material=new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
   uniforms,vertexShader:`varying vec2 p;
    void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 p;
   uniform float u;
   uniform vec3 ink;
   float hash(float f){return fract(sin(f*84.93)*1567.75);}
   float band(float r,float w){return exp(-abs(r)/w);}
   void main(){
     float a=atan(p.y,p.x),r=length(p);
     float phase=5.*a-3.1*u;
     float eddy=.48*sin(phase)+.29*sin(11.*a+7.*u)+.17*sin(23.*a-13.*u)+.06*sin(47.*a+u);
     float edge=r-.68+(.034+.078*u)*eddy;
     float breakup=smoothstep(-.4,.61,eddy+.29*cos(3.*a+2.6*u));
     float mist=band(edge,.10+.09*u)*(.16+.48*breakup);
     float spray=band(edge+.05,.027+.01*u)*breakup*.29;
     float sector=(a/6.2831853+.5)*64.,i=floor(sector);
     float fleck=band((fract(sector)-.5)*r,.042+.015*hash(i+43.5))*
       band(r-(.3+.38*hash(i))*(.71+.86*u),.062)*step(.66,hash(i+9.));
     float alpha=(mist+spray+.78*fleck)*smoothstep(.15,.43,r)*(1.-smoothstep(.81,.985,r))
       *(1.-smoothstep(.12,1.,u))*smoothstep(.5,2.1,1./gl_FragCoord.w);
     gl_FragColor=vec4(mix(ink,vec3(.84,.94,1.),.62),alpha);
   }`
 })
 material.forceSinglePass=true
 const front=new T.Mesh(new T.PlaneGeometry(2,2),material),normal=new V(0,0,1)
 front.visible=false;front.renderOrder=1;scene.add(front)
 let age=1,fixed=false
 function start(color,origin,axis){
   age=0;fixed=!!origin
   uniforms.ink.value.setRGB(.043,.63,1)
   if(color!=null)uniforms.ink.value.set(color)
   if(fixed){
     front.position.copy(origin);front.position.y+=1
     front.quaternion.setFromUnitVectors(normal,axis)
   }
 }
 function move(dt,p,d){
   age+=dt
   front.visible=age<.274
   if(!front.visible)return
   const u=uniforms.u.value=age/.274
   if(!fixed){
     front.position.copy(p);front.position.y+=1.074
     front.quaternion.setFromUnitVectors(normal,d)
   }
   front.scale.setScalar(.52+7.13*u)
 }
 return {start,move,clear(){front.visible=false;age=1},get gain(){return fixed?0:1-smooth(sat(age/.35))}}
}
export function maneuvers(scene,sound){
 const front=ionFront(scene)
 let coast=0,brakeAge=3,brakeStrength=0,slip=0,actual=0,arrest=false
 const smoothRange=T.MathUtils.smoothstep
 function trim(dt,idle,skid,v,right,forward,air){
   // Deceleration needs the velocity before the next integration. Keep
   // the bank sign even after the hips rotate through the camera axis.
   const speed=v.length(),horizontal=Math.hypot(v.x,v.z)
   const prev=coast
   coast=air&&!active&&!skid&&burst<=0&&idle?coast+dt:0
   if(coast>0&&prev===0&&speed>38&&v.dot(forward)>speed*.51){
     brakeAge=0;arrest=true
   }
   if(coast===0||!air)arrest=false
   if(arrest)brakeAge=Math.min(3,brakeAge+dt)
   brakeStrength+=(+(arrest&&brakeAge<1.53)-brakeStrength)*(1-Math.exp(-dt*21))
   const speedGate=smoothRange(speed,13,44)
   actual+=((skid&&!active&&air?speedGate:0)-actual)*(1-Math.exp(-dt*(skid?10:7.8)))
   const lean=horizontal>3?v.dot(right)/horizontal:0
   slip+=((air?lean:0)-slip)*(1-Math.exp(-dt*12.7))
 }
 function ignition(p,d,v,color){
   if(v.length()>18)front.start(color)
   else front.start(color,p,d)
 }
 const dashDir=new V(),lateral=new V()
 let reverse=0,reversed=0,rebounding=false
 const pushAxis=new V(),takeoff=new V(),lift=.135
 let taps={},clock=0,duration=0,slide=0,spin=0,flip=0,drift=0,delay=0,burst=0,active=false
 // A bank while boosting rolls the suit around the flight axis. It never
 // takes ownership of velocity, unlike the double-tap evasive roll.
 let bankSide=0,bankTime=0,bankSpin=0,held=0,heldFor=0,latched=0
 function clearBank(){
   bankSide=bankTime=bankSpin=held=heldFor=latched=0
 }
 function levelBank(dt){
   // Blend to the closest upright pose over at most 180 ms, including when
   // a manual stunt or a combat action takes over half way through a turn.
   held=heldFor=latched=bankSide=0
   if(Math.abs(bankSpin)>Math.PI)bankSpin-=Math.sign(bankSpin)*TAU
   bankSpin=Math.sign(bankSpin)*Math.max(0,Math.abs(bankSpin)-dt*18)
 }
 function steer(dt,eligible,side,mouse,speed){
   if(active||burst>0||(!bankSide&&bankSpin)){levelBank(dt);return}
   // Ignore fine reticle corrections. A turn must be sustained long enough
   // to leave room for the manual A/D + V chord.
   const sign=eligible?(side||(Math.abs(mouse)>.24?Math.sign(mouse):0)):0
   if(sign!==held){held=sign;heldFor=0}
   heldFor+=dt
   if(!sign&&heldFor>=.11)latched=0
   if(bankSide){
     bankTime+=dt
     const f=sat(bankTime/.62)
     bankSpin=-bankSide*TAU*(.14*f+.86*smooth(f))
     if(f>=1)bankSide=bankSpin=0
   }
   if(!bankSide&&sign&&sign!==latched&&heldFor>=(side?.09:.048)&&speed>19){
     latched=bankSide=sign;bankTime=0
     sound.trick('roll',sign)
   }
 }
 function reset(){
   clearBank()
   front.clear();brakeAge=3;arrest=false;coast=brakeStrength=slip=actual=0
   reverse=reversed=0;taps={};clock=duration=slide=spin=flip=drift=delay=burst=0;active=rebounding=false
 }
 function jet(p,d){
   front.start(null,p,d)
 }
 // S + V. Store only the push-off axis. The player can still look
 // around and the usual collision sweep owns the actual displacement.
 function spring(p,v,dir,airborne=false){
   if(active||burst>0||Math.hypot(dir.x,dir.z)<1e-6)return false
   takeoff.copy(p);pushAxis.set(-dir.x,0,-dir.z).normalize()
   active=rebounding=true;duration=1.2
   clock=slide=spin=flip=reverse=reversed=drift=0
   // An airborne rebound skips the crouch. Start just before the jet cue.
   if(airborne)clock=duration*lift-1e-6
   v.setScalar(0)
   return true
 }
 // Integrate a smooth velocity ramp over this step so the planted
 // interval and the distance covered agree at different frame rates.
 function ramp(t,a,b){
   if(t<=a)return 0
   if(t>=b)return t-(a+b)*.5
   const x=(t-a)/(b-a)
   return (b-a)*x*x*x*(1-.5*x)
 }
 function reach(t){return 18.6*(ramp(t,lift,.223)-ramp(t,.43,.936))}
 function rise(t){
   return 12.6*(ramp(t,lift,.201)-ramp(t,.28,.612))
      -3.7*(ramp(t,.57,.759)-ramp(t,.81,.939))
 }
 function key(k,p,v,dir,right){
   if(rebounding)return
   if(k==='KeyZ'&&!active&&delay<=0){
     active=true;clock=0;duration=.73;slide=0;reverse=.73;reversed=0;delay=.99
     jet(p,dir);sound.trick('reverse');return
   }
   if(k==='KeyB'&&delay<=0){
     dashDir.copy(dir);burst=.29;delay=1.09
     jet(p,dir);sound.trick('dash');return
   }
   if(k==='KeyV'&&!active){
     active=true;clock=0;duration=.81;slide=0
     if(p.y<1.6)v.y=Math.max(v.y,5)
     sound.trick('flip')
   }
   if(k!=='KeyA'&&k!=='KeyD')return
   const t=performance.now(),last=taps[k]??-1000;taps[k]=t
   if(t-last<325&&!active){
     active=true;slide=k==='KeyA'?-1:1;clock=0;duration=.65
     lateral.copy(right);taps[k]=-1000;sound.trick('roll',slide)
   }
 }
 function update(dt,air,skid,velocity){
    delay-=dt;burst-=dt
    if(!air){reverse=0;active=rebounding=false;burst=0;drift=0;spin=flip=0}
    if(active){
      if(rebounding&&clock<duration*lift&&clock+dt>=duration*lift){
        jet(takeoff,pushAxis);sound.trick('spring')
      }
      clock+=dt
      const u=sat(clock/duration)
      spin=-slide*TAU*(u*.2+smooth(u)*.8)
      flip=rebounding?TAU*smoothRange(u,.115,.962):slide?0:(reverse>0?TAU:-TAU)*smooth(u)
      if(u>=1||(rebounding&&u>1-1e-9)){active=rebounding=false;spin=flip=0}
    }
    const wanted=air&&skid&&velocity.length()>4&&!active&&burst<=0
    drift+=(+wanted-drift)*(1-Math.exp(-dt*11))
 }
 function move(dt,v,dest,burning=false){
   if(rebounding){
      if(dt<=0)return true
      const u=clock/duration,last=u-dt/duration
      v.copy(pushAxis).multiplyScalar((reach(u)-reach(last))*duration/dt)
      v.y=(rise(u)-rise(last))*duration/dt
      v.addScaledVector(dest,smoothRange(u,.74,1))
      return true
   }
   if(burst>0){
     v.lerp(dashDir.clone().multiplyScalar(167),1-Math.exp(-dt*26));return true
   }
   if(active&&slide){
      const l=lateral.dot(v),u=clock/duration
      const target=slide*(7+25*Math.sin(u*Math.PI))
      v.lerp(dest,1-Math.exp(-dt*2.7))
      v.addScaledVector(lateral,(target-l)*(1-Math.exp(-dt*20)))
      return true
   }
   if(active&&reverse>0){
      const f=clock/duration
      v.multiplyScalar(Math.exp(-dt*5.2));v.y=14*Math.sin(Math.PI*f)
      if(f>.6)v.lerp(dest,1-Math.exp(-dt*5))
      return true
   }
   if(active){
      const u=clock/duration
      v.y+=(9*Math.sin(u*TAU)-v.y)*(1-Math.exp(-dt*12))
      v.x+=(dest.x-v.x)*dt*2;v.z+=(dest.z-v.z)*dt*2
      return true
   }
   if(drift>.09&&!burning){
      v.multiplyScalar(Math.exp(-dt*.61))
      v.addScaledVector(dest,dt*.41)
      return true
   }
   return false
 }
 reset()
 function reversal(dt){
   if(reverse<=0)return 0
   reverse=Math.max(0,reverse-dt)
   const angle=Math.PI*smooth(sat(1-reverse/.73)),d=angle-reversed;reversed=angle
   return d
 }
 return {key,reset,update,move,jet,reversal,trim,ignition,front,spring,steer,levelBank,
    get busy(){return active||burst>0},
    collide(){levelBank(0);reverse=reversed=burst=0;active=rebounding=false;spin=flip=0},
    get rebound(){return rebounding?clock/duration:0},
    get phase(){return brakeAge},get settle(){return brakeStrength},get slip(){return slip*actual},get carve(){return actual},get roll(){return spin+bankSpin},get flip(){return flip},get drift(){return drift},get dash(){return burst>0},
    get label(){return rebounding?'Back vault':burst>0?'Air dash':active?(slide?'Barrel roll':reverse>0?'Reversal':'Flip'):bankSide?'Barrel roll':drift>.36?'Drift':''}}
}
