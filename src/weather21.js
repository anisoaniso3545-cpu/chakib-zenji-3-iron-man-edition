import * as T from 'three'

// Shared by the sky, concrete, glass, street puddles, volumetric pass and rain.
// All colors on this side of the final ACES pass are scene-linear.
const modes=['auto','clear','cloudy','rain','mist']
const presets={
 clear:[0,0,0,.015], cloudy:[.74,0,.09,.04],
 rain:[1,1,.28,1], mist:[.33,0,.95,.43]
}
const cycle=[
 [0,'clear'],[15,'clear'],[43,'cloudy'],[54,'cloudy'],
 [78,'rain'],[104,'rain'],[130,'mist'],[147,'mist'],[185,'clear']
]
const smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp

// Three independent channels for the cloud deck, rainfall and low river fog.
// Wet pavement has a fourth channel so a drying street outlasts the shower.
function forecast(t,out){
  const phase=t%cycle.at(-1)[0]
  for(let i=1;i<cycle.length;i++)if(phase<=cycle[i][0]){
    const [a,from]=cycle[i-1],[b,to]=cycle[i],u=smooth(phase,a,b)
    for(let k=0;k<4;k++)out[k]=lerp(presets[from][k],presets[to][k],u)
    if(from==='rain')out[3]=lerp(1,presets[to][3],u*u*u)
    return
  }
}

// City-height lookup from the actual meshes, including damage, open bridges,
// moving sections and missing floors. No permanent boxes over destroyed roofs.
// 34 m margin from the centre gives the continuous near field 6 m of overlap.
function shelters(){
  const span=68,h=512,far=h+16,dim=256,layer=24
  const depth=new T.DepthTexture(dim,dim,T.UnsignedIntType)
  const target=new T.WebGLRenderTarget(dim,dim,{depthTexture:depth})
  const eye=new T.OrthographicCamera(-span*.5,span*.5,span*.5,-span*.5,0,far)
  eye.up.set(0,0,-1);eye.layers.set(layer)
  const mask=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  const origin=new T.Vector2(),roof={value:depth},centre={value:origin}
  // Removing a canopy mutates its index buffer without changing the square
  // metres of demolished floor area. Keep roof index revisions separately.
  const roofs=new Map()
  function roofChanged(){
    for(const [index,revision] of roofs)if(index.version!==revision)return true
    return false
  }
  let stamp=-1e4,area=-1,frames=0
  function redraw(renderer,scene,camera,city,blocks,time,dirty){
    const p=camera.position
    if(!dirty&&area===blocks?.stats.area&&time>=stamp&&time-stamp<.34&&
      (p.x-origin.x)**2+(p.z-origin.y)**2<6*6&&!roofChanged())return
    area=blocks?.stats.area;stamp=time;frames++
    origin.set(p.x,p.z)
    eye.position.set(p.x,h,p.z);eye.lookAt(p.x,0,p.z)
    // Keep sprites, aerial effects and the hero's own body out of the map.
    // The extra layer is reserved for this orthographic camera only.
    roofs.clear()
    scene.traverseVisible(o=>{
      if(!o.isMesh||o.material?.transparent||o.material?.visible===false)return
      if(o.castShadow||o.material===city?.pavement||o.material===city?.divot||
        (o.receiveShadow&&o.isInstancedMesh)){
        o.layers.enable(layer)
        const g=o.geometry
        if(g.attributes.skinUVW&&g.index)roofs.set(g.index,g.index.version)
      }
    })
    const old=scene.overrideMaterial,prev=renderer.getRenderTarget()
    const pending=renderer.shadowMap.needsUpdate
    try{
      scene.overrideMaterial=mask
      renderer.shadowMap.needsUpdate=false
      renderer.setRenderTarget(target)
      renderer.render(scene,eye)
    }finally{
      renderer.setRenderTarget(prev)
      renderer.shadowMap.needsUpdate=pending
      scene.overrideMaterial=old
    }
  }
  const sample=`
    uniform sampler2D roof;
    uniform vec2 centre;
    float surface(vec2 p) {
      vec2 uv=.5+(p-centre)*vec2(1.,-1.)/${span}.;
      float z=texture2D(roof,uv).r;
      return max(-5.015,${h}.-z*${far}.);
    }
  `
  return {redraw,sample,uniforms:{roof,centre},get frames(){return frames}}
}

