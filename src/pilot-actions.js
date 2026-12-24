import * as T from 'three'
import {makeIncidents} from './incidents.js'
import {specials} from './specials.js'
const V=T.Vector3,down=new V(0,-1,0),up=new V(0,1,0)
const clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp,by=id=>document.getElementById(id)
const duration={idle:1,pulse:.244,punch:.365,cross:.435,kick:.58,uppercut:.593,parry:.405,somersault:1.04,dodge:.46,backroll:.91,block:.35,hurt:.34,ko:1.04,
  shock:.63,fracture:1.02,launch:.5,slam:.6,chest:1.1,salvo:1.25,sweep:1.65,flame:.63,beam:.34,lift:.62,carry:.3,throw:.55,airdrop:.94}
const combo=['punch','cross','kick','uppercut']
const names={somersault:'Jet rebound',sweep:'Solar sweep',chest:'Core burst',salvo:'Salvo',flame:'Fire jets',dodge:'Evade',backroll:'Back roll',parry:'Riposte',lift:'Lift',carry:'Carry',throw:'Throw',airdrop:'Air drop',block:'Guard',hurt:'Hit',uppercut:'Uppercut',cross:'Cross',punch:'Jab',kick:'Kick',ko:'Offline'}
const moveSkills=['chest','salvo','flame','sweep']
export function pilotActions({scene,camera,fx,land,trace,sound,notify,alarm,city,hero,pos,vel,heading,lateral,eye,pressed,breakAt,debris,kick,knocked,rebound,interceptHit,externalFight,externalRay,externalTarget,remoteHurt}){
 const evadeDir=new V()
 let hp=100,elapsed=0,phase=0,action='idle',stance=0,dodgeSide=1,chain=0,chainLife=0,invuln=0,parry=0
 let age=0,attackDelivered=false,clears=0,target=null,focused=false,queued=false,bruised=0,comboBonus=0
 let carrying=false,launched=false,liftOrigin=new V(),cargoPos=new V(),cargoDir=new V(),spin=0,flight=0
 let kit,focusPoint=null,air=false,grace=0,cd={chest:0,salvo:0,flame:0,sweep:0,dodge:0},commands=0
 let kneeDrive=false,connected=false
 let intercept=null,windTime=0,airWind=0,airDrive=0,airReturn=0,airHits=0,jetFired=false
 const recoil=new V()
 const assist=(from,dir,len,cone)=>incidents.active?incidents.target(pos,dir,len,cone):externalTarget?.(from,dir,len,cone)??null
 const incidents=makeIncidents({scene,camera,fx,land,trace,sound,notify,hurt,alarm})
 const effects=specials({scene,hero,sound,fx,trace:aimTrace,hit,assist,patrol:()=>incidents.active})
 function aimTrace(o,d,len,r=0,terrain=true){
    const wall=trace(o,d,len,r,terrain)
    const enemy=incidents.active?incidents.ray(o,d,wall?.distance??len,r):null
    return externalRay?.(o,d,enemy?.distance??wall?.distance??len,r)??enemy??wall
 }
 // For close targets an over-shoulder camera sees a slightly different ray
 // than a wrist. Bend the aim only if no nearer world surface blocks the hand.
 function sight(cameraOrigin,forward,range){
   const h=aimTrace(cameraOrigin,forward,range)
   if(!incidents.active||h?.enemy)return h
   const goal=assist(eye(),forward,46,focused?.89:.974)
   if(!goal)return h
   const delta=goal.clone().sub(cameraOrigin),len=delta.length()
   const safe=aimTrace(cameraOrigin,delta.normalize(),len+.3,.06)
   return safe?.enemy?safe:h
 }
 function hit({point,dir,normal,radius,damage,type,enemy}){
   const n=normal??up
   const scale=type==='sweep'?.34:type==='flame'?.43:type==='salvo'?1.01:type==='chest'?1.55:.96
   if(incidents.active){
     if(enemy)incidents.damage(enemy,damage*kit.damage,dir,type,point)
     else if(type!=='sweep')incidents.area(point,radius*1.17,damage*kit.damage,dir,type)
   }
   const sustained=type==='sweep'||type==='flame'||type==='chest'
   if(!enemy&&breakAt(point,radius*kit.damage,dir,sustained))debris.hit(point,n,scale)
   fx.hit(point,n,enemy?Math.min(scale,.41):scale,sustained)
   if(type!=='flame'&&(type!=='sweep'||enemy))sound.impact(false,type)
   kick(sustained?.009:.071*scale,sustained?.008:.06*scale)
 }
 function change(a){
   action=a;phase=elapsed=0;attackDelivered=false;commands++
   intercept=target=null;jetFired=kneeDrive=connected=false
   windTime=airWind=airDrive=airReturn=0;recoil.setScalar(0)
 }
 function drop(){
   if(city.cargo)city.releaseCargo(new V(0,-2,0))
   carrying=launched=false
 }
 function reset(){
   hp=100;grace=invuln=parry=chainLife=chain=clears=bruised=stance=comboBonus=0
   target=focusPoint=null;focused=queued=air=false;airHits=0
   cd={chest:0,salvo:0,flame:0,sweep:0,dodge:0}
   effects.reset();drop();change('idle');document.body.classList.remove('knocked')
 }
 function clear(){incidents.clear();reset();document.body.classList.remove('patrol')}
 function start(yaw){
   clear();incidents.start(pos,yaw);document.body.classList.add('patrol')
   grace=1.05
 }
 function hurt(amount,dir){
   if(!(incidents.active||externalFight?.())||hp<=0||invuln>0||grace>0||action==='dodge'&&phase<.82||action==='backroll'&&phase>.071&&phase<.718)return 0
   if(interceptHit?.(dir)){invuln=.17;return 0}
   const front=!dir||dir.dot(heading)<.28
   if(pressed('KeyK')&&front&&!carrying){
     if(parry>0){
       change('parry');invuln=.53;sound.combat('parry')
       fx.wave(eye(),3.4);kick(.05,.15)
       incidents.area(eye(),4.9,39,heading,'parry')
       notify('Perfect guard',.68);return 0
     }
     amount*=kit?.guard??.18;sound.combat('guard')
   }else{
     if(action==='idle'||action==='pulse'||action==='beam'||action==='block')change('hurt')
     sound.combat('hurt')
   }
   const loss=Math.max(1,Math.round(amount))
   if(remoteHurt?.(loss)){invuln=.25;return loss}
   hp=Math.max(0,hp-loss);bruised=4.8;invuln=.25
   fx.flash(eye(),0xff5421,1.31,.16);kick(.105,.18)
   if(dir)vel.addScaledVector(dir,Math.min(5,loss*.39))
   if(!hp){effects.reset();drop();change('ko');sound.combat('ko');knocked()}
   return loss
 }
 // Online matches: the server owns health.
 function netHp(value,dir){
   const lost=hp-value
   if(hp<=0)return
   hp=Math.max(0,value);bruised=1e9
   if(lost>0){
     if(['idle','pulse','beam','block'].includes(action))change('hurt')
     sound.combat('hurt');fx.flash(eye(),0xff5421,1.31,.16);kick(.105,.18)
     if(dir)vel.addScaledVector(dir,Math.min(5,lost*.2))
   }
   if(!hp){effects.reset();drop();change('ko');sound.combat('ko');knocked()}
   indicators()
 }
 function netRevive(){reset();bruised=1e9;indicators()}
 function jab(){
   const which=chain===2&&pressed('KeyW')?'uppercut':combo[chain]
   change(which)
   if(air){
      intercept=incidents.intercept(pos,heading)
      kneeDrive=which==='kick'&&!!intercept&&!!rebound&&pressed('KeyS')
      if(intercept){
         target=intercept.point
         // Stretch only the anticipation. Contact and follow-through retain
         // the original animation timing, even on a long first approach.
         windTime=clamp((target.distanceTo(eye())-3.1)/39,0,.42)
      }
   }else target=assist(eye(),heading,6.6,-.24)
   chain=(chain+1)%3;chainLife=.94+windTime
   queued=false;sound.combat(which)
 }
 function airStrike(){
   if(!air){intercept=target=null;windTime=airWind=airDrive=airReturn=0;recoil.setScalar(0);return}
   if(intercept&&!attackDelivered){
      intercept=incidents.intercept(pos,heading,intercept)
      target=intercept?.point??null
   }
   if(action==='kick'&&intercept&&phase<.26&&pressed('KeyS')&&rebound)kneeDrive=true
   const gap=target?eye().distanceTo(target):0
   // Release the wind-up when the target moves into reach or behind cover.
   if(gap<2.8)windTime=Math.min(windTime,Math.max(0,elapsed-.18*duration[action]))
   const ramp=T.MathUtils.smoothstep
   airWind=target&&windTime>0?ramp(elapsed,0,.062)*(1-ramp(elapsed,.078,.164)):0
   airDrive=target&&!attackDelivered?ramp(gap,1.9,5.5)*ramp(elapsed,.063,.149)*(1-ramp(phase,.32,.475)):0
   airReturn=recoil.lengthSq()?ramp(phase,.48,.635)*(1-ramp(phase,.7,.98)):0
   if(airDrive>.46&&!jetFired){
      jetFired=true;sound.trick('intercept')
      for(const foot of hero.feet)fx.flash(foot.getWorldPosition(new V()),kit.color,1.21,.12)
   }
 }
 function pursuit(dest,dt){
   // Modify velocity only. main.motion still sweeps boots and torso for
   // each physics step and remains the sole owner of world coordinates.
   dest.multiplyScalar(.048)
   if(!attackDelivered&&target){
     const d=target.clone().sub(eye())
     const gap=d.length()-(kneeDrive?.958:1.36)
     const burst=windTime>0?T.MathUtils.smoothstep(elapsed,.06,.139):1
     const speed=clamp(gap*12,-3,40)*burst
     dest.addScaledVector(d.normalize(),speed)
     dest.y+=airWind*1.76
   }else if(attackDelivered)dest.addScaledVector(recoil,airReturn)
   vel.lerp(dest,1-Math.exp(-dt*20))
 }
 function input(k,yaw,grounded=false){
    if(hp<=0)return
    if(k==='Tab'&&incidents.active){
       focused=!focused;notify(focused?'Target focus   /   On':'Target focus   /   Off',.88);return
    }
    if(k==='KeyE'&&carrying){
      if(action==='carry'||(action==='lift'&&phase>.8))change('airdrop')
      return
    }
    if(k==='KeyT'){
      if(action==='carry'||(action==='lift'&&phase>.51)){change('throw');sound.combat('throw')}
      else if(!launched&&!carrying&&free()){
        carrying=city.grab(eye(),heading,(o,d,l)=>{const h=trace(o,d,l,.05);return !h||h.distance>l-2.61})
        if(!carrying){notify('Face a nearby car',1.2);return}
        const c=city.cargo;liftOrigin.set(c.x,c.y,c.z);cargoPos.copy(liftOrigin);spin=0
        change('lift');sound.combat('lift');alarm(cargoPos,21)
      }
      return
    }
    if(carrying)return
    if(k==='KeyL'&&cd.dodge<=0&&(free()||combo.includes(action)&&phase>.51||intercept&&phase<.32||action==='hurt')){
      if(grounded&&pressed('KeyS')){
        // Travel along the facing at push-off. Looking around mid-roll
        // does not change direction or steer through an obstacle.
        evadeDir.set(Math.sin(yaw),0,Math.cos(yaw))
        change('backroll');cd.dodge=1.08;queued=false
        sound.trick('backroll');return
      }
      dodgeSide=pressed('KeyA')?-1:pressed('KeyD')?1:-dodgeSide
      change('dodge');cd.dodge=.82;sound.trick('dodge',dodgeSide);queued=false;return
    }
    if(k==='KeyK'&&free()){parry=.195;change('block');return}
    if(k==='KeyJ'){
      if(free())jab()
      else if(combo.includes(action)&&phase>.28)queued=true
      return
    }
    const skill=moveSkills[Number(k.slice(-1))-1]
    if(k.startsWith('Digit')&&skill&&free()&&cd[skill]<=0){
      change(skill)
      if(skill==='sweep'){queued=false;sound.combat('charge')}
      cd[skill]=[3.5,4.6,0,6.8][moveSkills.indexOf(skill)]
    }
 }
 function free(){return ['idle','pulse','beam','block','launch'].includes(action)}
 function startAction(a){
    if(!hp||carrying||(!free()&&!['slam'].includes(a)))return false
    change(a);return true
 }
 function move(dest,dt){
   if(!hp){dest.setScalar(0);vel.setScalar(0);return}
   if(action==='somersault'){
      dest.multiplyScalar(T.MathUtils.smoothstep(phase,.63,.94))
   }else if(action==='backroll'){
      const drive=T.MathUtils.smoothstep(phase,.016,.187)*(1-T.MathUtils.smoothstep(phase,.57,.956))
      dest.lerp(evadeDir.clone().multiplyScalar(10.85*drive),1-T.MathUtils.smoothstep(phase,.864,1))
   }else if(action==='dodge'){
      dest.copy(lateral).multiplyScalar(dodgeSide*(5+11*Math.sin(phase*Math.PI)))
      if(phase<.2)vel.addScaledVector(lateral,dodgeSide*Math.max(0,11-vel.dot(lateral)*dodgeSide)*Math.min(1,dt*38))
   }else if(combo.includes(action)){
      if(air&&(intercept||windTime||recoil.lengthSq())){pursuit(dest,dt);return}
      dest.multiplyScalar(.23)
      if(target&&phase<.48){
        const d=target.clone().sub(eye())
        if(!air)d.y=0
        const reach=Math.min(15,Math.max(0,d.length()-1.28)*10)
        dest.addScaledVector(d.normalize(),reach)
        vel.lerp(dest,Math.min(1,dt*21))
      }else if(!target)dest.addScaledVector(heading,2.4*Math.sin(Math.PI*phase))
   }else if(action==='airdrop'&&air){
      dest.multiplyScalar(.21)
      // Let the jets lift the load, then push the pilot off the release path.
      dest.y+=3.8*Math.sin(Math.PI*clamp(phase/.44,0,1))
      dest.addScaledVector(heading,-5*Math.sin(Math.PI*clamp((phase-.39)/.43,0,1)))
   }else if(['block','throw','hurt'].includes(action))dest.multiplyScalar(.36)
   else if(carrying)dest.multiplyScalar(.48)
 }
 function update(dt,state){
    kit=state.kit;air=state.flying;age+=dt
    if(action==='sweep'&&elapsed<.38775&&elapsed+dt>=.38775)sound.combat('sweep')
    elapsed+=dt;phase=Math.min(1,elapsed/duration[action])
    // Let the knee rise before the jets ignite, then keep the fist cocked
    // until the last tenth of a second of the intercept.
    if(windTime&&phase>.18)phase=clamp((elapsed-windTime)/duration[action],.18,1)
    for(const k in cd)cd[k]-=dt
    if(!hp)return
    invuln-=dt;parry-=dt;chainLife-=dt;grace-=dt;bruised-=dt
    if(bruised<=0)hp=Math.min(100,hp+dt*5.2)
    if(chainLife<=0)chain=0
    if(kneeDrive&&connected&&phase>.614&&air&&rebound()){
      queued=false;chain=chainLife=0;change('somersault')
    }
    // A held salvo may have arrived while the rebound still owned the pose.
    // Reuse the normal input path so the cooldown starts on actual release.
    if(action==='somersault'&&phase>.712){
       if(pressed('Digit2')&&cd.salvo<=0){
          change('idle')
          input('Digit2',state.yaw)
       }else if(state.beam)change('idle')
    }
    if(action==='flame'){
      phase=Math.min(.71,phase)
      if(elapsed>3.1||!pressed('Digit3')&&elapsed>.29){cd.flame=elapsed>2?2.45:.61;change('idle')}
    }
    if(action==='block'&&!pressed('KeyK'))change('idle')
    if(action==='beam'&&!state.beam)change('idle')
    if(phase>=1&&!['idle','carry','block','beam','flame'].includes(action)){
      if(action==='lift')change('carry')
      else if(combo.includes(action)&&queued)jab()
      else change('idle')
    }
    if(action==='idle'||action==='pulse'&&phase>.8){
       if(pressed('KeyJ'))jab()
       else if(pressed('KeyK'))change('block')
       else if(state.beam)change('beam')
       else if(pressed('Digit3')&&cd.flame<=0)change('flame')
    }
    if(combo.includes(action)&&(intercept||windTime||recoil.lengthSq()))airStrike()
    const nearby=focused||incidents.active&&assist(eye(),heading,11,-1)
    stance=lerp(stance,+!!(nearby||combo.includes(action)||action==='block'),1-Math.exp(-dt*9))
    focusPoint=focused?assist(eye(),heading,65,.05):null
    if(combo.includes(action)&&target&&phase<.6)focusPoint=target
    if(focusPoint){
       const d=focusPoint.clone().sub(eye())
       const angle=Math.atan2(-d.x,-d.z)-state.yaw
       const horizontal=Math.hypot(d.x,d.z)
       if(!intercept||horizontal>.38)state.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*(focused?11:22)))
       if(focused||intercept)state.pitch=lerp(state.pitch,Math.atan2(d.y-.46,horizontal+3.6),1-Math.exp(-dt*7))
    }
 }
 function punch(){
   const i=combo.indexOf(action),glove=i===2?1:(kit.gauntlet??1)
   const range=i>=2?2.94:2.55+(glove-1)*.52
   const pt=intercept?.point??assist(eye(),heading,range,.13)
   const d=pt?pt.clone().sub(eye()).normalize():heading.clone()
   const h=aimTrace(eye(),d,range,.17)
   if(!h)return
   if(h.enemy){
     const loss=incidents.damage(h.enemy,[24,30,51,54][i]*kit.damage*glove,d,action,h.point)
     if(air&&loss>0){
       airHits++;connected=true
       if(i>=2){
         // Leave a clear horizontal gap even when hitting a jet above us.
         recoil.copy(d).lerp(heading,.43).setY(0).normalize().multiplyScalar(-6.2)
         recoil.y=2.3-1.1*d.y
       }
     }
   }
   else if(breakAt(h.point,[1.34,1.59,2.5,2.32][i]*kit.damage*Math.sqrt(glove),d))debris.hit(h.point,h.normal,.35)
   fx.hit(h.point,h.normal,.32*glove);fx.flash(h.point,kit.color,1.62*glove,.12)
   if(glove>1)fx.wave(h.point,2.16)
   else if(i>=2)fx.wave(h.point,1.84)
   sound.combat('hit',action);kick(i>=2?.114:.066,.065,i>=2?.052:.026)
 }
 function carryFrame(dt,yaw){
    if(!city.cargo){carrying=launched=false;return}
    if(carrying){
       // Attach the chassis to the two palms after the skeletal pass. The
       // underbody sits about half a metre below the car object's centre.
       const palms=hero.palms.map(p=>p.getWorldPosition(new V()))
       const above=palms[0].clone().lerp(palms[1],.5)
       above.y=Math.max(pos.y+2.67,Math.max(palms[0].y,palms[1].y)+.558)
       if(action==='lift')above.lerp(pos.clone().addScaledVector(up,3),1-T.MathUtils.smoothstep(phase,.48,.96))
       if(action==='lift'){
         const f=1-(1-phase)**3
         cargoPos.copy(liftOrigin).lerp(above,f);cargoPos.y+=.86*Math.sin(f*Math.PI)
       }else cargoPos.copy(above)
       if(action==='airdrop'){
         const axis=new V(-Math.sin(yaw),0,-Math.cos(yaw))
         const push=T.MathUtils.smoothstep(phase,.3,.445)
         // Carry the vehicle clear of the visor before it starts to fall.
         cargoPos.addScaledVector(axis,push*.91)
         cargoPos.y=lerp(cargoPos.y,Math.max(pos.y+2.22,Math.max(palms[0].y,palms[1].y)+.649),push)
         if(phase>=.46){
            carrying=false;launched=true;flight=spin=0
            cargoDir.copy(axis).multiplyScalar(15.6).addScaledVector(down,35)
            sound.combat('throw')
            for(const palm of palms)fx.flash(palm,kit.color,1.56,.119)
            kick(.098,.079)
         }
       }else if(action==='throw'){
         cargoPos.addScaledVector(heading,phase*.63)
         if(phase>=.42){
            carrying=false;launched=true;flight=0;spin=0
            const point=assist(eye(),heading,39,.85)??trace(camera.position,heading,90,0,true)?.point
            cargoDir.copy(point?point.clone().sub(cargoPos).normalize():heading).multiplyScalar(44)
            cargoDir.y+=1.17
            fx.wave(cargoPos,2.5);kick(.09,.083)
         }
       }
       if(carrying){
         for(const palm of palms)fx.flash(palm,kit.color,.46,.085)
         city.positionCargo(cargoPos,yaw,Math.sin(age*3.4)*.034);return
       }
    }
    if(launched){
       flight+=dt;spin+=dt*4.2;cargoDir.y-=14.5*dt
       const axis=cargoDir.clone().normalize(),travel=cargoDir.length()*dt
       const h=aimTrace(cargoPos,axis,travel+.17,.86,true)
       cargoPos.addScaledVector(axis,h?Math.max(0,h.distance-.08):travel)
       city.positionCargo(cargoPos,Math.atan2(-axis.x,-axis.z),spin)
       if(h||flight>=4){
          city.releaseCargo(axis.clone().multiplyScalar(-2));launched=false
          const at=h?.point??cargoPos
          breakAt(at,5.25,axis);debris.hit(at,h?.normal??up,.91)
          if(incidents.active)incidents.area(at,6,118,axis,'throw')
          fx.hit(at,h?.normal??up,1.27);kick(.116,.16);sound.impact()
       }
    }
 }
 function render(dt,yaw){
    if(!hp){indicators();return}
    if(combo.includes(action)&&!attackDelivered&&phase>=.48){punch();attackDelivered=true}
    carryFrame(dt,yaw)
    effects.update(dt,{action,phase,camera,heading,kit,time:age})
    if(incidents.active){
       incidents.update(dt,pos,yaw,air)
       const n=incidents.stats().clears
       if(n>clears){hp=Math.min(100,hp+32);clears=n}
    }
    indicators()
 }
 function indicators(){
    const hpEl=by('hpText'),label=String(Math.ceil(hp))
    if(hpEl.textContent!==label)hpEl.textContent=label
    by('health').style.transform='scaleX('+hp/100+')'
    for(const [i,id] of ['coreSkill','swarmSkill','burnSkill','sweepSkill'].entries()){
       const item=by(id),k=moveSkills[i];item.classList.toggle('hot',action===k)
       const digit=cd[k]>0?cd[k].toFixed(1):String(i+1)
       if(item.lastElementChild.textContent!==digit)item.lastElementChild.textContent=digit
    }
 }
 return {netHp,netRevive,incidents,aimTrace,sight,assist,hit,hurt,input,update,move,render,start,reset,clear,startAction,
   get state(){return {action,phase,kneeDrive,stance,dodgeSide,airWind,airDrive,airReturn}},get dead(){return hp<=0},get label(){return names[action]},
   get canFire(){return hp>0&&['idle','pulse','beam','launch'].includes(action)},
   get rangedFire(){return action==='beam'||moveSkills.includes(action)},
   get busy(){return !free()||carrying||action==='block'},get holding(){return carrying},
   stats:()=>({action,phase,hp,cd:{...cd},focused,commands,carrying,launched,kneeDrive,airHits,airWind,airDrive,airReturn,...effects.stats(),patrol:incidents.stats()})}
}
