import * as T from 'three'

const V=T.Vector3,up=new V(0,1,0)
const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}

// The same deterministic distribution on all presets. In particular do not
// pick every second slot: twin emissions often alternate hands at that rate.
export function showParticle(index,detail){
  const keep=detail>=1?12:detail>.65?9:detail>.1?6:4
  return index*5%12<keep
}

// Integrate a hot core, an ionised sheath and two running strands on the
// *same* surface. The projected cross-section rotates with the camera: an
// orbit around the beam reveals the winding rather than a scrolling texture.
const tubeVertex=`
  varying vec2 section;
  varying vec2 lateral;
  void main(){
    vec3 x=normalize(modelViewMatrix[0].xyz);
    vec3 z=normalize(modelViewMatrix[2].xyz);
    vec3 eye=-modelViewMatrix[3].xyz;
    vec2 side=vec2(dot(eye,z),-dot(eye,x));
    lateral=side*inversesqrt(max(.0000001,dot(side,side)));
    section=vec2(position.y+.5,dot(position.xz,lateral));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const tubeFragment=`
  varying vec2 section;
  varying vec2 lateral;
  uniform vec3 ink;
  uniform vec4 flow; // length, clock, envelope, pulse progress (-1 when held)
  uniform vec3 drive; // twist, advection, divergence
  uniform float detail;
  void main(){
    float u=clamp(section.x,0.,1.);
    float d=u*flow.x;
    float t=flow.y*drive.y;
    // Filter the narrow filaments before a distant converging pair aliases.
    float ds=clamp(fwidth(d),0.,10.);
    float px=clamp(fwidth(section.y),.004,.85);
    float warp=1.-smoothstep(.15,1.3,ds);
    float a=drive.x*d-17.*t;
    float packet=.5+.5*cos(.75*drive.x*d-22.*t);
    // Compression waves run away from the aperture, accelerating from
    // tight, bright knots to a smoother column. Filter in world space.
    float cell=(sqrt(1.+d)-1.)*7.1*drive.x-18.*t;
    float pinch=warp*pow(.5+.5*cos(cell),4.);
    float surge=warp*pow(.5+.5*cos(cell*.61+.6*sin(a)),2.);
    float width=.89+drive.z*u+warp*(.112*(2.*packet-1.)+.23*surge-.15*pinch);
    width*=.73+.27*smoothstep(0.,1.4,d);
    float x=section.y/width;
    float w=.108+.35*px;
    float core=exp(-x*x/(w*w))*(.108/w);
    float body=exp(-14.6*x*x);
    float haze=exp(-4.3*x*x);
    float stream=0.;
    if(detail>.1){
      float strand=dot(lateral,vec2(cos(a),sin(a)))*.43;
      float w2=.055+.32*px;
      vec2 strands=(vec2(x)-vec2(strand,-strand*.83))/w2;
      stream=dot(exp(-strands*strands),vec2(.51,.28))*(.055/w2)*warp*detail;
    }
    float energy=1.;
    if(flow.w>=0.){
      // A hot front races along the immediate contact flash and then decays.
      float head=.08+.92*smoothstep(0.,.54,flow.w);
      float delta=u-head;
      float front=exp(-185.*delta*delta);
      energy=.54*(1.-smoothstep(.0,.28,flow.w))+front*1.22+
        .57*exp(-abs(delta)*4.)*(1.-smoothstep(.0,.12,delta));
    }
    float arc=.94+warp*.33*(packet-.5)+.39*pinch;
    core*=.9+.74*pinch;
    vec3 color=mix(vec3(1.),ink,.20)*core*1.73+
               ink*(.82*body+.32*haze+stream)*arc;
    color+=mix(ink,vec3(1.),.56)*body*(.57*exp(-d*2.7)+.39*exp(-(flow.x-d)*1.8));
    color+=mix(ink,vec3(1.),.24)*haze*(.32*surge+.08*packet*warp);
    float edge=1.-smoothstep(.77,1.,abs(section.y));
    gl_FragColor=vec4(color,flow.z*energy*edge*smoothstep(.04,.31,1./gl_FragCoord.w));
  }`

export function beamFactory(parent){
  const shape=new T.CylinderGeometry(1,1,1,16,1,true)
  const axis=new V()
  function make(name){
    const uniforms={
      ink:{value:new T.Color()},flow:{value:new T.Vector4(1,0,1,-1)},
      drive:{value:new V(2.2,1,0)},detail:{value:1}
    }
    const mesh=new T.Mesh(shape,new T.ShaderMaterial({
      ...additive,name:'Conduit',uniforms,vertexShader:tubeVertex,fragmentShader:tubeFragment
    }))
    mesh.visible=false
    mesh.name=name
    parent.add(mesh)
    return mesh
  }
  function draw(mesh,a,b,radius,time,alpha=1,progress=-1){
    const len=axis.subVectors(b,a).length()
    mesh.visible=len>.005&&alpha>.001&&radius>.0001
    if(!mesh.visible)return
    mesh.position.copy(a).lerp(b,.5)
    mesh.scale.set(radius,len,radius)
    mesh.quaternion.setFromUnitVectors(up,axis.multiplyScalar(1/len))
    mesh.material.uniforms.flow.value.set(len,time,alpha,progress)
  }
  return {make,draw}
}

// One draw for the charging vanes and the six expanding wavefronts.
// Geometry is authored in the transverse plane and then aligned to the core.
export function coreFlux(parent){
  const uniforms={ink:{value:new T.Color()},power:{value:0},clock:{value:0},
    travel:{value:0},release:{value:0}}
  const v=[],ix=[]
  for(let lane=0;lane<8;lane++)for(let j=0;j<=48;j++){
    const n=v.length/3
    v.push(-1,j/48,lane,1,j/48,lane)
    if(j<48)ix.push(n,n+1,n+2,n+1,n+3,n+2)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geo.setIndex(ix)
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    ...additive,name:'Core induction',side:T.DoubleSide,uniforms,
    vertexShader:`
      uniform float power,clock,travel,release;
      varying vec3 emission;
      void main(){
        float x=position.x,along=position.y,lane=position.z;
        float z=0.,r=0.,gain=0.,a=0.;
        if(release<.5){
          float p=fract(clock*1.72+lane*.375);
          float spiral=(1.-p)*(.18+.21*power)*(.94-.83*along);
          r=.047+power*.047+spiral+x*(.003+.009*along)*power;
          a=lane*.785398+clock*5.+along*1.67;
          z=.065+.19*spiral+.085*(1.-along);
          gain=power*sin(p*3.141593)*smoothstep(.0,.87,along);
        }else{
          float age=fract(release-1.+lane/6.);
          z=age*travel;
          r=(.178+.57*sqrt(age)+x*(.013+.011*age))*power;
          a=along*6.2831853+clock*2.+lane;
          gain=step(lane,5.)*power*pow(1.-age,1.41)*smoothstep(.0,.08,age);
          gain*=.28+.5*smoothstep(-.65,.3,cos(3.*a-clock*14.));
        }
        emission=vec3(x,gain,along);
        vec3 p=vec3(cos(a)*r,sin(a)*r,z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 emission;
      uniform vec3 ink;
      void main(){
        float hot=max(0.,1.-emission.x*emission.x);
        gl_FragColor=vec4(mix(ink,vec3(1.),.38*hot),max(0.,emission.y)*hot);
      }`
  }))
  mesh.visible=false
  mesh.frustumCulled=false
  mesh.material.forceSinglePass=true
  mesh.name='Core induction'
  parent.add(mesh)
  const forward=new V(0,0,1)
  function show(a,dir,color,power,time,u,range,detail=1){
    mesh.visible=power>.003
    if(!mesh.visible)return
    mesh.position.copy(a)
    mesh.quaternion.setFromUnitVectors(forward,dir)
    uniforms.ink.value.set(color)
    uniforms.power.value=power
    uniforms.clock.value=time
    uniforms.travel.value=Math.min(14,range)
    uniforms.release.value=u<0?0:1+u*2
    geo.setDrawRange(0,48*6*(detail<.4?3:u<0?8:6))
  }
  return {mesh,show}
}


// A single dynamic mesh for all wake strips of the same kind. Keep samples
// in world space so the wake trails the real curved path after a turn.
// Sweep sampling uses the two ends of the contact-clipped beam itself.
export function wakes(parent,lanes,sweep=false){
  const count=sweep?18:32,life=sweep?.078:.185
  const tracks=Array.from({length:lanes},()=>({
    head:0,size:0,points:Array.from({length:count},()=>({a:new V(),b:new V(),t:0}))
  }))
  const max=lanes*(count-1),index=new Uint16Array(max*6)
  for(let i=0;i<max;i++){
    const k=4*i
    index.set([k,k+1,k+2,k+1,k+3,k+2],i*6)
  }
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage)
  const data=new T.BufferAttribute(new Float32Array(max*8),2).setUsage(T.DynamicDrawUsage)
  geo.setIndex(new T.BufferAttribute(index,1));geo.setAttribute('position',pos);geo.setAttribute('uv',data)
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    ...additive,name:'Plasma wake',side:T.DoubleSide,
    uniforms:{sweep:{value:+sweep},opacity:{value:1}},
    vertexShader:`
      varying vec2 f;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        f=uv;
      }`,
    fragmentShader:`
      varying vec2 f;
      uniform float sweep,opacity;
      void main(){
        float x=f.x,age=clamp(f.y,0.,1.);
        vec3 c;
        float e;
        if(sweep>.5){
          c=vec3(1.,.026,.061);
          e=.13*smoothstep(.04,.21,x)*(1.-smoothstep(.72,1.,x));
        }else{
          float width=abs(x*2.-1.);
          float edge=exp(-6.*width*width);
          c=mix(vec3(1.,.26,.035),vec3(.48,.52,.58),smoothstep(.13,.62,age));
          e=.62*edge;
        }
        gl_FragColor=vec4(c,e*opacity*(1.-age)*(1.-age));
      }`
  }))
  mesh.material.forceSinglePass=true
  mesh.name=sweep?'Sweep afterimage':'Salvo wakes'
  mesh.frustumCulled=false;mesh.visible=false
  parent.add(mesh)
  function push(slot,a,b,time){
    const tr=tracks[slot]
    tr.head=(tr.head+1)%count
    const point=tr.points[tr.head]
    point.a.copy(a);point.b.copy(b);point.t=time
    tr.size=Math.min(count,tr.size+1)
  }
  function clear(){
    mesh.visible=false
    for(const tr of tracks)tr.size=0
  }
  function write(k,p,age){
    for(let i=0;i<2;i++){
      const a=i?p.b:p.a
      if(sweep)pos.setXYZ(k+i,a.x,a.y,a.z)
      else{
        const r=i?1+age*2:-1-age*2
        pos.setXYZ(k+i,p.a.x+r*p.b.x,p.a.y+r*p.b.y,p.a.z+r*p.b.z)
      }
      data.setXY(k+i,i,age)
    }
  }
  function commit(time,quality){
    if(quality===0){clear();return}
    let k=0
    for(const tr of tracks){
      if(!tr.size)continue
      if(time-tr.points[tr.head].t>=life){tr.size=0;continue}
      let p=tr.points[tr.head]
      let age=(time-p.t)/life
      for(let j=1;j<tr.size;j++){
        const point=tr.points[(tr.head+count-j)%count]
        const next=(time-point.t)/life
        write(k,p,age)
        write(k+2,point,Math.min(next,1))
        k+=4;p=point;age=next
        if(next>=1){tr.size=j;break}
      }
    }
    mesh.visible=k>0
    if(!k)return
    mesh.material.uniforms.opacity.value=quality
    geo.setDrawRange(0,k/4*6)
    pos.needsUpdate=data.needsUpdate=true
  }
  return {push,commit,clear}
}