function droplets(scene,climate) {
  const cover=shelters()
  let seed=0x210f3
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // Recycle a seeded field of droplets around the camera. The world phases
  // are independent of camera motion. Project a shutter trail along gravity.
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,0,0, 1,0,0, 1,1,0, -1,1,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  const count=25400
  geometry.setAttribute('aSeed',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},rand),4))
  const width={value:1600}
  const streaks=new T.Mesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...climate,...cover.uniforms,width},
    vertexShader:`
      attribute vec4 aSeed;
      uniform float clock,rain,width;
      uniform vec2 wind;
      varying vec2 uvDrop;
      varying float brightness;
      ${cover.sample}
      void main(){
        float speed=10.4+aSeed.w*9.7;
        vec3 drift=vec3(wind.x,-speed,wind.y);
        vec3 cells=vec3(40.,30.,40.);
        vec3 p=aSeed.xyz*cells+vec3(-clock*2.9,-speed*clock,-clock*1.14);
        vec3 q=mod(p-cameraPosition+.5*cells,cells)-.5*cells;
        p=q+cameraPosition;
        vec4 v=viewMatrix*vec4(p,1.);
        gl_Position=vec4(0.,2.,0.,1.);brightness=0.;uvDrop=vec2(0.);
        float d=length(q);
        if(v.z>-.53||d>19.)return;
        float fall=smoothstep(.64,2.4,d)*(1.-smoothstep(8.,19.,d))*(1.-smoothstep(11.,15.,abs(q.y)));
        float roofY=surface(p.xz);
        if(p.y<roofY+.055)return;
        // Project both ends first. The thin ribbon then has a stable width
        // in screen pixels and remains visible when the pilot looks down.
        vec4 a=projectionMatrix*v;
        vec4 b=projectionMatrix*viewMatrix*vec4(p-drift*(.0071+.013*aSeed.w),1.);
        vec2 axis=b.xy/b.w-a.xy/a.w;
        axis*=inversesqrt(max(dot(axis,axis),1.e-10));
        vec2 side=vec2(-axis.y,axis.x);
        uvDrop=position.xy;
        gl_Position=mix(a,b,position.y);
        float wide=.87+min(1.05,3.8/d)+.29*aSeed.w;
        gl_Position.xy+=position.x*side*wide*gl_Position.w/width;
        brightness=fall*rain*(.19+.255*aSeed.w);
      }`,
    fragmentShader:`
      uniform float dusk;
      varying float brightness;
      varying vec2 uvDrop;
      void main(){
        float fade=(1.-uvDrop.x*uvDrop.x)*(1.-uvDrop.y*uvDrop.y);
        gl_FragColor=vec4(mix(vec3(.64,.79,.92),vec3(.94,.651,.58),dusk),fade*brightness);
      }`
  }))
  streaks.name='Weather / Rain streaks'
  streaks.frustumCulled=false;streaks.renderOrder=24;streaks.visible=false
  scene.add(streaks)
  // Rings are oriented on horizontal surfaces. Samples from the same
  // overhead depth prevent floating splashes along vertical roof edges.
  // Share one immutable seed buffer, and dispatch the smaller ring field directly.
  const ripples=new T.InstancedBufferGeometry()
  ripples.setAttribute('position',geometry.getAttribute('position'))
  ripples.setAttribute('aSeed',geometry.getAttribute('aSeed'))
  ripples.setIndex(geometry.index)
  const rings=new T.Mesh(ripples,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...climate,...cover.uniforms},
    vertexShader:`
      attribute vec4 aSeed;
      uniform float clock,rain;
      varying vec2 uvRing;
      varying float brightness,life;
      ${cover.sample}
      void main(){
        gl_Position=vec4(0.,2.,0.,1.);brightness=0.;life=0.;uvRing=vec2(0.);
        float age=clock*(1.73+aSeed.z*.97)+aSeed.x;
        life=fract(age);
        vec2 p=aSeed.xy*26.+floor(age)*vec2(.73,1.93);
        vec2 q=mod(p-cameraPosition.xz+13.,26.)-13.;
        p=q+cameraPosition.xz;
        float y=surface(p);
        if(y>cameraPosition.y||cameraPosition.y-y>17.)return;
        if(abs(y-surface(p+vec2(.27,.19)))>.1||abs(y-surface(p-vec2(.27,.19)))>.1)return;
        uvRing=vec2(position.x,position.y*2.-1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p.x+.119*uvRing.x,y+.022,p.y+.119*uvRing.y,1.);
        brightness=rain*.54*(1.-smoothstep(6.,13.,length(q)))*(1.-life);
      }`,
    fragmentShader:`
      varying vec2 uvRing;
      varying float brightness,life;
      void main(){
        float d=length(uvRing);
        float crest=1.-smoothstep(.043,.16,abs(d-life*.92));
        float splash=1.-smoothstep(.0,.13,d);
        gl_FragColor=vec4(.8,.87,.94,brightness*(.51*crest+splash*(1.-smoothstep(0.,.21,life))));
      }`
  }))
  rings.name='Weather / Surface ripples'
  rings.frustumCulled=false;rings.renderOrder=23;rings.visible=false
  scene.add(rings)
  return {
    hide(){streaks.visible=rings.visible=false},
    show(renderer,camera,city,blocks,dirty){
      const amount=climate.rain.value
      if(amount<.003)return
      cover.redraw(renderer,scene,camera,city,blocks,climate.clock.value,dirty)
      width.value=renderer.domElement.width
      geometry.instanceCount=Math.floor(count*(.27+.73*amount))
      ripples.instanceCount=Math.floor(geometry.instanceCount*.105)
      streaks.visible=true;rings.visible=true
    },
    get frames(){return cover.frames}
  }
}

