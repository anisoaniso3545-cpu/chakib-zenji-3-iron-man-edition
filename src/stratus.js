import * as T from 'three'

// Tileable fractal density for free camera movement in every direction.
// Only the density field is baked. Lighting, wind, coverage and parallax
// are evaluated in world coordinates along the current viewing ray.
function density(){
  let seed=120711
  const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const size=64,N=size**3,a=new Float32Array(N)
  let weight=1,amplitude=0
  for(let n=4;n<=64;n*=2){
    const cloud=Float32Array.from({length:n*n*n},noise)
    const fract=new Float32Array(size),base=new Int32Array(size),next=new Int32Array(size)
    for(let i=0;i<size;i++){
      const v=i*n/size,b=v|0,t=v-b
      base[i]=b;next[i]=(b+1)%n;fract[i]=t*t*(3-2*t)
    }
    let i=0
    for(let z=0;z<size;z++)for(let y=0;y<size;y++){
      const f=fract[y],g=fract[z],y0=base[y]*n,y1=next[y]*n,z0=base[z]*n*n,z1=next[z]*n*n
      const A=y0+z0,B=y1+z0,C=y0+z1,D=y1+z1
      for(let x=0;x<size;x++){
        const s=base[x],t=next[x],u=fract[x]
        const low=(cloud[A+s]*(1-u)+cloud[A+t]*u)*(1-f)+(cloud[B+s]*(1-u)+cloud[B+t]*u)*f
        const high=(cloud[C+s]*(1-u)+cloud[C+t]*u)*(1-f)+(cloud[D+s]*(1-u)+cloud[D+t]*u)*f
        a[i++]+=weight*(low*(1-g)+high*g)
      }
    }
    amplitude+=weight;weight*=.53
  }
  const map=new T.Data3DTexture(Uint8Array.from(a,x=>Math.min(255,255*x/amplitude)),size,size,size)
  map.format=T.RedFormat
  map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
export function stratus(depth){
  const u={storm:{value:0},rain:{value:0},mist:{value:0},sunDir:{value:new T.Vector3()},depth:{value:depth},clouds:{value:density()},rays:{value:new T.Matrix4()},origin:{value:new T.Vector3()},clock:{value:0},dusk:{value:0}}
  // Render reduced resolution, then resolve against the full resolution
  // depth in the lens pass. No sky overlay on a nearby suit or building.
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  const mat=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:u,
    vertexShader:`
    varying vec2 v;varying vec3 dir;uniform mat4 rays;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);dir=(rays*vec4(position.xy,1.,1.)).xyz;}`,
    fragmentShader:`
    varying vec2 v;varying vec3 dir;uniform sampler2D depth;
    uniform highp sampler3D clouds;
    uniform vec3 origin,sunDir;uniform float clock,dusk,storm,rain,mist;
    void main(){
      gl_FragColor=vec4(0.);
      float z=.07/(1.-.99998333*texture2D(depth,v).r);
      if(z<21.)return;
      float m=length(dir);
      vec3 ray=dir/m;
      float dy=abs(ray.y)<.0001?.0001:ray.y;
      float lift=28.*(1.-storm)-mist*21.;
      vec2 range=(vec2(61.,165.)+lift-origin.y)/dy;
      float t0=max(15.,min(range.x,range.y));
      float t1=min(min(820.,z*m),max(range.x,range.y));
      if(t1<=t0)return;
      float stepLen=(t1-t0)/22.;
      float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float t=t0+stepLen*(.19+.62*offset);
      float sun=clamp(dot(ray,sunDir),0.,1.);
      vec3 shade=mix(vec3(.32,.44,.60),vec3(.275,.18,.317),dusk);
      vec3 light=mix(vec3(1.,.925,.84),vec3(1.34,.61,.41),dusk);
      light+=vec3(.74,.49,.33)*pow(sun,9.);
      light=mix(light,vec3(.58,.65,.73),storm*.94);
      shade=mix(shade,vec3(.13,.185,.247),storm);
      shade*=1.-.43*rain;light*=1.-.45*rain;
      vec4 sum=vec4(0.);
      for(int i=0;i<22;i++){
        vec3 p=origin+t*ray;
        vec3 uvw=(p+vec3(clock*2.7,0.,clock*1.1))*vec3(.00166,.0058,.0023);
        float s=texture(clouds,uvw).r;
        float height=p.y-lift+13.*s;
        float layer=max(1.-abs(height-93.)/19.,1.-abs(height-139.)/23.);
        if(layer>.0){
          float noise=texture(clouds,uvw*3.23+vec3(.11,.23,.44)).r;
          float d=smoothstep(.51,.705,.78*s+.22*noise-.135*(1.-layer)+storm*.132);
          if(d>.003){
            float a=1.-exp(-.047*d*stepLen*layer*smoothstep(16.,81.,t)*(1.-smoothstep(545.,820.,t)));
            float illumination=clamp(.64+1.87*(s-texture(clouds,uvw+sunDir*vec3(.092,.162,.083)).r)-.41*d,.05,.97);
            sum.rgb+=(1.-sum.a)*a*mix(shade,light,illumination);
            sum.a+=(1.-sum.a)*a;
          }
        }
        t+=stepLen;
        if(sum.a>.95)break;
      }
      gl_FragColor=sum*mix(mix(.463,.68,dusk),.81,storm);
    }`})
  return {mat,target,setup(camera,time,evening,w,h,climate,level=2){
    u.storm.value=climate.storm.value
    u.rain.value=climate.rain.value
    u.mist.value=climate.mist.value
    u.sunDir.value.copy(climate.sunDir.value)
    const width=Math.max(1,Math.min(362*level,Math.round(w*.2*level)))
    target.setSize(width,Math.max(1,Math.round(h*width/w)))
    u.origin.value.copy(camera.position)
    u.rays.value.copy(camera.matrixWorld).setPosition(0,0,0).multiply(camera.projectionMatrixInverse)
    u.clock.value=climate.clock.value;u.dusk.value=evening
  }}
}
