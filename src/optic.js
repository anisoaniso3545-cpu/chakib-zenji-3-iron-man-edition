import {stratus} from './stratus.js'
import * as T from 'three'
// Linear-light lens pass. Depth taps are in camera units, so the scale of
// the contact shadows stays consistent when switching to the aiming camera.
export function optics(renderer){
 const main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4})
 main.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 const glow=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const ping=glow.clone(),full=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2))
 quad.frustumCulled=false;full.add(quad)
 const texel=new T.Vector2(),copy=new T.Vector2()
 const vert='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
 const bright=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{src:{value:main.texture},pixel:{value:texel}},
   vertexShader:vert,fragmentShader:`varying vec2 v; uniform sampler2D src;uniform vec2 pixel;
    void main(){vec3 c=vec3(0.);
      for(int i=0;i<4;i++){vec2 s=vec2(float(i/2),float(i%2))-.5;
      vec3 l=texture2D(src,v+s*pixel*2.).rgb;
      float hot=max(l.b,max(l.r,l.g));
      c+=min(l,vec3(8.))*smoothstep(.72,2.,hot);}
      gl_FragColor=vec4(c*.25,1.);}`})
 const blur=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{src:{value:glow.texture},stepSize:{value:copy}},vertexShader:vert,
 fragmentShader:`varying vec2 v; uniform sampler2D src;uniform vec2 stepSize;
 void main(){vec3 col=texture2D(src,v).rgb*.22;
   col+=(texture2D(src,v+stepSize*1.35).rgb+texture2D(src,v-stepSize*1.35).rgb)*.251;
   col+=(texture2D(src,v+stepSize*3.1).rgb+texture2D(src,v-stepSize*3.1).rgb)*.10;
   col+=(texture2D(src,v+stepSize*5.25).rgb+texture2D(src,v-stepSize*5.25).rgb)*.039;
   gl_FragColor=vec4(col,1.);}`})
 const air=stratus(main.depthTexture)
 const lens=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{contactOn:{value:true},bloomOn:{value:true},cloudsOn:{value:true},cloudTime:{value:0},sunDir:{value:new T.Vector3()},rays:{value:new T.Matrix4()},origin:{value:new T.Vector3()},hazeColor:{value:new T.Color()},atmos:{value:new T.Vector3()},adapt:{value:0},mist:{value:air.target.texture},weather:{value:0},src:{value:main.texture},lights:{value:glow.texture},depth:{value:main.depthTexture},pixel:{value:texel},speedLines:{value:0}},vertexShader:vert,
 fragmentShader:`varying vec2 v;uniform sampler2D src,depth,lights,mist;uniform float weather,adapt,speedLines;uniform bool contactOn,bloomOn,cloudsOn;uniform vec2 pixel;
 uniform mat4 rays;uniform vec3 origin,atmos,hazeColor,sunDir;uniform float cloudTime;
 float zAt(vec2 uv){float z=texture2D(depth,uv).r;return .07/(1.-.99998333*z);}
 float occ(float z,float s,float range){float h=(z-s)/range;return smoothstep(.015,.14,h)*(1.-smoothstep(.32,1.,h));}
 void main(){
   vec3 c=texture2D(src,v).rgb;
   float z=zAt(v),angle=6.28*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   if(contactOn&&z<160.){
     float occlusion=0.;
     float rng=min(2.4,.15+z*.055);
     float reach=clamp(.65*rng/max(z,.65),.002,.058);
     for(int i=0;i<6;i++){
       angle+=2.39996;
       vec2 dis=vec2(sin(angle)*pixel.x/pixel.y,cos(angle))*reach*(.104+.148*float(i));
       float p=zAt(v+dis),q=zAt(v-dis);
       float diff=abs((p+q)-2.*z);
       occlusion+=(occ(z,p,rng)+occ(z,q,rng))*smoothstep(.013,.18,diff/rng);
     }
     c*=max(.52,1.-occlusion*.135);
   }
   if(weather>=0.&&z>16.){
     vec4 fog=cloudsOn?texture2D(mist,v)*smoothstep(16.,65.,z):vec4(0.);
     c=c*(1.-fog.a)+fog.rgb;
     float f=weather*smoothstep(42.,590.,z)*(1.-smoothstep(850.,1320.,z));
     c=mix(c,c*vec3(1.13,.91,.94)+vec3(.041,.017,.024),f*.69);
     // A moving penumbra breaks up sunlit block faces under broken cloud.
     // Project the shadow plane along the same ray that lights the city.
     if(cloudsOn&&atmos.x>.018&&atmos.x<.992&&z<740.){
       vec3 surface=origin+z*(rays*vec4(v*2.-1.,1.,1.)).xyz;
       vec2 p=surface.xz+sunDir.xz*max(0.,260.-surface.y)/max(.15,sunDir.y);
       p+=cloudTime*vec2(2.7,1.1);
       float field=sin(p.x*.028+p.y*.014)*.38+sin(p.y*.041-p.x*.012)*.31+sin(p.x*.069+p.y*.008)*.18;
       float w=smoothstep(-.26,.32,field)*(.94-abs(atmos.x-.52)*1.78);
       c*=1.-w*.24*(1.-smoothstep(335.,740.,z))*(1.-smoothstep(205.,267.,surface.y));
     }
     // A shallow band of mist hangs over the river, thinning above the
     // roofs. Integrate the near and far heights separately so it is also
     // visible from a descending flight path.
     if(atmos.z>.004){
       vec3 ray=(rays*vec4(v*2.-1.,1.,1.)).xyz;
       float span=min(960.,z);
       float from=clamp(1.16-origin.y*.009,0.,1.);
       float to=clamp(1.16-(origin.y+ray.y*span)*.009,0.,1.);
       float opticalDepth=span*.0041*atmos.z*(from+to)*.5;
       c=mix(c,hazeColor*.93,.84*(1.-exp(-opticalDepth)));
     }
   }
   // In the first instant outside, daylight spills across distant surfaces.
   // Preserve the near silhouette and avoid brightening the whole picture.
   float farGate=adapt*smoothstep(8.,34.,z);
   float radiance=dot(c,vec3(.2126,.7152,.0722));
   c*=1.+farGate*(1.9+2.35*smoothstep(.04,.5,radiance));
   c+=vec3(1.,.72,.44)*(.083*farGate+.055*adapt)*smoothstep(.15,.83,v.y);
   if(bloomOn)c+=texture2D(lights,v).rgb*(.24+.32*adapt);
   vec3 cool=vec3(.88,.96,1.12);
   vec3 warm=vec3(1.11,1.025,.929);
   float lum=dot(c,vec3(.2126,.7152,.0722));
   c*=mix(cool,warm,smoothstep(.044,.69,lum));
   c=mix(vec3(lum),c,1.08);
   if(weather>=0.){
     float shade=1.-smoothstep(.056,.443,lum);
     float grey=dot(c,vec3(.2126,.7152,.0722));
     c=mix(c,vec3(grey),.043+.122*atmos.x+.052*atmos.y);
     c*=mix(vec3(1.,1.005,1.028),vec3(.88,.996,1.073),atmos.y);
     c*=mix(vec3(1.),vec3(1.041,.991,.948),weather*(1.-atmos.x));
     c+=shade*vec3(.002,.003,.004);
   }

   gl_FragColor=vec4(max(c,.0),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   // Reuse the full-screen colour pass. A repeating CSS conic gradient
   // used to rasterize a second full display on first boost.
   if(speedLines>.002){
     vec2 q=v-.5;
     float fade=smoothstep(.325,.643,length(q));
     if(fade>0.){
       float a=fract(atan(q.x*pixel.y/pixel.x,q.y)*5.729578);
       float rays=1.-smoothstep(.0,.021,a);
       rays+=.87*(1.-smoothstep(.0,.018,abs(a-.369)));
       gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.804,.949,1.),.056*rays*fade*speedLines);
     }
   }
   gl_FragColor.rgb+=.0105*(fract(412.219*sin(dot(gl_FragCoord.xy,vec2(71.3,124.1))))-.5);
 }`})
 let w=0,h=0
 let clouds=2
 function configure(v){
  const u=lens.uniforms
  u.bloomOn.value=v.bloom;u.contactOn.value=v.occlusion
  clouds=v.clouds;u.cloudsOn.value=clouds>0
  const samples=Math.min(renderer.capabilities.maxSamples,v.aa)
  if(main.samples!==samples){
   main.dispose()
   main.samples=samples
  }
 }
 function pass(mat,target){
  quad.material=mat;renderer.setRenderTarget(target);renderer.render(full,eye)
 }
 function render(scene,camera,strength=0,sway=0,weather=-1,time=0){
  const next=renderer.domElement
  if(w!==next.width||h!==next.height){
   w=next.width;h=next.height
   main.setSize(w,h);glow.setSize(Math.ceil(w/4),Math.ceil(h/4));ping.setSize(glow.width,glow.height)
   texel.set(1/w,1/h)
  }
  lens.uniforms.speedLines.value=scene.userData.speedLines||0
  renderer.setRenderTarget(main);renderer.render(scene,camera)
  const info={...renderer.info.render}
  lens.uniforms.adapt.value=scene.userData.sunAdapt||0
  lens.uniforms.weather.value=weather
  if(weather>=0){
    const climate=scene.userData.climate
    air.setup(camera,time,weather,w,h,climate,clouds)
    lens.uniforms.rays.value.copy(air.mat.uniforms.rays.value)
    lens.uniforms.cloudTime.value=climate.clock.value
    lens.uniforms.sunDir.value.copy(climate.sunDir.value)
    lens.uniforms.origin.value.copy(camera.position)
    lens.uniforms.hazeColor.value.copy(scene.fog.color)
    lens.uniforms.atmos.value.set(climate.storm.value,climate.rain.value,climate.mist.value)
    if(clouds)pass(air.mat,air.target)
  }
  if(lens.uniforms.bloomOn.value){
  pass(bright,glow)
  copy.set(1/glow.width,0);blur.uniforms.src.value=glow.texture;pass(blur,ping)
  copy.set(0,1/glow.height);blur.uniforms.src.value=ping.texture;pass(blur,glow)
  }
  pass(lens,null)
  return info
 }
 function warmClouds(scene,camera){
  if(!clouds)return
  const prior=renderer.getRenderTarget()
  try{
    air.setup(camera,0,0,w,h,scene.userData.climate,clouds)
    pass(air.mat,air.target)
  }finally{renderer.setRenderTarget(prior)}
 }
 return {render,configure,warmClouds}
}
