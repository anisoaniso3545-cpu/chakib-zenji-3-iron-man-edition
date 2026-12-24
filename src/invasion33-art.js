import {relayPanels} from './panels36.js'
import {TILT} from './altitude36.js'
import * as T from 'three'
import {powerLink} from './portal34-flux.js'
import {fallingTowers} from './portal34-fall.js'
import {portal33} from './portal33.js'

const V=T.Vector3, UP=new V(0,1,0)
const {max,min}=Math

// A layered accretion disc. All the flow follows a common spiral to avoid
// texture seams. No screen-space copies, shadow maps or per-frame textures.
function aperture(){
 const disc=new T.Mesh(new T.PlaneGeometry(224,224),new T.ShaderMaterial({
  uniforms:{age:{value:0},seal:{value:0}},
  transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
  vertexShader:`
    varying vec2 coord;
    void main(){
      coord=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec2 coord;
    uniform float age,seal;
    float band(float n,float f){return 1./(1.+n*n*f);}
    void main(){
      float r=length(coord);
      if(r>1.) discard;
      // Distort a radial plasma sheet with two counter-rotating currents.
      // Keep energy below the inner rim so the metal casings read against sky.
      float t=age*.48+seal*2., a=atan(coord.y,coord.x+.00001);
      float s=a+t-1.6*log(.024+r);
      float ripple=sin(s*3.+t)+.5*sin(9.*s-t*3.)+.32*sin(17.*s+t*1.6)+.14*sin(38.*s);
      float d=r-.579-.007*ripple;
      float flow=.5+.5*sin(a*7.+t*3.+r*24.+ripple*1.7);
      float plasma=.5+.5*sin(d*166.+ripple*1.7+sin(a*14.-t)+t*5.);
      float fibre=band(sin(6.*s+ripple*.56+.29*sin(42.*s+t*3.)),65.);
      float sheet=band(sin(82.*r-a*3.-t+1.23*ripple),24.);
      vec3 dust=vec3(.07,.18,.54)*band(d,76.)*(.18+flow+fibre)
               +vec3(.26,.061,.55)*band(d,92.)*(.14+plasma*.55+sheet*.68);
      vec3 edge=vec3(.26,.63,1.44)*band(d,3410.)+vec3(1.33,1.76,2.)*band(d,72000.);
      edge+=vec3(.3,.72,1.5)*band(d+.042+.006*flow,94000.)*(.25+sheet);
      float radial=smoothstep(.03,.25,r)*(1.-smoothstep(.42,.59,r));
      vec3 core=vec3(.12,.22,.52)*(fibre*.19+sheet*.14)*radial;
      vec3 col=vec3(.002,.003,.009)+dust+edge+core;
      // Transition from the particle column to a moving pressure wave.
      // Continue each arm on both faces of the inclined aperture.
      float pressure=1.-smoothstep(.225,.52,seal);
      float rate=age*3.4-r*33.;
      float reach=sin(s*3.+t*6.8125+sin(a*4.-t+r*26.)*.48);
      float pull=band(reach,78.)+.29*band(reach,4.);
      float discharge=band(r,2840.)*2.7+band(r,312.)*.65;
      float wake=pull*(1.-smoothstep(.07,.53,r))*(.48+.38*sin(rate));
      float cone=band(r-.084-.009*sin(rate),740.)*(.25+.42*fibre+.28*flow);
      col+=pressure*(vec3(.36,.65,1.6)*(discharge+wake)+vec3(.32,.08,.56)*(wake+cone));
      col+=vec3(.34,.72,1.18)*seal*seal*3.;
      float alpha=max(1.-smoothstep(.002,.044,d),band(d,870.)*(.41+flow));
      gl_FragColor=vec4(col,alpha*(1.-smoothstep(.65,.82,r)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 }))
 disc.rotation.x=TILT
 disc.renderOrder=1
 const g=new T.BufferGeometry(),pts=[]
 for(let i=0;i<390;i++)pts.push(i*.618034%1,i*.858357%1,i*.943911%1)
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 const stars=new T.Points(g,new T.ShaderMaterial({
  uniforms:disc.material.uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   varying float opacity;
   uniform float age,seal;
   void main(){
    float f=fract(position.x+age*(.13+.14*position.z)+.4*seal);
    float r=59.+f*f*(21.+26.*position.z), a=position.y*6.283-age-.9*f;
    vec3 p=vec3(cos(a)*r,sin(a)*r,(position.z-.5)*f*65.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize=clamp(800.*position.z/max(1.,gl_Position.w),1.,7.);
    opacity=.64*sin(f*3.14159);
   }`,
  fragmentShader:`
   varying float opacity;
   void main(){gl_FragColor=vec4(.45,.75,1.,opacity*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));}`
 }))
 stars.frustumCulled=false
 stars.renderOrder=2
 disc.add(stars)
 return disc
}

