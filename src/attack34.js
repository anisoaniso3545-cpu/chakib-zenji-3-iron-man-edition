import * as T from 'three'

// Angular ribbons model actual expanding shells around the current shot axis.
// The shared strip is extruded in camera space for a readable edge even when
// the pilot is looking almost directly along an outgoing beam.
const vertex=`
  attribute vec4 originR, axisL, huePower, timing;

  varying vec4 power;
  varying float across;
  const float tau=6.28318530718;
  void main(){
    float lane=position.z, x=position.x, u=position.y;
    float phase=timing.x, time=timing.y, mode=timing.z, twist=timing.w;
    float len=axisL.w, size=originR.w;
    vec3 n=axisL.xyz;
    vec3 t=normalize(cross(n,abs(n.y)<.98?vec3(0.,1.,0.):vec3(1.,0.,0.)));
    vec3 b=cross(n,t);
    float r=0., z=0., a=0., width=.01, strength=1., hot=.22;
    float falloff=4.*u*(1.-u);
    float signum=mod(lane,2.)<.5?1.:-1.;
    if(mode<.5){
      // Six sweeping arcs gather at the palm before a burst.
      float q=phase*.67+u*.33;
      r=size*(.35+1.52*(1.-q)*(1.-q));
      a=lane*1.047198+time*8.+q*4.4;
      z=.034+size*(.15+.38*(1.-u));
      width=.013*(.32+.68*u);
      strength=falloff*(.45+.7*u)*(1.-step(5.5,lane));
      hot=.27*u;
    }else if(lane<3.){
      // A pressure wave leaves the emitter and dissolves as it expands.
      float wave=mode<1.5?phase*(1.16+lane*.18)-.132*lane:fract(time*2.85+.333333*lane);
      float age=clamp(wave,0.,1.);
      z=min(.94*len,.054+size*(.36+6.6*age*age));
      r=size*(.34+1.69*age);
      a=tau*u+.77*lane+time*twist;
      float arc=smoothstep(-.85,.57,cos(a*3.+age*3.1+lane*.45));
      width=size*(.052+.11*age)*(.66+arc*.34);
      strength=(.13+.74*arc)*smoothstep(0.,.135,age)*(1.-smoothstep(.2,1.,age));
      hot=.2+.24*arc;
    }else if(lane<8.){
      // Twisting strands first spread, then pull back into the hot spine.
      float span=min(len,13.+size*16.);
      float trail=u*u, q=fract(.2*lane-time*1.6+u*1.87);
      z=span*trail;
      a=lane*2.51327+signum*(twist*(1.4*u+z*.55)-time*6.2);
      r=size*(.2+.49*sin(u*3.141593)+.17*abs(sin(u*7.+time*5.)));
      r*=smoothstep(0.,.42,z);
      width=size*(.054+.033*q)*(.64+.36*falloff);
      strength=(.07+.78*pow(4.*q*(1.-q),3.))*falloff;
      if(mode<1.5)strength*=1.-smoothstep(.42,.93,phase);
      hot=.32;
    }else if(lane<11.){
      // Bright travelling knots and their short filament tails.
      float clock=mode<1.5?.92*smoothstep(.0,.56,phase)+.08:fract(time*1.72+lane/3.);
      float run=min(len,32.);
      float tip=mode<1.5?clock*len:clock*run;
      z=max(0.,tip-min(run*.64,6.)*(1.-u));
      a=lane*2.094395+time*12.+u*2.7;
      r=size*(.16+.86*(1.-u))*(1.-u)*smoothstep(.0,.23,z);
      width=size*(.048+.073*u);
      strength=falloff*smoothstep(0.,.06,clock)*(1.-smoothstep(.8,1.,clock));
      hot=.61;
    }else{
      // Short-lived sparks radiate out of the endpoint, toward the shooter.
      float seed=fract(lane*.61803399),age=mode<1.5?phase:fract(time*(2.5+seed)+seed);
      float reach=clamp(age+u*.34-.14,0.,1.);
      a=tau*seed+.81*floor(time*2.5+seed);
      r=size*(.46+seed*3.8)*reach;
      z=len-min(.72*len,size*(.13+reach*reach*(1.+seed*4.)));
      width=size*.071;
      strength=falloff*(1.-age)*1.62*smoothstep(.0,.11,age);
      hot=.48;
    }
    vec3 radial=t*cos(a)+b*sin(a);
    vec3 center=originR.xyz+n*z+radial*r;
    vec3 offset=lane<3.||mode<.5?radial:lane<11.?cross(radial,n):normalize(cross(radial,n)+n*.73);
    vec4 eye=viewMatrix*vec4(center,1.);
    float gain=smoothstep(.06,.32,-eye.z);
    // Keep details approximately one pixel wide at middle distance, then
    // fade rather than widening sparks into distant screen-space billboards.
    float w=max(width,min(.00115*max(.0,-eye.z),width*2.7));
    eye.xyz+=mat3(viewMatrix)*offset*x*w;
    gl_Position=projectionMatrix*eye;
    across=x;
    power=vec4(mix(huePower.rgb,vec3(1.),hot),huePower.a*strength*gain*width/max(.0001,w));
  }`
