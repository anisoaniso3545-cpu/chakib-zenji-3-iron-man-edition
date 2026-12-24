import * as T from 'three'
const V=T.Vector3,up=new V(0,1,0),face=new V(0,0,1)
const additive={transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}
const fieldTime=3.2,fieldRecharge=9,tetherReach=155

// A faceted field with a travelling equator and a wave that starts at the
// impact direction. No separate objects for the individual triangular tiles.
function barrier(scene){
 const geo=new T.IcosahedronGeometry(1,3)
 const count=geo.attributes.position.count,bary=new Float32Array(count*3)
 for(let i=0;i<count;i++)bary[3*i+i%3]=1
 geo.setAttribute('bary',new T.BufferAttribute(bary,3))
 const uniforms={life:{value:0},elapsed:{value:0},impact:{value:1},axis:{value:new V(0,0,1)}}
 const mesh=new T.Mesh(geo,new T.ShaderMaterial({...additive,uniforms,
  vertexShader:`attribute vec3 bary;varying vec3 edge,dir;varying float facing;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    facing=abs(dot(normalize(normalMatrix*position),normalize(p.xyz)));
    dir=position;edge=bary;gl_Position=projectionMatrix*p;
  }`,
  fragmentShader:`varying vec3 edge,dir;varying float facing;
  uniform float life,elapsed,impact;uniform vec3 axis;
  void main(){
    float rim=pow(clamp(1.-facing,0.,1.),2.3);
    vec3 n=normalize(dir);
    float d=min(edge.x,min(edge.y,edge.z));
    float seam=1.-smoothstep(.0,.012+fwidth(d),d);
    float scan=exp(-19.*abs(n.y-sin(elapsed*3.-1.57)));
    float pulse=exp(-10.*abs(length(n-axis)-impact*4.))*(1.-smoothstep(.24,.54,impact));
    vec3 ink=mix(vec3(.028,.55,1.),vec3(.69,1.,1.),rim*.71+scan*.24);
    ink=mix(ink,vec3(1.,.51,.12),pulse);
    float a=.013+rim*.59+seam*(.12+rim*.36)+scan*(.13+.48*seam)+pulse*.89;
    gl_FragColor=vec4(ink,life*a);
  }`
 }))
 mesh.name='Aegis field';mesh.visible=false;mesh.renderOrder=5;scene.add(mesh)
 return {mesh,uniforms}
}
function cable(scene){
 const clock={value:0},length={value:0}
 const beam=new T.Mesh(new T.CylinderGeometry(1,1,1,10,1,true),new T.ShaderMaterial({
  ...additive,uniforms:{clock,lengthM:length},
  vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 coord;uniform float clock,lengthM;
    void main(){
      float travel=coord.y*lengthM+clock*35.;
      float pulse=pow(.5+.5*cos(.94*travel),12.);
      float stripe=pow(.5+.5*cos(12.566*coord.x+travel*2.7),3.);
      vec3 color=mix(vec3(.056,.67,1.),vec3(.79,1.,1.),stripe*.62+pulse*.38);
      gl_FragColor=vec4(color,.31+.53*stripe+pulse*.4);
    }`
 }))
 const anchor=new T.Mesh(new T.TorusGeometry(1,.052,6,40),new T.MeshBasicMaterial({...additive,color:0x9dfaff}))
 const core=new T.Mesh(new T.IcosahedronGeometry(.12,1),new T.MeshBasicMaterial({...additive,color:0xffe6af}))
 beam.name='Flux tether';anchor.name='Magnetic anchor'
 for(const obj of [beam,anchor,core]){obj.visible=false;obj.renderOrder=4;scene.add(obj)}
 return {beam,anchor,core,clock,length}
}
export function equipment({scene,hero,pos,vel,eye,camera,trace,heading,notify,fx,sound,recharge}){
 const field=barrier(scene),rope=cable(scene)
 const hitPoint=new V(),surface=new V(),dir=new V(),palm=new V(),probe=new V()
 let remaining=0,reserve=0,fieldCD=0,tetherCD=0,impact=1,link=null,elapsed=0,check=0,absorbed=0
 const guard=document.getElementById('fieldSkill'),hook=document.getElementById('tetherSkill')
 function label(el,active,cd,key){
   el.classList.toggle('hot',active)
   const s=cd>0?cd.toFixed(1):key
   if(el.lastElementChild.textContent!==s)el.lastElementChild.textContent=s
 }
 function release(silent=false){
   if(link===null)return
   if(!silent)sound.combat('unlink')
   link=null;tetherCD=1.15
   rope.beam.visible=rope.anchor.visible=rope.core.visible=false
 }
 function clear(reset=false){
   release(true);remaining=reserve=0;field.mesh.visible=false
   if(reset){absorbed=0;fieldCD=tetherCD=0}
 }
 function shield(){
   if(fieldCD>0)return
   remaining=fieldTime;fieldCD=fieldRecharge;reserve=3;impact=1
   sound.combat('field');notify('Aegis field   /   3 charges',1.05)
 }
 function intercept(from){
   if(remaining<=0||!reserve)return false
   const axis=field.uniforms.axis.value
   if(from)axis.copy(from).normalize().negate()
   else axis.copy(heading)
   impact=0;reserve--;absorbed++
   recharge(.2)
   fx.flash(eye().addScaledVector(axis,1.37),0x6eeaff,1.47,.15)
   sound.combat('absorb')
   notify('Absorbed   /   '+reserve+' left',.68)
   if(!reserve)remaining=Math.min(remaining,.21)
   return true
 }
 function attach(){
   if(link!==null||tetherCD>0)return false
   // Pick along the reticle, then verify the chest has a clear path to it.
   // Nothing can latch through a closer roof, traffic or moving wreckage.
   const aim=camera.getWorldDirection(dir)
   const hit=trace(camera.position,aim,tetherReach+6,0,true)
   const o=eye()
   if(!hit?.building||hit.moving||hit.point.distanceTo(o)>tetherReach){
      notify('Aim at a building within '+tetherReach+' m',1.1);return false
   }
   const distance=dir.subVectors(hit.point,o).length()
   if(distance<5){notify('Anchor too close',.84);return false}
   const clear=trace(o,dir.normalize(),distance+.3,0,true)
   if(!clear?.building||clear.moving||clear.id!==hit.id||clear.point.distanceToSquared(hit.point)>.45){
     notify('Anchor obstructed',.84);return false
   }
   link=hit.id;surface.copy(hit.normal);hitPoint.copy(hit.point).addScaledVector(surface,.08)
   elapsed=check=0
   fx.flash(hitPoint,0xa7fbff,3.8,.22);sound.combat('link')
   rope.anchor.quaternion.setFromUnitVectors(face,surface)
   rope.anchor.position.copy(hitPoint);rope.core.position.copy(hitPoint)
   return true
 }
 function tick(dt){
   fieldCD=Math.max(0,fieldCD-dt);tetherCD=Math.max(0,tetherCD-dt)
   remaining=Math.max(0,remaining-dt);impact+=dt
   if(!remaining)reserve=0
   if(link===null)return
   elapsed+=dt;check-=dt
   if(elapsed>2.65)return release()
   if(check<=0){
     check=.05
     const o=eye(),distance=probe.subVectors(hitPoint,o).length()
     const h=trace(o,probe.normalize(),distance+.38,0,true)
     if(!h?.building||h.moving||h.id!==link||h.point.distanceToSquared(hitPoint)>.48)release()
   }
 }
 // Acceleration only. Normal swept body collisions still own displacement.
 // Preserve tangential motion so releasing the tether can sling the suit.
 function pull(dt){
   if(link===null)return
   const d=dir.subVectors(hitPoint,eye()).length()
   if(d<3.6||d>tetherReach+6){release();return}
   dir.normalize()
   const goal=Math.min(92,Math.sqrt(Math.max(0,370*(d-3))))
   const diff=goal-vel.dot(dir)
   vel.addScaledVector(dir,T.MathUtils.clamp(diff,-dt*280,dt*356))
 }
 function draw(){
   const on=remaining>0,latched=link!==null
   field.mesh.visible=on
   if(on){
     const u=field.uniforms,age=fieldTime-remaining
     u.elapsed.value=age;u.impact.value=impact
     u.life.value=T.MathUtils.smoothstep(age,0,.13)*T.MathUtils.smoothstep(remaining,0,.32)
     field.mesh.position.copy(pos);field.mesh.position.y+=1.02
     field.mesh.scale.setScalar(1.43*(.64+.36*T.MathUtils.smoothstep(age,0,.19))+.02*Math.sin(age*7))
   }
   if(latched){
     const {beam,anchor,core}=rope
     beam.visible=anchor.visible=core.visible=true
     hero.palms[0].getWorldPosition(palm)
     const distance=dir.subVectors(hitPoint,palm).length()
     beam.position.copy(palm).lerp(hitPoint,.5)
     beam.quaternion.setFromUnitVectors(up,dir.normalize())
     const width=.044+Math.min(.052,distance*.00072)
     beam.scale.set(width,distance,width)
     anchor.scale.setScalar(.33+.109*(1+Math.sin(elapsed*12))+.011*distance)
     core.scale.setScalar(1+distance*.012)
     rope.clock.value=elapsed;rope.length.value=distance
   }
   label(guard,on,on?remaining:fieldCD,'5')
   label(hook,latched,latched?0:tetherCD,latched?Math.round(pos.distanceTo(hitPoint))+'m':'6')
 }
 return {tick,draw,pull,intercept,shield,attach,release,clear,
   get shieldLife(){return remaining},get latched(){return link!==null},get target(){return link===null?null:hitPoint},
   stats:()=>({remaining,reserve,absorbed,fieldCD,tetherCD,latched:link!==null,target:link,anchor:link===null?null:hitPoint.toArray()})}
}
