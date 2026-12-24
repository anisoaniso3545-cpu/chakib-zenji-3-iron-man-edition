import {pressureField} from './attack34.js'
import {beamFactory,showParticle} from './fx32.js'
import * as T from 'three'
const V=T.Vector3, rand=Math.random
function disc() {
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [s,a] of [[0,1],[.09,.95],[.24,.39],[.55,.08],[1,0]])g.addColorStop(s,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(canvas)
}
// One shared soft, irregular alpha mask, baked once for the impact pool.
// Use a private seed so the mask cannot change any game events.
function dustMask(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')
 let seed=2178
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<60;i++){
   const a=random()*Math.PI*2,r=Math.sqrt(random())*43
   const x=64+Math.cos(a)*r,y=64+Math.sin(a)*r*.77
   const size=Math.min(63-r,7+random()*27)
   const g=ctx.createRadialGradient(x,y,0,x,y,size)
   g.addColorStop(0,'rgba(255,255,255,.42)')
   g.addColorStop(.52,'rgba(255,255,255,.16)')
   g.addColorStop(1,'rgba(255,255,255,0)')
   ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2)
 }
 return new T.CanvasTexture(canvas)
}
export function effects(scene,hero){
 const halo=disc(),fog=dustMask(),add=T.AdditiveBlending
 const ball=new T.SphereGeometry(1,32,18)
 let signature=null,time=0,detail=1,diameter=1,wind=1,rate=1
 const flashes=[],lines=[],particles=[],trails=[]
 const radiance=beamFactory(scene),pressure=pressureField(scene)
 const palm34=new V(),tip34=new V(),laserEnd=new V()
 let lasing=false,beamTime=0
 const palm=new V(),white=new T.Color(0xffffff)
 for(let i=0;i<10;i++)lines.push({a:new V(),b:new V(),life:0,mesh:radiance.make('Pulse '+i)})
 const beams=hero.palms.map((_,i)=>radiance.make('Palm beam '+i))
 function laserTo(end){
  lasing=!!end
  if(lasing)laserEnd.copy(end)
  else beamTime=0
  for(let i=0;i<beams.length;i++){
    const beam=beams[i]
    if(!end){beam.visible=false;continue}
    const u=beam.material.uniforms
    u.ink.value.set(signature??0xff401e)
    u.drive.value.set(2.9/wind,.76+rate*.24,.14)
    u.detail.value=detail
    const start=1-Math.min(1,beamTime*4.4)
    const radius=.232*diameter*(1+.22*start+.055*Math.sin(time*32+i*3))
    radiance.draw(beam,hero.palms[i].getWorldPosition(palm),end,radius,time+.29*i)
  }
 }
 for(const limb of hero.feet) {
   const g=new T.BufferGeometry(),verts=new Float32Array(2*20*3),indices=[],uv=[]
   for(let j=0;j<20;j++){
     if(j>0){const q=j*2;indices.push(q-2,q-1,q,q-1,q,q+1)}
     uv.push(-1,j/19,1,j/19)
   }
   g.setIndex(indices);g.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   const obj=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,transparent:true,blending:add,depthWrite:false,
     uniforms:{strength:{value:0},clock:{value:0},ink:{value:new T.Color(.34,.77,1)}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`varying vec2 v;
       uniform vec3 ink;
       uniform float strength,clock;
       void main(){
         // Exhaust heat diffuses behind a fast turn. Leave the bright
         // origin entirely to the volumetric nozzle shader.
         float y=v.y;
         float fade=smoothstep(.08,.38,y)*(1.-smoothstep(.35,1.,y));
         float flow=sin(21.*y-13.*clock);
         float x=v.x+.12*y*sin(15.*y-clock*7.);
         float crest=abs(x)-.27-.13*flow;
         float profile=exp(-5.4*x*x)+.44*exp(-136.*crest*crest)*(.6+.4*flow);
         gl_FragColor=vec4(ink,strength*profile*fade*smoothstep(1.45,3.8,1./gl_FragCoord.w));
       }`
   }))
   obj.name='Boost wake';obj.material.forceSinglePass=true;obj.frustumCulled=false;obj.visible=false;scene.add(obj)
   trails.push({obj,verts,limb,path:Array.from({length:20},()=>new V()),count:0})
 }
 // Additive glows can be drawn together, regardless of emission order.
 // Keep smoke separate: it needs correct translucent sorting against glass.
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const attribute=()=>new T.InstancedBufferAttribute(new Float32Array(128*4),4).setUsage(T.DynamicDrawUsage)
 const point=attribute(),light=attribute(),stretch=attribute()
 geo.setAttribute('stretch',stretch);geo.setAttribute('centerSize',point);geo.setAttribute('tint',light);geo.instanceCount=0
 const glows=new T.Mesh(geo,new T.ShaderMaterial({
   transparent:true,blending:add,depthWrite:false,toneMapped:false,uniforms:{halo:{value:halo}},
   vertexShader:`attribute vec4 centerSize,tint,stretch; varying vec2 coord; varying vec4 colorLife;
     void main(){
       vec4 p=modelViewMatrix*vec4(centerSize.xyz,1.);
       // Stretch sparks in screen projection along their actual world velocity.
       vec2 delta=(modelViewMatrix*vec4(stretch.xyz,0.)).xy;
       float width=centerSize.w;
       float path=min(8.*width,length(delta)*.014)*stretch.w;
       vec2 dir=length(delta)<.001?vec2(1.,0.):normalize(delta);
       p.xy+=dir*(position.x*(width+path)-path*.26)+vec2(-dir.y,dir.x)*position.y*width;
       coord=uv;colorLife=tint;gl_Position=projectionMatrix*p;
     }`,
   fragmentShader:`uniform sampler2D halo; varying vec2 coord; varying vec4 colorLife;
     void main(){gl_FragColor=vec4(colorLife.rgb,colorLife.a*texture2D(halo,coord).a);}`
 }))
 glows.name='Impact glows';glows.frustumCulled=false;glows.visible=false;glows.renderOrder=2;scene.add(glows)
 function emit(mesh,size,alpha,vel){
   const {position:p,material:{color:c}}=mesh,i=geo.instanceCount++
   if(vel)stretch.setXYZW(i,vel.x,vel.y,vel.z,detail);else stretch.setXYZW(i,0,0,0,0)
   point.setXYZW(i,p.x,p.y,p.z,size);light.setXYZW(i,c.r,c.g,c.b,alpha)
 }
 function sprite(smoke=false){
  if(!smoke)return {position:new V(),material:{color:new T.Color()}}
  const mesh=new T.Sprite(new T.SpriteMaterial({map:fog,transparent:true,depthWrite:false,toneMapped:false}))
  scene.add(mesh);mesh.visible=false;return mesh
 }
 for(let i=0;i<40;i++)flashes.push({mesh:sprite(),life:0})
 for(let i=0;i<120;i++)particles.push({mesh:sprite(i<32),slot:i,smoke:i<32,life:0,vel:new V()})
 const rings=Array.from({length:3},()=>{
   const ring=new T.Mesh(ball,new T.ShaderMaterial({
     uniforms:{age:{value:0},ink:{value:new T.Color()},axis:{value:new V()}},
     vertexShader:`
       varying vec3 n,v,local;
       uniform float age;
       uniform vec3 axis;
       void main(){
         n=normalMatrix*normal;
         local=position;
         float direction=dot(axis,position);
         float curl=sin(20.*direction-age*12.);
         vec4 p=modelViewMatrix*vec4(position*(1.+.014*curl*(1.-age)),1.);
         v=-p.xyz;
         gl_Position=projectionMatrix*p;
       }`,
     fragmentShader:`
       varying vec3 n,v,local;
       uniform float age;
       uniform vec3 ink;
       void main(){
         float facing=abs(dot(normalize(n),normalize(v)));
         float rim=exp(-facing*facing*11.);
         float shoulder=exp(-65.*abs(facing-.34));
         float belt=exp(-37.*abs(local.y-.05*sin(11.*local.z+8.*age)));
         float amount=(.81*rim+.25*shoulder+.21*belt)*(1.-age)*(1.-age);
         gl_FragColor=vec4(mix(ink,vec3(1.),.43*rim),amount*smoothstep(.15,.55,length(v)));
       }`,
     transparent:true,depthWrite:false,side:T.DoubleSide,blending:add
   }))
   ring.material.forceSinglePass=true
   ring.visible=false;ring.name='Pressure front';scene.add(ring)
   return ring
 })
 let ringIndex=0
 const impactLight=new T.PointLight(0xff9a42,0,26);scene.add(impactLight)
 let fl=0,li=0,dust=0,spark=0
 function flash(p,color,size,max){
   const f=flashes[fl++%flashes.length]
   f.life=f.max=max;f.size=size;f.mesh.material.color.set(color);f.mesh.position.copy(p)
 }
 function shot(a,b,laser){
  let s=lines[li++%lines.length]
  s.a.copy(a);s.b.copy(b);s.life=s.max=laser?.12:.119
  const u=s.mesh.material.uniforms
  u.ink.value.set(signature??(laser?0xff532a:0x25d6ff))
  u.drive.value.set(2.2/wind,.7+.3*rate,.16)
  s.width=(laser?.234:.313)*diameter
  flash(a,signature??(laser?0xff6222:0x44e7ff),laser?.5:.8,.075)
 }
 function shatter(p,d) {
   // Impact ribbons are outside the body silhouette. The flash expires
   // before the follow camera reaches the opening, even at full boost.
   const across=new V(d.z,0,-d.x)
   if(across.lengthSq()<.04)across.set(1,0,0)
   across.normalize()
   const other=new V().crossVectors(across,d)
   impactLight.position.copy(p).addScaledVector(d,.4)
   impactLight.color.set(0x9fe0ff);impactLight.intensity=37
   for(let i=0;i<20;i++){
     const a=i*2.39996
     const radial=across.clone().multiplyScalar(Math.cos(a)).addScaledVector(other,Math.sin(a))
     const s=particles[32+(spark++%88)]
     s.mesh.position.copy(p).addScaledVector(radial,1.1+rand())
     s.vel.copy(radial).multiplyScalar(8+rand()*17).addScaledVector(d,17+rand()*19)
     s.life=s.max=.108+rand()*.23
     s.size=.054+rand()*.19
     s.mesh.material.color.set(i%4?0xbbebff:0xffb354)
     if(i%5===0)flash(s.mesh.position,0xbce7ff,1.36,.027)
   }
 }
 function scuff(p,vel){
   const v=vel.clone().setY(0).normalize()
   for(let i=0;i<5;i++){
     const a=particles[32+(spark++%88)],spread=(rand()-.5)*3
     a.mesh.position.copy(p);a.mesh.position.y+=.043
     a.vel.copy(v).multiplyScalar(-.5-rand()*3)
     a.vel.x+=spread*v.z;a.vel.z-=spread*v.x;a.vel.y=.51+rand()*2.2
     a.life=a.max=.059+rand()*.125
     a.size=.032+rand()*.087
     a.mesh.material.color.set(i%2?0xffab4b:0xffe6a3)
   }
 }
 // Short ground-contact wash uses the existing sprite pools. A shallow
 // skirt outruns the descending sparks and fades as the boots lift.
 function wash(p,color,strength,landing){
   const c=p.clone();c.y+=.16
   if(!landing){
     flash(c,color,2.1,.145);flash(c,0xf1ffff,1.31,.087)
     impactLight.position.copy(c);impactLight.color.set(color);impactLight.intensity=28
   }
   for(let i=0;i<22;i++){
     const smoke=i%3===0,a=2.39996*i+.07*rand(),x=Math.cos(a),z=Math.sin(a)
     const s=particles[smoke?(dust++%32):32+(spark++%88)]
     s.mesh.position.copy(c);s.mesh.position.x+=x*.33;s.mesh.position.z+=z*.33
     const v=(smoke?4.6:10.1)*(.57+rand())*strength
     s.vel.set(x*v,smoke?.4+rand()*.63:rand()*1.9+(landing?.7:2),z*v)
     s.max=s.life=smoke?.44+rand()*.41:.117+.13*rand()
     s.size=smoke?strength*(1.3+rand()*1.78):.045+rand()*.074
     s.mesh.material.color.set(smoke?0x998e85:landing?0xffbe71:i%2?color:0xffffff)
   }
 }
 function hit(p,n,scale=1,continuous=false) {
   impactLight.color.set(0xff9a42)
  const flare=p.clone().addScaledVector(n,1.3)
  const spread=continuous?.6:1
  flash(flare,0xff7926,11*scale*spread,continuous?.125:.32);flash(flare,0xffedb5,4.7*scale*spread,continuous?.09:.19)
  impactLight.position.copy(p).addScaledVector(n,2.7);impactLight.intensity=(continuous?144:380)*scale*scale
  for(let j=0;j<(continuous?8:12+scale*4);j++){
   const smoke=j<(continuous?1:3)
   const s=particles[smoke?(dust++%32):32+(spark++%88)]
   s.mesh.position.copy(p).addScaledVector(n,.4)
   s.vel.set(rand()-.5,rand()-.42,rand()-.5).addScaledVector(n,.42).multiplyScalar((smoke?6:24)*(rand()+.45)*scale)
   s.life=s.max=smoke?.85+rand()*.72:.15+rand()*.43
   s.size=(smoke?5+rand()*5:.14+rand()*.48)*scale
   s.mesh.material.color.set(smoke?(rand()<.5?0x857872:0x696362):(rand()<.42?0xff7f21:0xffdba6))
  }
 }
 function wave(p,r){
   const ring=rings[ringIndex++%rings.length],u=ring.material.uniforms
   ring.visible=true;ring.position.copy(p);ring.scale.setScalar(.2)
   ring.userData.r=r
   u.ink.value.set(signature??0x48cfff)
   u.axis.value.set(.31,1,.18).normalize();u.age.value=0
 }
 function clear(){
  laserTo(null);pressure.clear()
  for(const s of particles){s.life=0;if(s.smoke)s.mesh.visible=false}
  for(const s of flashes)s.life=0
  for(const s of lines){s.life=0;s.mesh.visible=false}
  glows.visible=false;geo.instanceCount=0
  for(const t of trails){t.count=0;t.obj.visible=false}
  for(const ring of rings)ring.visible=false
  impactLight.intensity=0;ringIndex=0;time=0
 }
 const trailSide=new V(),tip=new V(),pair=new V(),cameraBack=new V()
 function update(dt,camera,thrust){
   impactLight.intensity*=Math.exp(-16*dt)
   time+=dt
   if(lasing)beamTime+=dt
   for(let i=0;i<2;i++){
     const hand=hero.palms[i],phase=hand.userData.induction||0
     if(phase>.001&&!lasing){
       hand.getWorldPosition(palm34)
       tip34.set(0,0,-1).transformDirection(hand.matrixWorld).add(palm34)
       pressure.strip(palm34,tip34,signature??0x46caff,.167*diameter,.34+.61*phase,phase,time*rate,0,wind)
     }
     if(lasing&&beams[i].visible){
       hand.getWorldPosition(palm34)
       const onset=1-Math.min(1,beamTime*3.1)
       pressure.strip(palm34,laserEnd,signature??0xff401e,.218*diameter,.74+.33*onset,0,
         beamTime*(.81+.19*rate)+i*.149,2,(i?-1:1)*wind)
     }
   }
   for(const ring of rings)if(ring.visible){
     const u=ring.material.uniforms
     const f=u.age.value=Math.min(1,u.age.value+dt*2.1)
     ring.visible=f<1
     ring.scale.setScalar(.2+(ring.userData.r-.2)*(1-(1-f)**1.64))
   }
   for(const s of lines){
    if(s.life<=0){s.mesh.visible=false;continue}
    const fade=s.life/s.max
    s.mesh.material.uniforms.detail.value=detail
    radiance.draw(s.mesh,s.a,s.b,s.width*Math.sqrt(fade),time,Math.sqrt(fade),1-fade)
    pressure.strip(s.a,s.b,s.mesh.material.uniforms.ink.value,s.width,.97*fade,1-fade,time,1,wind)
    s.life-=dt
   }
   pressure.commit(detail)
   geo.instanceCount=0
   for(const s of flashes){
    if(s.life<=0)continue
    emit(s.mesh,s.size*(1.5-.5*s.life/s.max),s.life/s.max);s.life-=dt
   }
   cameraBack.set(0,0,1).applyQuaternion(camera.quaternion)
   for(const s of particles){
    if(s.smoke)s.mesh.visible=s.life>0&&showParticle(s.slot,detail)
    if(s.life<=0)continue
    let f=s.life/s.max
    const size=s.size*(s.smoke?1.2-f:f+.5)
    s.mesh.position.addScaledVector(s.vel,dt)
    if(s.smoke){
      s.mesh.scale.setScalar(size)
      const depth=-tip.subVectors(s.mesh.position,camera.position).dot(cameraBack)
      s.mesh.material.opacity=.39*f*T.MathUtils.smoothstep(depth/Math.max(1,size),.57,1.92)
      s.mesh.material.rotation=s.max*13+f*.42
      if(s.mesh.material.opacity<.003)s.mesh.visible=false
    }else emit(s.mesh,size,f,s.vel)
    s.vel.y+=(s.smoke?4:-23)*dt;s.vel.multiplyScalar(Math.exp(-dt*(s.smoke?1.5:.45)));s.life-=dt
   }
   glows.visible=geo.instanceCount>0
   if(glows.visible)point.needsUpdate=light.needsUpdate=stretch.needsUpdate=true
   const right=trailSide.set(1,0,0).applyQuaternion(camera.quaternion)
   for(const trail of trails){
    const {obj,verts,path,limb}=trail
    if(thrust<.06||detail===0){trail.count=0;obj.visible=false;continue}
    path.unshift(limb.getWorldPosition(path.pop()))
    trail.count=Math.min(20,trail.count+1)
    if(trail.count<2||path[0].distanceToSquared(path[1])>42*42){
      trail.count=1;obj.visible=false;continue
    }
    const speed=path[0].distanceTo(path[1])/Math.max(.0001,dt)
    obj.material.uniforms.clock.value=time*rate
    obj.material.uniforms.strength.value=.148*thrust*T.MathUtils.smoothstep(speed,27,105)
    obj.visible=obj.material.uniforms.strength.value>.001
    if(!obj.visible)continue
    let k=0,dist=0
    for(let j=0;j<20;j++){
      const arc=j*.32
      while(k<trail.count-1&&dist+path[k].distanceTo(path[k+1])<arc){dist+=path[k].distanceTo(path[k+1]);k++}
      const p=tip.copy(path[k]),width=.13+j*.023
      if(k<trail.count-1)p.lerp(path[k+1],Math.min(1,(arc-dist)/Math.max(.0001,p.distanceTo(path[k+1]))))
      pair.copy(p).addScaledVector(right,width).toArray(verts,j*6);pair.copy(p).addScaledVector(right,-width).toArray(verts,j*6+3)
    }
    obj.geometry.attributes.position.needsUpdate=true
   }
 }
 function tint(color,kit){
   signature=color
   const jet=kit?.jet
   diameter=.72+.28*(jet?.[0]??1)
   wind=jet?.[1]??1
   rate=jet?.[2]??1
   for(const trail of trails){
     const c=trail.obj.material.uniforms.ink.value
     if(color===null)c.setRGB(.34,.77,1);else c.set(color).lerp(white,.17)
   }
 }
 function quality(level){
   detail=level==='low'?0:level==='medium'?.49:level==='high'?.77:1
 }
 return {pressure:pressure.strip,wash,shot,laserTo,hit,scuff,shatter,wave,update,clear,flash,tint,quality,get detail(){return detail}}
}