export function breachArt(scene,portal,hooks={}){
 const root=new T.Group()
 root.name='Aurora | breach'
 const hole=aperture(),feed=powerLink(root,portal,hole)
 hole.position.copy(portal)
 const casts=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,6),
  new T.MeshBasicMaterial({transparent:true,opacity:.93,depthWrite:false,fog:false,blending:T.AdditiveBlending}),192)
 casts.frustumCulled=false
 casts.instanceMatrix.setUsage(T.DynamicDrawUsage)
 casts.setColorAt(0,new T.Color())
 casts.count=0
 casts.renderOrder=3
 const tool=new T.Object3D(),axis=new V(),color=new T.Color()
 function line(a,b,width,hue,lum=1){
  if(casts.count>=casts.instanceMatrix.count)return
  const length=axis.subVectors(b,a).length()
  if(length<.01)return
  tool.position.lerpVectors(a,b,.5)
  tool.scale.set(width,length,width)
  tool.quaternion.setFromUnitVectors(UP,axis.multiplyScalar(1/length))
  tool.updateMatrix()
  casts.setMatrixAt(casts.count,tool.matrix)
  casts.setColorAt(casts.count++,color.set(hue).multiplyScalar(lum))
 }
 const wave=new T.Mesh(new T.RingGeometry(.968,1,128),
   new T.MeshBasicMaterial({color:0xbfefff,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 wave.rotation.x=Math.PI*.5
 wave.position.copy(portal)
 const {pylons,tick,towerClock,armor}=portal33(hole)
 const panels=relayPanels(scene,pylons,armor,hooks)
 const ruins=fallingTowers(scene,pylons,towerClock,hooks,panels.stripped)
 root.add(ruins.preflight)
 root.add(...pylons,hole,casts,wave)
 const tip=new V(),anchor=new V(),a=new V(),b=new V()
 function start(){
  feed.reset()
  panels.reset();ruins.reset()
  scene.add(root)
  root.visible=false
 }
 function paint(towers,age,close,sealed,units,bolts,orbs,lock,quality='ultra'){
  root.visible=true
  casts.count=0
  const uniform=hole.material.uniforms
  uniform.age.value=age
  uniform.seal.value=min(1,close/1.94)
  tick(age,uniform.seal.value,sealed,quality)
  panels.update(towers,age)
  ruins.update(towers,age,quality)
  hole.visible=close<1.94
  hole.scale.setScalar(max(.001,min(1,.75+age*.39)*(1-uniform.seal.value**3)))
  const w=(close-1.86)/2.3
  wave.visible=w>0&&w<1
  if(wave.visible){
   wave.scale.setScalar(w*1449)
   wave.material.opacity=(1-w)*.85
  }
  const core=towers[6]
  anchor.copy(core.pos).y+=core.height*.84
  feed.paint(core,age,sealed,uniform.seal.value,quality)
  for(let i=0;i<pylons.length;i++){
   const t=towers[i],mesh=pylons[i]
   mesh.visible=!!t&&t.hp>0&&(!t.flight||t.flight.time>=0)
   if(!mesh.visible)continue
   mesh.position.copy(t.pos)
   mesh.scale.set(t.radius/5,t.height/55.5,t.radius/5)
   mesh.material.emissiveIntensity=t.flash*(t.core&&sealed?.045:.27)
   if(t.flight){
     const f=t.flight
     mesh.rotation.set(f.tilt,f.angle,0,'YXZ')
     mesh.scale.multiplyScalar(f.scale)
     mesh.material.emissiveIntensity=.08+.21*Math.sin(f.progress*Math.PI)
     line(f.trail,t.pos,.53*f.scale,0xaceaff,2)
     line(f.trail,t.pos,1.66*f.scale,0x904ffa,.63)
     continue
   }
   if(i>=7)mesh.rotation.set(0,0,0)
   if(t.core)continue
   tip.copy(t.pos).y+=t.height*.977
   // Far relays led across whole blocks. Keep a travelling charge in the line,
   // with a restrained cool return and a steady speed regardless of distance.
   const length=tip.distanceTo(anchor)
   const f=(age*142/max(1,length)+t.id*.317)%1
   const span=min(.13,29/max(1,length))
   line(tip,anchor,.156,0x8097eb,.39)
   a.lerpVectors(tip,anchor,f)
   b.lerpVectors(tip,anchor,min(1,f+span))
   line(a,b,.279,0x8ebfff,.6)
   a.lerpVectors(tip,anchor,min(.99,f+span*.71))
   line(a,b,.23,0xaedfff,1.8)
  }
  for(const u of units){
    if(u.drop>0&&u.ground){
      a.copy(u.pos).y+=2
      b.copy(u.pos).y+=13
      line(a,b,.32,0xc195ff,.65)
    }
    if(u.attack>0&&u.attack<.5&&u.kind==='capital'){
      a.set(0,-2.16,-5.7).applyQuaternion(u.hull.q).add(u.hull.lobes[0].p)
      line(a,u.aim,.17+u.attack*.33,0xff4630,.52)
    }
    if(u.death>0&&u.death<1){
      a.copy(u.pos).y+=u.death*19
      line(a,u.pos,1-u.death,0x95c6ff,2.)
    }
  }
  if(lock.charge){
    line(lock.eye,lock.target,.158*lock.charge,0xff3d72,.86)
    a.lerpVectors(lock.eye,lock.target,lock.charge)
    b.lerpVectors(lock.eye,lock.target,min(1,lock.charge+.035))
    line(a,b,.42,0xff8555,1.8)
  }
  for(const orb of orbs){
    a.lerpVectors(orb.from,orb.to,max(0,orb.t-.051))
    b.lerpVectors(orb.from,orb.to,orb.t)
    line(a,b,.12,0xffddff,2.4)
    line(a,b,.31,0xc848ff,.66)
  }
  for(const shot of bolts){
    const l=shot.time/shot.life
    line(shot.from,shot.to,l*shot.width,0xffae80,2)
    line(shot.from,shot.to,l*shot.width*3.3,0xff345a,.44*l)
  }
  casts.instanceMatrix.needsUpdate=true
  if(casts.instanceColor)casts.instanceColor.needsUpdate=true
 }
 return {root,start,paint,finish(){root.removeFromParent()},remains(dt){panels.advance(dt);ruins.remains(dt)},
 reset(){panels.reset();ruins.reset();root.removeFromParent()},dispose(){
  panels.dispose();ruins.dispose()
  root.removeFromParent()
  root.traverse(m=>{m.geometry?.dispose();m.material?.dispose();if(m.isInstancedMesh)m.dispose()})
 }}
}
