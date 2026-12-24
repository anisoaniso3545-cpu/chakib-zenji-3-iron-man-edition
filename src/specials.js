import {beamFactory,coreFlux,wakes,showParticle} from './fx32.js'
import * as T from 'three'
const V=T.Vector3,up=new V(0,1,0),cyan=0x75edff,white=0xfaffff
const clamp=T.MathUtils.clamp
const add={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}
const strand=new V()
function fillRod(mesh,a,b,r){
  const u=strand.subVectors(b,a)
  mesh.visible=u.lengthSq()>.0001
  if(!mesh.visible)return
  mesh.position.copy(a).lerp(b,.5)
  mesh.scale.set(r,u.length(),r)
  mesh.quaternion.setFromUnitVectors(up,u.normalize())
}
export function specials({scene,hero,sound,fx,trace,hit,assist,patrol}){
 const group=new T.Group();scene.add(group)
 const ball=new T.IcosahedronGeometry(1,2)
 const ring=new T.TorusGeometry(1,.018,6,40)
 function glow(geo,color,opacity=1){
   const o=new T.Mesh(geo,new T.MeshBasicMaterial({...add,color,opacity}))
   group.add(o);o.visible=false;return o
 }
 const light=new T.PointLight(0xffcc88,0,9);group.add(light)
 const radiance=beamFactory(group),flux=coreFlux(group)
 const core=radiance.make('Core beam'),charging=glow(ball,white)
 const forward=new V(0,0,1),origin=new V()
 const fans=wakes(group,2,true),vapor=wakes(group,6)
 const blades=hero.palms.map((_,i)=>{
   const beam=radiance.make('Sweep '+i)
   beam.material.uniforms.ink.value.setHex(0xff1431)
   beam.material.uniforms.drive.value.set(5.2,1.8,1.05)
   const flare=glow(ball,0xffb49b),halo=glow(ring,0xff3446)
   return {beam,flare,halo,struck:new Set(),cut:-1,last:new V()}
 })
 let previous=null
 function clearSweep(){
   previous=null
   for(const blade of blades){blade.struck.clear();blade.cut=-1}
 }
 function hideSweep(){
   for(const {beam,flare,halo} of blades){
     beam.visible=false
     flare.visible=halo.visible=false
   }
 }
 function sweep(phase,time){
   const start=.235,end=.862,range=32
   if(previous&&phase<previous.phase)clearSweep()
   const hands=hero.palms.map(p=>p.getWorldPosition(new V()))
   const center=hands[0].clone().lerp(hands[1],.5)
   const axis=hands[0].clone().sub(center).setY(0)
   const pose={phase,hands,center,arm:axis.length(),angle:Math.atan2(axis.z,axis.x)}
   const prior=previous?.arm>.42?previous:pose
   previous=pose
   const live=phase>=start&&phase<=end
   const charge=T.MathUtils.smoothstep(phase,.035,start)*(1-T.MathUtils.smoothstep(phase,end,.94))
   if(charge>0){
     light.color.setHex(0xff1431);light.position.copy(center);light.intensity=charge*(2.5+.7*Math.cos(time*29))
     for(const [i,palm] of hands.entries()){
       const {flare,halo}=blades[i]
       flare.visible=true;flare.position.copy(palm)
       flare.scale.setScalar(charge*(.058+.007*Math.sin(time*78+i)))
       fx.flash(palm,0xff1736,charge*(live?.93:.72),.052)
       if(live){
         const d=axis.clone().normalize().multiplyScalar(i?-1:1)
         halo.visible=true;halo.position.copy(palm).addScaledVector(d,.067)
         halo.quaternion.setFromUnitVectors(forward,d)
         halo.scale.setScalar(.095+.014*Math.sin(time*43+i))
       }
     }
   }
   if(phase<start||prior.phase>end||pose.arm<.42)return
   const enter=prior.phase<start||!stage
   if(!stage){stage=1;reports.sweep++}
   // Sweep the intervening arc, including the portions of the first and
   // last frame inside the active interval. The short angular delta also
   // handles wraps through +/-pi. Interpolating palm XYZ directly would
   // shorten the arms and send rays through the chest on a slow frame.
   const delta=pose.angle-prior.angle,turn=Math.atan2(Math.sin(delta),Math.cos(delta))
   const span=phase-prior.phase
   const begin=span?clamp((start-prior.phase)/span,0,1):1
   const finish=span?clamp((end-prior.phase)/span,0,1):1
   const travel=(range+Math.max(pose.arm,prior.arm))*Math.abs(turn)+center.distanceTo(prior.center)
   const steps=Math.max(1,Math.ceil(travel*(finish-begin)/.56))
   const enemies=patrol?.()??true
   for(let j=enter&&finish>begin?0:1;j<=steps;j++){
     const f=T.MathUtils.lerp(begin,finish,j/steps)
     const theta=prior.angle+turn*f,arm=T.MathUtils.lerp(prior.arm,pose.arm,f)
     const t=prior.phase+span*f
     origin.copy(prior.center).lerp(center,f)
     for(let i=0;i<2;i++){
       const blade=blades[i],s=i?-1:1
       // Between cut opportunities only an enemy or the final visible
       // segment can consume a result. In patrol keep the full arc.
       if(!enemies&&j!==steps&&t-blade.cut<.046)continue
       const dir=new V(s*Math.cos(theta),0,s*Math.sin(theta))
       const a=origin.clone().addScaledVector(dir,arm)
       a.y=T.MathUtils.lerp(prior.hands[i].y,hands[i].y,f)
       dir.y=-.043;dir.normalize()
       const h=trace(a,dir,range,.13,true)
       if(h){
         // One contact per opponent and per hand. Space out scenery
         // cuts independently so frame rate cannot multiply damage.
         if(h.enemy&&!blade.struck.has(h.enemy)){
           blade.struck.add(h.enemy);reports.sweepHits++
           hit({...h,dir,radius:2.4,damage:47,type:'sweep'})
         }else if(!h.enemy&&t-blade.cut>=.046&&(blade.cut<0||blade.last.distanceToSquared(h.point)>5.76)){
           blade.cut=t;blade.last.copy(h.point);reports.sweepCuts++
           hit({...h,dir,radius:2.4,damage:47,type:'sweep'})
         }
       }
       if(j===steps&&live){
         const b=h?.point??a.clone().addScaledVector(dir,range)
         const pulse=1+.1*Math.sin(time*71+i)
         blade.beam.material.uniforms.detail.value=fx.detail??1
         radiance.draw(blade.beam,a,b,pulse*.075,time+.23*i)
         fx.pressure?.(a,b,0xff1431,pulse*.123,.66,0,time+.23*i,2,1.15)
         if(fx.detail!==0)fans.push(i,a,b,time)
         if(h)fx.flash(b,0xff875c,.82,.055)
       }
     }
   }
 }
 const dart=new T.OctahedronGeometry(1)
 const tailAxis=new V(),tailSide=new V(),tailPoint=new V(),trajectory=new V(),axis=new V()
 const rockets=Array.from({length:6},(_,i)=>{
    const exhaust=radiance.make('Salvo jet '+i)
    exhaust.material.uniforms.ink.value.setHex(0xff721a)
    exhaust.material.uniforms.drive.value.set(8,1.35,-.67)
    return {o:glow(dart,0xfff3d9),exhaust,slot:i,goal:new V(),
      pos:new V(),vel:new V(),active:false,clock:0,embers:0}
 })
 // Twin asymmetric flame fronts advect downstream from the palms. The hot
 // throat stays attached to the wrist. Older gas keeps its own momentum.
 const streamShape=new T.CylinderGeometry(1,1,1,24,36,true)
 const streams=hero.palms.map((_,i)=>{
   const m=new T.Mesh(streamShape,new T.ShaderMaterial({
     ...add,side:T.DoubleSide,uniforms:{clock:{value:0},side:{value:i*11+.45},power:{value:1},range:{value:1},detail:{value:1}},
     vertexShader:`
       uniform float clock,side,power,range;
       varying vec3 plume;
       void main(){
         float t=uv.y,a=uv.x*6.2831853;
         float k=t*1.73*range-clock*27.+side;
         float growth=smoothstep(.04,.64,t);
         float fold=.68*sin(k+3.*a)+.43*sin(k*1.67-5.*a)+.26*cos(k*2.7+7.*a);
         float w=(.054+.33*sqrt(t)+.47*t)*(.95+(.064+.235*growth)*fold);
         vec3 p=position;
         p.xz*=w*power;
         p.xz+=growth*vec2(.165*sin(.64*k),.245*cos(.49*k))*power;
         vec4 q=modelViewMatrix*vec4(p,1.);
         float facing=clamp(abs(dot(normalize(normalMatrix*normal),normalize(-q.xyz))),0.,1.);
         plume=vec3(a,t,facing);
         gl_Position=projectionMatrix*q;
       }`,
     fragmentShader:`
       varying vec3 plume;
       uniform float clock,side,power,range,detail;
       void main(){
         float t=clamp(plume.y,0.,1.);
         float a=plume.x;
         float k=t*2.4*range-clock*37.+side;
         float eddy=.5+.24*sin(k+3.*a+.82*sin(k*.61))+.18*cos(5.*a-k*1.51);
         if(detail>.1)eddy+=detail*(.12*cos(9.*a+k*1.95)+.09*sin(13.*a-k*3.1));
         float fall=1.-smoothstep(.20,1.,t+.42*(.39-eddy));
         float tongue=smoothstep(-.09,.63,eddy-.36*t);
         vec3 c=mix(vec3(1.,.092,.006),vec3(1.,.63,.118),clamp(eddy+.22-1.42*t,0.,1.));
         c=mix(c,vec3(.46,.79,1.),1.-smoothstep(.012,.148,t));
         float energy=(.21+.53*tongue)*fall*(.34+.66*plume.z)*power;
         gl_FragColor=vec4(c,energy*smoothstep(.05,.52,1./gl_FragCoord.w));
       }`
   }))
   m.name='Fire jet '+i
   m.material.forceSinglePass=true
   group.add(m);m.visible=false;return m
 })
 const N=420,points=new T.BufferGeometry()
 const positions=new Float32Array(N*3),life=new Float32Array(N)
 const attr=(name,arr,size)=>points.setAttribute(name,new T.BufferAttribute(arr,size).setUsage(T.DynamicDrawUsage))
 attr('position',positions,3);attr('heat',life,1)
 const jets=new T.Points(points,new T.ShaderMaterial({
   ...add,uniforms:{scale:{value:1},clock:{value:0},detail:{value:1}},vertexShader:`
    uniform float scale,detail;attribute float heat;varying float h;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);h=heat;
      gl_Position=projectionMatrix*p;
      gl_PointSize=min(144.+136.*detail,scale*projectionMatrix[1][1]*(.253+1.33*pow(max(0.,1.-heat),.72))/max(.05,-p.z));}`,
   fragmentShader:`
    varying float h;uniform float clock,detail;
    void main(){
      if(h<=.0)discard;
      vec2 uv=gl_PointCoord*2.-1.;
      float r=length(uv);
      if(detail>.1){
        float a=atan(uv.y,uv.x+.00001);
        r+=.057*sin(a*4.+h*31.)+.045*sin(a*7.-clock*14.+h*24.)+.024*cos(a*11.);
      }
      float b=(1.-smoothstep(.05,.98,r))*smoothstep(.01,.44,h);
      vec3 c=mix(vec3(.86,.053,.001),vec3(1.,.51,.052),smoothstep(.3,.92,h));
      c=mix(c,vec3(.69,.88,1.),smoothstep(.91,1.,h));
      gl_FragColor=vec4(c,b*(.38-.12*detail)*smoothstep(.04,.4,1./gl_FragCoord.w));}`
 }))
 jets.name='Fire jet eddies'
 const bufferSize=new T.Vector2()
 jets.onBeforeRender=renderer=>{
   const target=renderer.getRenderTarget()
   jets.material.uniforms.scale.value=.5*(target?.height??renderer.getDrawingBufferSize(bufferSize).y)
 }
 jets.frustumCulled=false;group.add(jets)
 const perturb=new V()
 const cloud=Array.from({length:N},()=>({p:new V(),v:new V(),age:0,end:0}))
 let tail=0,emit=0,stage=0,prev='',tick=0,reports,smouldering=false
 function reset(){
   // Keep the light count identical during menu precompilation and flight.
   for(const a of group.children)a.visible=a===light
   for(const p of cloud)p.end=0
   for(const r of rockets)r.active=false
   prev='';tick=emit=tail=stage=0;light.intensity=0;life.fill(0);smouldering=false
   clearSweep();fans.clear();vapor.clear()
   reports={chest:0,salvo:0,flame:0,sweep:0,sweepHits:0,sweepCuts:0}
 }
 function aim(o,heading,camera,dist,help){
   const h=trace(camera.position,heading,dist,0,true)
   const soft=help?assist(o,heading,Math.min(70,dist),.94):null
   const goal=soft??h?.point??camera.position.clone().addScaledVector(heading,dist)
   return goal.clone().sub(o).normalize()
 }
 function update(dt,{action,phase,camera,heading,kit,time}){
   tick-=dt
   if(prev!==action){tick=0;stage=0;prev=action;clearSweep();if(action==='chest')sound.combat('charge')}
   const detail=fx.detail??1
   core.visible=flux.mesh.visible=charging.visible=false
   light.intensity*=Math.exp(-dt*17)
   const c=kit.color||cyan
   hideSweep()
   if(action==='sweep')sweep(phase,time)
   fans.commit(time,detail)
   if(action==='chest'){
     const a=hero.chest.getWorldPosition(new V())
     const d=aim(a,heading,camera,365,true)
     const f=clamp(phase/.42,0,1)
     const u=clamp((phase-.42)/.36,0,1)
     light.color.set(c);light.position.copy(a).addScaledVector(d,.57)
     light.intensity=u<1?8*f*f+18*Math.sin(u*Math.PI):0
     if(phase<.42){
       charging.position.copy(a);charging.visible=true;charging.scale.setScalar(.038+.12*f)
       flux.show(a,d,c,f,time,-1,0,detail)
       fx.flash(a,c,.5+f*.9,.066)
     }else if(u<1){
       if(!stage){stage=1;sound.combat('chest');reports.chest++;fx.wave(a,3)}
       const h=trace(a,d,365,.08,true),b=h?.point??a.clone().addScaledVector(d,365)
       const width=(.83+.18*Math.sin(time*93))*(1-u**4)
       const uCore=core.material.uniforms
       uCore.ink.value.set(c)
       uCore.drive.value.set(1.7,.73+.27*(kit.jet?.[2]??1),.115)
       uCore.detail.value=detail
       radiance.draw(core,a,b,.94*width,time)
       fx.pressure?.(a,b,c,.78*width,1.05*width,u,time,2,.81)
       flux.show(a,d,c,width,time,u,a.distanceTo(b),detail)
       fx.flash(a,c,2.1,.04)
       if(tick<=0){
          if(h)hit({...h,dir:d,radius:7.3,damage:47,type:'chest'})
          tick=.085
       }
     }
   }
   if(action==='salvo'){
     while(stage<6&&phase>=.35+stage*.066){
       const i=stage++,r=rockets[i],sign=i%2?1:-1
       r.active=true;r.clock=0;r.embers=0;r.o.visible=true;reports.salvo++
       hero.shoulders[i%2].getWorldPosition(r.pos)
       const lateral=new V(1,0,0).applyQuaternion(camera.quaternion)
       const d=aim(r.pos,heading,camera,250,true)
       const h=trace(r.pos,d,250,0,true)
       if(h)r.goal.copy(h.point);else r.goal.copy(r.pos).addScaledVector(d,250)
       if(!h?.enemy)r.goal.addScaledVector(lateral,sign*(1+i*.36)).addScaledVector(up,(i%3-1)*1.6)
       r.vel.copy(d).multiplyScalar(15).addScaledVector(up,8+(i%3)*3).addScaledVector(lateral,sign*10)
       r.o.scale.set(.075,.075,.27);fx.flash(r.pos,0xffe6aa,1,.11);sound.combat('salvo',sign)
     }
   }
   for(const r of rockets){
      if(!r.active)continue
      r.clock+=dt;r.embers-=dt
      const d=trajectory.subVectors(r.goal,r.pos),meters=d.length()
      if(r.clock>.071)r.vel.lerp(d.normalize().multiplyScalar(Math.min(119,47+126*r.clock)),1-Math.exp(-dt*17))
      const travel=dt*r.vel.length()
      axis.copy(r.vel).normalize()
      const h=trace(r.pos,axis,travel+.13,.09,true)
      if(h||r.clock>3.1||meters<travel+.14&&r.clock>.1){
         if(h||meters<8)hit({point:h?.point??r.goal,normal:h?.normal??axis.clone().negate(),enemy:h?.enemy,dir:axis.clone(),radius:4.15,damage:42,type:'salvo'})
         r.active=r.o.visible=r.exhaust.visible=false
         continue
      }
      r.pos.addScaledVector(axis,travel)
      r.o.position.copy(r.pos);r.o.quaternion.setFromUnitVectors(forward,axis)
      r.o.rotateZ(r.clock*21)
      tailPoint.copy(r.pos).addScaledVector(axis,-Math.min(2.17,.23+r.clock*16))
      r.exhaust.material.uniforms.detail.value=detail
      radiance.draw(r.exhaust,r.pos,tailPoint,.22,time,.95)
      if(detail!==0){
        tailAxis.subVectors(camera.position,r.pos)
        tailSide.crossVectors(axis,tailAxis)
        if(tailSide.lengthSq()<.00001)tailSide.set(1,0,0)
        vapor.push(r.slot,r.pos,tailSide.setLength(.163),time)
      }
      if(r.embers<0){fx.flash(r.pos,0xff6a17,.81,.17);r.embers=.025}
   }
   vapor.commit(time,detail)
   for(const m of streams)m.visible=false
   if(action==='flame'&&phase>.115){
     smouldering=true
     emit+=dt*648
     const count=Math.floor(emit);emit-=count
     const a=hero.palms.map(o=>o.getWorldPosition(new V())),d=aim(a[0],heading,camera,16,true)
     const center=a[0].clone().lerp(a[1],.5)
     const h=trace(center,d,15,.16,true),len=h?.distance??15
     const endpoint=center.clone().addScaledVector(d,len)
     streams.forEach((m,i)=>{
       fillRod(m,a[i],endpoint,Math.min(1,.34+len*.063))
       const u=m.material.uniforms
       u.clock.value=time
       u.power.value=T.MathUtils.smoothstep(phase,.1,.207)
       u.range.value=len
       u.detail.value=detail
     })
     light.position.copy(center).addScaledVector(d,1.16);light.color.setHex(0xff721d);light.intensity=31+7*Math.cos(time*51)
     if(tick<=0){
       reports.flame++
       if(h)hit({...h,dir:d,radius:2.35,damage:15,type:'flame'})
       tick=.094
     }
     for(let j=0;j<count;j++){
       const p=cloud[tail++%N]
       p.age=dt*j/Math.max(1,count);p.end=.017+len/35
       p.v.copy(d).multiplyScalar(35).add(perturb.randomDirection().multiplyScalar(1+Math.random()*2.9))
       p.p.copy(a[j%2]).addScaledVector(p.v,p.age-dt)
     }
   }
   if(!smouldering)return
   let alive=0
   smouldering=false
   for(let i=0;i<N;i++){
     const p=cloud[i]
     if(p.age>=p.end)continue
     p.age+=dt;p.p.addScaledVector(p.v,dt);p.v.y+=dt*6.7
     smouldering=true
     if(!showParticle(i,detail))continue
     p.p.toArray(positions,alive*3);life[alive++]=Math.max(0,1-p.age/p.end)
   }
   jets.visible=alive>0
   if(alive){
     jets.material.uniforms.clock.value=time
     jets.material.uniforms.detail.value=detail
     points.setDrawRange(0,alive)
     points.attributes.position.needsUpdate=points.attributes.heat.needsUpdate=true
   }
 }
 reset()
 return {update,reset,stats:()=>({...reports,cloud:jets.visible,active:rockets.filter(r=>r.active).length})}
}
