import * as T from 'three'
import {optics} from './optic.js'
import {seasonalLight} from './weather21.js'
import {lightProbes} from './lighting.js'

// Direct sun, sky tint and haze vary in play. Rebuild PMREM only when
// the sky or the studio lamps change (test/bake-lighting.mjs). Both probes
// decode in parallel with the original 4K sky. Keep their typed arrays alive
// for WebGL context restoration.
async function decodeProbe([width,height,hdr,encoded]){
  const raw=atob(encoded),compressed=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)compressed[i]=raw.charCodeAt(i)
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const planes=new Uint8Array(await new Response(stream).arrayBuffer()),n=width*height
  if(planes.length!==n*(hdr?6:3))throw Error('Invalid lighting probe length')
  const rgba=hdr?new Uint16Array(n*4):new Uint8Array(n*4)
  for(let c=0;c<3;c++){
    const lo=c*n,hi=lo+n*3
    let x=0
    for(let i=0;i<n;i++){
      x=(x+planes[lo+i]+(hdr?(planes[hi+i]<<8):0))&65535
      rgba[i*4+c]=x
    }
  }
  for(let i=3;i<rgba.length;i+=4)rgba[i]=hdr?0x3c00:255
  const tex=new T.DataTexture(rgba,width,height,T.RGBAFormat,hdr?T.HalfFloatType:T.UnsignedByteType)
  tex.colorSpace=hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace
  tex.mapping=T.CubeUVReflectionMapping
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
const V=T.Vector3
export async function makeView(canvas,video) {
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false})
  const fx=optics(renderer)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.07,4200)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const [sky,cityLight,bayLight]=await Promise.all([
    new T.TextureLoader().loadAsync(document.getElementById('sky').textContent),
    ...(typeof DecompressionStream==='function'?lightProbes.map(decodeProbe):[])
  ])
  sky.wrapS=T.RepeatWrapping
  sky.mapping=T.EquirectangularReflectionMapping
  sky.colorSpace=T.SRGBColorSpace
  scene.userData.steelSky=sky
  scene.userData.crowdCamera=camera
  if(cityLight){
    scene.environment=cityLight
    scene.userData.hangarLight=bayLight
  }else{
    // The sky dome and all glass keep the full 4K source. Image-based lighting
    // is already band-limited by the BRDF. Filter just that input to 256 px per
    // cubemap face, avoiding two 96 MiB floating-point convolution surfaces.
    const source=document.createElement('canvas')
    source.width=1024;source.height=512
    const filter=source.getContext('2d',{alpha:false})
    filter.imageSmoothingQuality='high'
    filter.drawImage(sky.image,0,0,source.width,source.height)
    const radiance=new T.CanvasTexture(source)
    radiance.colorSpace=T.SRGBColorSpace
    radiance.mapping=T.EquirectangularReflectionMapping
    const pmrem=new T.PMREMGenerator(renderer)
    scene.environment=pmrem.fromEquirectangular(radiance).texture
    pmrem.dispose();radiance.dispose()
    source.width=source.height=1
  }
  scene.environmentIntensity=.87
  scene.environmentRotation.y=2.1
  scene.fog=new T.FogExp2(0x9eaec2,.00138)
  const lightDir=new V(-.44,.96,.58).normalize()
  const sun=new T.DirectionalLight(0xffe3bd,3.65)
  sun.castShadow=true
  sun.shadow.mapSize.set(3072,3072)
  Object.assign(sun.shadow.camera,{left:-96,right:96,top:96,bottom:-96,near:1,far:630})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00018;sun.shadow.normalBias=.055
  const rim=new T.DirectionalLight(0xa6cfff,.57);rim.position.set(1,1,-2)
  const hemi=new T.HemisphereLight(0xc4dfff,0xffdbbb,1.12)
  scene.add(sun,sun.target,rim,hemi)
  const dusk={value:0}
  const weather=seasonalLight(scene,sun,rim,hemi,lightDir,dusk)
  const climate={...scene.userData.climate,hazeColor:{value:scene.fog.color}}
  // A distant skyline sits past the navigable islands. Use the same
  // angular silhouette for the horizon seen beyond the water plane.
  const horizon=`
    uniform float storm,rain,mist,clock;
    uniform vec3 hazeColor,sunDir;
    vec3 canopy(vec3 c,vec3 d,float dusk){
      float y=clamp(d.y,0.,1.);
      float intensity=dot(c,vec3(.2126,.7152,.0722));
      vec3 greys=mix(vec3(.71,.81,.92),vec3(.88,.77,.81),dusk);
      vec3 overcast=greys*(.12+.65*intensity);
      overcast*=mix(1.,.51,rain)*(.75+.35*(1.-y));
      c=mix(c,overcast,storm*.964);
      c=mix(c,hazeColor,clamp(.24*mist+.24*storm+.26*rain,.0,.82));
      return mix(hazeColor,c,smoothstep(-.02,.08+.18*mist+.07*rain,y));
    }
    float key(float n){return fract(sin(n*16.8271)*2194.175);}
    vec3 coast(vec3 d,float dusk){
      vec3 color=mix(hazeColor,mix(vec3(.542,.57,.694),vec3(.385,.253,.309),dusk),.27*(1.-storm));
      vec2 axis=normalize(d.xz+1.e-6);
      float b=dot(axis,cameraPosition.xz);
      for(int i=0;i<2;i++){
        float f=float(i),r=2450.-f*710.;
        float dist=sqrt(max(0.,b*b+r*r-dot(cameraPosition.xz,cameraPosition.xz)))-b;
        vec2 point=cameraPosition.xz+axis*dist;
        float tx=(atan(point.y,point.x)*.15915494+.5)*(479.-f*186.);
        float id=floor(tx),u=fract(tx);
        float group=.49+.23*sin(id*.13)+.17*sin(id*.29+1.22)+.083*cos(id*.59);
        float y=cameraPosition.y+d.y*dist/max(.01,length(d.xz));
        float n=key(id+f*113.);
        float h=18.+group*(38.+n*n*n*(262.-95.*f));
        h+=step(.34,u)*step(u,.59)*step(.81,n)*26.;
        h*=smoothstep(.0,.034,u)*smoothstep(.0,.034,1.-u);
        h+=-5.;
        float mask=(1.-smoothstep(h-1.,h+1.,y))*smoothstep(-15.,-4.,y);
        vec3 c=mix(vec3(.297,.357,.49),vec3(.228,.143,.205),dusk);
        color=mix(color,c*(.78+.22*n+.15*step(.77,u)),mask*(.31+.28*f)*smoothstep(530.,1250.,dist)*(1.-.73*mist)*(1.-.73*rain));
      }
      return color;
    }
  `
  const skybox=new T.Mesh(new T.SphereGeometry(3000,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false, uniforms:{tex:{value:sky},...climate},
    vertexShader:`varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;uniform sampler2D tex;uniform float dusk;
    ${horizon}
    void main(){
      vec3 d=normalize(v);
      float h=asin(clamp(d.y,-1.,1.));
      float u=atan(d.x,-d.z)/6.2831853+.678;
      vec3 cloud=texture2D(tex,vec2(u,.5+max(0.,h-.047)/3.141593)).rgb;
      float glow=clamp(dot(d,sunDir),0.,1.);
      // Scud travels in front of the high cloud field. Vary density by
      // viewing elevation rather than dimming every point in the sky equally.
      if(storm>.01){
        float u2=u*2.-clock*.00041;
        vec3 lower=texture2D(tex,vec2(u2,.505+max(0.,h)*.285)).rgb;
        float density=smoothstep(.15,.83,lower.r*.65+cloud.r*.35);
        cloud=mix(cloud,vec3(.17+density*.51),storm*.82);
      }
      vec3 c=cloud*vec3(1.13,1.12,1.1)+vec3(1.,.71,.47)*(.17*pow(glow,12.)+.38*pow(glow,180.));
      c=mix(vec3(.57,.55,.67),c,smoothstep(-.13,.13,d.y));
      c+=vec3(3.1,2.52,1.85)*smoothstep(.9982,.99999,glow)*(1.-storm);
      c+=vec3(3.,2.85,2.57)*smoothstep(.99984,.99995,glow)*(1.-storm);
      if(dusk>.0){
        float band=1.-smoothstep(.0,.68,d.y);
        vec3 blue=cloud*vec3(.73,.53,.81);
        float puff=smoothstep(.31,.77,cloud.r);
        vec3 afterglow=mix(vec3(.18,.161,.289),vec3(.96,.472,.447),puff);
        vec3 duskSky=mix(blue,afterglow,.56*band+.16);
        duskSky+=band*vec3(.52,.202,.064)*(pow(glow,6.)+1.82*pow(glow,138.));
        duskSky+=vec3(4.,2.,.84)*smoothstep(.99951,.99991,glow)*(1.-storm);
        duskSky=mix(duskSky,blue,storm*.8);
        c=mix(c,mix(vec3(.385,.253,.309),duskSky,smoothstep(-.08,.109,d.y)),dusk);
      }
      c=canopy(c,d,dusk);
      if(d.y<.16)c=mix(coast(d,dusk),c,smoothstep(.002,.16,d.y));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  skybox.renderOrder=-100;scene.add(skybox)
  const mirror=new T.PerspectiveCamera(),reflected=new T.WebGLRenderTarget(768,432)
  const reflection=new T.Matrix4(),refStrength={value:0}
  const water=new T.Mesh(new T.PlaneGeometry(6000,6000), new T.ShaderMaterial({
    uniforms:{...climate,floodFront:{value:0},t:{value:0},pilot:{value:new V()},wake:{value:new V()},sky:{value:sky},ref:{value:reflected.texture},transform:{value:reflection},amount:refStrength},vertexShader:`
    varying vec3 w;
    void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`
    varying vec3 w;uniform vec3 pilot,wake;uniform float t,amount,dusk,floodFront;uniform sampler2D sky,ref;uniform mat4 transform;
    ${horizon}
    float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
    void main(){
      if(abs(w.x)<832. && ((w.z>92. && w.z<820.)||(w.z< -92. && w.z> -1236.))){
        float travel=length(w.xz-vec2(858.,-1116.));
        if(w.y<=0.||travel>floodFront+1.4*noise(w.xz*.19+t*.44))discard;
      }
      vec3 v=cameraPosition-w;float dist=length(v);v/=dist;
      vec2 p=w.xz;float n=noise(p*vec2(.35,.86)+vec2(t*.27,0.))+noise(p*vec2(1.4,2.8)-vec2(t*.29,0.))*.55;
      vec3 norm=normalize(vec3((noise(p*.36+t*.2)-.5)*.14,1.,(n-.775)*.26));
      // Low passes leave two diverging crests and a short expanding wash.
      vec2 s=w.xz-pilot.xz;
      float radius=length(s),fall=1.-smoothstep(3.,14.,pilot.y+5.);
      float trail=-dot(wake.xy,s),across=abs(wake.x*s.y-wake.y*s.x);
      float radial=sin(radius*6.2-t*12.)*exp(-radius*.48);
      float crest=across-.21*trail-.36;
      float wedge=exp(-abs(crest)*1.48)*smoothstep(0.,2.2,trail)*(1.-smoothstep(6.,26.,trail))*wake.z;
      float wash=fall*(.125*radial+.28*wedge*cos(crest*4.8-t*5.));
      norm=normalize(norm+vec3(s.x,0.,s.y)*wash/max(.01,radius));
      if(rain>.01) {
        float chop=noise(p*vec2(4.4,6.7)+t*2.35)-.5;
        norm=normalize(norm+rain*vec3(chop*.24,0.,chop*.16));
      }
      vec3 d=reflect(-v,norm);
      vec3 env=texture2D(sky,vec2(atan(d.x,-d.z)/6.2831853+.678,.5+max(.0,d.y)*.31)).rgb;
      env*=mix(vec3(1.),vec3(1.29,.53,.65),dusk);
      env=canopy(env,d,dusk);
      vec4 clip=transform*vec4(w,1.);
      vec2 uv=.5+.5*clip.xy/clip.w;
      uv+=norm.xz*vec2(.15,.32)*smoothstep(0.,12.,dist);
      vec2 edge=smoothstep(vec2(.0),vec2(.085),min(uv,1.-uv));
      env=mix(env,texture2D(ref,uv).rgb,edge.x*edge.y*amount);
      vec3 c=mix(vec3(.014,.085,.115)*(n*.4+.72),env*vec3(.72,.85,1.),.11+.76*pow(1.-max(0.,dot(v,norm)),3.));
      c+=vec3(1.,.61,.28)*pow(clamp(dot(sunDir,d),0.,1.),280.)*3.5*(1.-storm);
      c+=vec3(.51,.78,.85)*fall*(wedge*.79+abs(radial)*.135)*(.33+n*.81);
      c=mix(c,hazeColor,(1.-exp(-dist*(.00026+.00163*rain+.004*mist)))*.9);
      if(dist>260.)c=mix(c,coast(-v,dusk),smoothstep(260.,1330.,dist));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  water.rotation.x=-Math.PI/2;water.position.y=-5.02;scene.add(water)
  const last=new V(1e5,0,0)
  let ratio=1,renderScale=1,reflections=2,shadowInterval=.079,dirty=true,lastShadow=-Infinity
  function sunset(value){
    dusk.value=+value
    weather.apply()
    dirty=true
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt((matchMedia('(pointer:coarse)').matches?1850000:8294400)/(innerWidth*innerHeight)))*ratio*renderScale)
    renderer.setSize(innerWidth,innerHeight,false)
  }
  function configure(v){
    const size=[0,1024,2048,3072][v.shadows]
    const sm=sun.shadow
    if(sm.mapSize.x!==size){
      sm.map?.dispose();sm.map=null
      sm.mapSize.set(size,size)
      renderer.shadowMap.enabled=sun.castShadow=!!size
      renderer.shadowMap.needsUpdate=!!size
      lastShadow=-Infinity;dirty=true
    }
    shadowInterval=[1,.16,.11,.079][v.shadows]
    reflections=v.reflections;stamp=-Infinity
    reflected.setSize(384*(reflections||1),216*(reflections||1))
    fx.configure(v)
    const next=v.resolution/100
    if(renderScale!==next||ratio!==1){
      renderScale=next;ratio=1;resize()
    }
  }

  // The river is projected with the matrix that generated the texture.
  // Reuse both together between samples, including on high refresh panels.
  const refEye=new V(),refAngle=new T.Quaternion(),dir=new V(),camUp=new V()
  let stamp=-Infinity,lastFov=0
  if(video)configure(video)
  resize();addEventListener('resize',resize)
  function render(time,where,speed=0,turn=0,velocity){
    const updateShelter=dirty
    if(weather.update(time))dirty=true
    weather.hide()
    const uniforms=water.material.uniforms
    water.position.y=scene.userData.flood?.level??-5.02
    uniforms.floodFront.value=scene.userData.flood?.front??0
    uniforms.pilot.value.copy(where)
    const vx=velocity?.x||0,vz=velocity?.z||0
    const horiz=Math.max(.001,Math.hypot(vx,vz))
    uniforms.wake.value.set(vx/horiz,vz/horiz,T.MathUtils.smoothstep(horiz,5,49))
    water.material.uniforms.t.value=time;skybox.position.copy(camera.position)
    // The deck starts in reflection range. Schedule shadows before the
    // first city draw, including the mirror pass, so a PCF sampler never
    // sees an uninitialized fallback texture on the first frame.
    if((dirty&&(time-lastShadow>=shadowInterval||time<=lastShadow))||last.distanceToSquared(where)>18*18){
      lastShadow=time
      last.copy(where);sun.target.position.copy(where);sun.position.copy(where).addScaledVector(lightDir,335)
      renderer.shadowMap.needsUpdate=true;dirty=false
    }
    refStrength.value=!reflections||scene.userData.inTunnel?0:1-T.MathUtils.smoothstep(Math.abs(where.z),110,225)
    if(refStrength.value===0)stamp=-Infinity
    else if(time<stamp||time-stamp>=1/(reflections===2?45:28)||
      camera.position.distanceToSquared(refEye)>2.25||Math.abs(camera.quaternion.dot(refAngle))<.99972||
      Math.abs(camera.fov-lastFov)>1||mirror.aspect!==camera.aspect){
      stamp=time;lastFov=camera.fov;refEye.copy(camera.position);refAngle.copy(camera.quaternion)
      camera.getWorldDirection(dir)
      camUp.set(0,1,0).applyQuaternion(camera.quaternion)
      mirror.position.copy(camera.position);mirror.position.y=water.position.y*2-camera.position.y
      dir.y*=-1;camUp.y*=-1
      mirror.up.copy(camUp);mirror.lookAt(dir.add(mirror.position))
      mirror.fov=camera.fov+4;mirror.aspect=camera.aspect;mirror.near=.1;mirror.far=4300
      mirror.updateProjectionMatrix();mirror.updateMatrixWorld()
      reflection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
      skybox.position.copy(mirror.position)
      water.visible=false;renderer.setRenderTarget(reflected);renderer.render(scene,mirror);renderer.setRenderTarget(null)
      skybox.position.copy(camera.position);water.visible=true
    }
    if(scene.userData.rain)scene.userData.rain.render(renderer,camera,skybox,water,where,reflections)
    weather.rain(renderer,camera,updateShelter)
    scene.userData.frameInfo=fx.render(scene,camera,speed,turn,dusk.value,time)
    weather.hide()
  }
  // Compile the actual linear-light programs while the hangar is visible.
  // Never reparent the pilot or render the city over the menu during preflight.
  let preparing
  function warm(lead,active,deck,preload){
    if(preparing)return preparing
    const next=()=>new Promise(done=>requestAnimationFrame(done))
    const queue=async()=>{
      await next();await next()
      if(!active()||!renderer.extensions.has('KHR_parallel_shader_compile'))return
      const extra=[...(scene.userData.flightPrograms||[]),...(preload?.()||[])]
      const prev=renderer.getRenderTarget(),jobs=[]
      try{
        renderer.setRenderTarget(reflected)
        jobs.push(renderer.compileAsync(scene,camera))
        for(const root of extra)jobs.push(renderer.compileAsync(root,camera,scene))
        if(lead&&lead.parent!==scene)jobs.push(renderer.compileAsync(lead,camera,scene))
      }finally{
        renderer.setRenderTarget(prev)
      }
      await Promise.all(jobs)
      if(!active())return
      fx.warmClouds(scene,camera)
      // KHR finishes program compilation, but VAOs and instance buffers
      // are still lazy. Exercise the launch views offscreen, one per RAF.
      const probe=new T.PerspectiveCamera(83,1.78,.07,4200)
      for(const [x,y,z,fall] of [[deck.x,deck.top+2,deck.spawnZ+3,0],[deck.x,deck.top+3,deck.exit,-12],[0,9,306,-4]]){
        await next()
        if(!active())break
        probe.position.set(x,y,z);probe.lookAt(x,y+fall,z-80)
        const dest=renderer.getRenderTarget(),prior=reflected.viewport.clone(),skyPos=skybox.position.clone()
        try{
          if(z===deck.spawnZ+3&&sun.castShadow){
            sun.target.position.copy(probe.position)
            sun.position.copy(probe.position).addScaledVector(lightDir,335)
            renderer.shadowMap.needsUpdate=true
          }
          skybox.position.copy(probe.position);water.visible=false
          reflected.viewport.set(0,0,96,54);renderer.setRenderTarget(reflected)
          renderer.render(scene,probe)
        }finally{
          reflected.viewport.copy(prior);water.visible=true;skybox.position.copy(skyPos)
          renderer.setRenderTarget(dest)
        }
      }
    }
    preparing=queue()
    return preparing
  }
  // The driver defers buffer allocation and shader binding until a real
  // draw. Warm only the pier in a small corner of the offscreen target.
  function primePark(pier){
    const target=renderer.getRenderTarget(),previous=reflected.viewport.clone()
    const first=new T.PerspectiveCamera(82,1.77,.1,480)
    first.position.set(-166,31,-997);first.lookAt(-192,11,-1123);first.updateMatrixWorld()
    const hidden=scene.children.filter(m=>m.visible&&!m.isLight&&m!==pier.root)
    try{
      for(const m of hidden)m.visible=false
      reflected.viewport.set(0,0,96,54)
      renderer.setRenderTarget(reflected)
      // Allocate the depth texture before any shadow sampler is bound.
      renderer.shadowMap.needsUpdate=true
      pier.update(0,first.position,0);pier.drawGuests(first.position,first)
      renderer.render(scene,first)
    }finally{
      for(const m of hidden)m.visible=true
      reflected.viewport.copy(previous)
      renderer.setRenderTarget(target)
    }
  }
  return {scene,camera,renderer,render,configure,sunset,warm,primePark,weather,get dusk(){return dusk.value===1},showcase:hall=>fx.render(hall,camera),shadow:()=>dirty=true,scale(s){if(s!==ratio){ratio=s;resize()}}}
}