const fragment=`
  varying vec4 power;
  varying float across;
  void main(){
    float line=max(0.,1.-across*across);
    gl_FragColor=vec4(power.rgb,power.a*line*line);
  }`

export function pressureField(scene){
  const max=16,segments=32,lanes=21
  const meshData=new T.InstancedBufferGeometry()
  const p=[],idx=[]
  for(let lane=0;lane<lanes;lane++){
    const steps=lane<11?segments:3
    for(let i=0;i<=steps;i++){
      const n=p.length/3
      p.push(-1,i/steps,lane,1,i/steps,lane)
      if(i<steps)idx.push(n,n+1,n+2,n+2,n+1,n+3)
    }
  }
  meshData.setAttribute('position',new T.Float32BufferAttribute(p,3))
  meshData.setIndex(idx)
  function channel(key){
    const channel=new T.InstancedBufferAttribute(new Float32Array(max*4),4)
    channel.setUsage(T.DynamicDrawUsage)
    meshData.setAttribute(key,channel)
    return channel
  }
  const origin=channel('originR'),axis=channel('axisL'),hue=channel('huePower'),timing=channel('timing')
  const mat=new T.ShaderMaterial({name:'AEGIS / induction',vertexShader:vertex,fragmentShader:fragment,
    transparent:true,toneMapped:false,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
  mat.forceSinglePass=true
  const mesh=new T.Mesh(meshData,mat)
  mesh.frustumCulled=mesh.visible=false
  mesh.name='Attack pressure';mesh.renderOrder=1;scene.add(mesh)
  const dir=new T.Vector3(),rgb=new T.Color()
  let count=0
  function strip(a,b,color,radius,power,phase,time,mode,twist){
    if(power<.005||radius<.001||count>=max)return
    const len=dir.subVectors(b,a).length()
    if(len<.007)return
    rgb.set(color)
    origin.setXYZW(count,a.x,a.y,a.z,radius)
    axis.setXYZW(count,dir.x/len,dir.y/len,dir.z/len,len)
    hue.setXYZW(count,rgb.r,rgb.g,rgb.b,power)
    timing.setXYZW(count++,phase,time,mode,twist)
  }
  function commit(detail){
    meshData.instanceCount=count
    mesh.visible=count>0
    if(count){
      meshData.setDrawRange(0,detail===0?3*segments*6:detail<.65?8*segments*6:idx.length)
      origin.needsUpdate=axis.needsUpdate=hue.needsUpdate=timing.needsUpdate=true
    }
    count=0
  }
  function clear(){count=0;commit(0)}
  return {strip,commit,clear}
}