export function seasonalLight(scene,sun,rim,hemi,sunDir,dusk){
  const storm={value:0},rain={value:0},mist={value:0},wetness={value:0},wind={value:new T.Vector2()},clock={value:0}
  const climate=scene.userData.climate={storm,rain,mist,wetness,wind,clock,dusk,sunDir:{value:sunDir}}
  const drops=droplets(scene,climate)
  const shared=[storm,rain,mist,wetness],start=[...presets.clear],target=[...presets.clear]
  let city,blocks,mode='auto',elapsed=0,stamp=null,blend=0
  const atmosphere=new T.Color(),sky=new T.Color(),ground=new T.Color()
  const direction=new T.Vector3(),key=new T.Color(),fill=new T.Color()
  function apply(){
    const cloud=storm.value,water=rain.value,fog=mist.value
    const late=dusk.value===1
    // A broad, cool sky and bounced pavement replace direct light under a
    // closed cloud layer. Leave enough contrast for a red suit in a canyon.
    const soft=Math.min(1,.9*cloud+.34*fog),cut=1-.76*cloud-.34*fog
    const shift=.986+.014*Math.cos(elapsed*.223)
    sun.color.setHex(late?0xffaf73:0xffe6c8).lerp(key.setHex(late?0xffd0ae:0xc2dcf7),soft*.93)
    sun.intensity=(late?4.47:4.09)*Math.max(.125,cut)*shift
    sun.shadow.intensity=1-.47*soft
    sun.shadow.radius=1.28+cloud*2.7
    rim.color.setHex(late?0xffdaa4:0xc0e0ff).lerp(fill.setHex(0x9bc4eb),soft)
    rim.intensity=(late?.41:.52)+.18*cloud
    scene.environmentIntensity=(late?.675:.91)-.146*soft-.128*water
    hemi.color.setHex(late?0xa9bbf3:0xc8e1ff).lerp(sky.setHex(0xb4c9e2),soft)
    hemi.groundColor.setHex(late?0xf8a67e:0xf3d6c1).lerp(ground.setHex(0xa6b8c5),soft)
    hemi.intensity=(late?1.12:1.04)+.42*soft-.21*water
    scene.fog.color.setHex(late?0xc99c8b:0x9eb7ca)
      .lerp(atmosphere.setHex(late?0x967f85:0x8b9faf),soft)
      .lerp(atmosphere.setHex(0x657d91),water*.93)
      .lerp(atmosphere.setHex(late?0xc8ada4:0xb4bec4),fog*.91)
    scene.fog.density=(late?.00122:.00112)+.00031*cloud+.00082*water+.00172*fog
    direction.set(-.44,late?.22:.885,late?-.8:.62).normalize()
    wind.value.set(-2.9,-1.14)
    if(sunDir.distanceToSquared(direction)>1.e-9){sunDir.copy(direction);return true}
    return false
  }
  function update(time){
    const dt=stamp===null?0:Math.max(0,Math.min(.25,time-stamp))
    stamp=time;elapsed+=dt;clock.value=elapsed
    if(mode==='auto')forecast(elapsed,target)
    else for(let i=0;i<4;i++)target[i]=presets[mode][i]
    blend=Math.min(1,blend+dt/2.1)
    const u=smooth(blend,0,1)
    for(let i=0;i<4;i++)shared[i].value=lerp(start[i],target[i],u)
    return apply()
  }
  function set(key,immediate=false){
    if(!modes.includes(key))throw Error('Unknown weather mode '+key)
    for(let i=0;i<4;i++)start[i]=shared[i].value
    mode=key;blend=immediate?1:0
    update(stamp??0)
    return mode
  }
  set('auto',true)
  return {
    set,update,apply,
    next(immediate=false){return set(modes[(modes.indexOf(mode)+1)%modes.length],immediate)},
    city(map,world){city=map;blocks=world},
    get label(){return mode[0].toUpperCase()+mode.slice(1)},
    get mode(){return mode},
    get state(){return {mode,elapsed,storm:storm.value,rain:rain.value,mist:mist.value,wetness:wetness.value,shelterFrames:drops.frames}},
    hide:drops.hide,
    rain(renderer,camera,dirty){drops.show(renderer,camera,city,blocks,dirty)}
  }
}
