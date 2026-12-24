import * as T from 'three'

// The discharge climbs the spire and fans out in the inclined plane of the
// existing aperture. Geometry follows that plane even from the far bank.
const columnGLSL=`
 uniform float seconds,height,seal,apertureScale;
 uniform vec2 tilt;
 const float tau=6.28318530718;
 vec3 current(float u,float a,float radius) {
   float flare=smoothstep(.57,1.,u), join=smoothstep(.64,.85,u);
   float t=seconds*.48+seal*2.;
   float k=u*13.-seconds*4.;
   float launch=1.-smoothstep(.0,.11,u);
   vec2 drift=(vec2(sin(k+.6*sin(3.*u)),cos(k*.83))* .27 +
     vec2(cos(1.7*k),sin(1.36*k))*.14)*(1.-launch)*(1.-join);
   float r=radius*(1.+.39*launch+.08*sin(k*1.6)+.06*cos(24.*u-seconds*9.));
   // Unwind at the collector. The outer fibres have a common spiral pitch.
   r=mix(r,1.42+radius*.38+55.*pow(flare,2.4),smoothstep(.52,.96,u));
   r*=mix(1.,apertureScale,join);
   float spiral=1.6*log(.024+r/112.)-t;
   float theta=a+mix(u*7.3-seconds*1.57,spiral+6.2831853-seconds*1.09,join);
   vec2 p=vec2(cos(theta),sin(theta))*r+drift;
   float rem=max(0.,1.-u/.832);
   float h=height*(1.-rem*(1.-smoothstep(.6,.838,u)));
   // Stay a hair under the glass; let the disc shader continue the energy
   // across the opposite face without a hard seam or depth fighting.
   return vec3(p.x,h+(p.y*tilt.x-.09)*join,p.y*mix(1.,tilt.y,join));
 }
`

// Indexed ring strips, re-used every frame. First two sleeves stay visible on
// small phones. The high quality outer tracks only cost the trailing indices.
function tube(){
 const geom=new T.BufferGeometry(),xyz=[],idx=[]
 let mobile=0
 for(const layer of [1,0,2,3]){
   const columns=layer===1?24:32,rows=layer>=2?64:48
   for(let j=0;j<=rows;j++){
     for(let i=0;i<=columns;i++){
       const k=xyz.length/3,m=k+columns+1
       xyz.push(j/rows,i/columns,layer)
       if(i<columns&&j<rows)idx.push(k,m,k+1,k+1,m,m+1)
     }
   }
   if(layer===0)mobile=idx.length
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geom.setIndex(idx)
 geom.userData.low=mobile
 return geom
}

function discharge(uniforms){
 const stream=new T.Mesh(tube(),new T.ShaderMaterial({
   transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
   uniforms,blending:T.NormalBlending,premultipliedAlpha:true,
   vertexShader:columnGLSL+`
    varying vec3 v;
    varying float view;
    void main(){
      v=position;
      float u=v.x,a=v.y*tau;
      float r=v.z<.5?1.10:(v.z<1.5?5.4:(v.z<2.5?2.86:6.5));
      r*=1.+.076*sin(3.*a+seconds*2.7-u*23.)+.04*cos(a*7.+u*9.);
      if(v.z>2.5)r*=(.39+.76*sin(u*3.141593))*(.9+.23*sin(u*17.-seconds*4.3));
      vec3 p=current(u,a,r);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      view=abs(dot(normalize(-mv.xyz),normalize(normalMatrix*vec3(p.x,0.,p.z))));
    }`,
   fragmentShader:`
    varying vec3 v;
    varying float view;
    uniform float seconds,seal;
    float line(float d,float w){
      float slope=min(1.,fwidth(d));
      float a=w+.6*slope;
      return w/max(a,.0001)*(1.-smoothstep(0.,a,abs(d)));
    }
    void main(){
      float u=v.x, t=seconds, a=v.y*6.2831853;
      float q=u*30.-t*12.+.37*sin(5.*a-15.*u+t*5.);
      float fibre=a*3.+q*.27+.53*sin(q*.4-a*2.+t);
      float streak=.5+.5*sin(q*.91-.3*cos(q+a*3.));
      float wave=pow(.5+.5*sin(u*20.-t*8.+.35*sin(a*4.)),6.);
      float splits=line(sin(fibre),.23)+.58*line(sin(1.666667*fibre+q*.5),.09);
      float plume=smoothstep(.59,.83,u);
      float intensity;
      vec3 tint;
      if(v.z<.5){
        intensity=.41+.13*streak+.35*wave+.63*splits;
        tint=mix(vec3(.24,.56,1.),vec3(.86,1.,1.),.38+streak*.56);
      }else if(v.z<1.5){
        intensity=(.18+.28*wave+.2*streak+.77*splits)*(.16+.48*view*view);
        tint=mix(vec3(.25,.079,.99),vec3(.12,.62,1.),streak);
      }else if(v.z<2.5){
        float lash=line(sin(a*2.-u*4.+t*.57+.29*sin(q*.46)),.105);
        intensity=(lash+.071+.47*splits)*(.4+.56*streak+.43*wave);
        tint=mix(vec3(.42,.27,1.),vec3(.36,.79,1.),wave);
      }else{
        float roots=sin(1.5*a-1.42*t+.43*sin(14.*u-5.*t)+.67*sin(u*7.+t*.73));
        intensity=(line(roots,.124)*.83+line(roots,.49)*.13)*(.47+.57*streak+.55*wave);
        tint=mix(vec3(.09,.58,1.),vec3(.38,.09,1.),.5+.5*cos(a-t));
      }
      intensity*=mix(1.,.012+splits*.12,plume)*(1.-smoothstep(.85,1.,u));
      float off=1.-smoothstep(-.095,.055,seal*3.35-u);
      intensity*=mix(1.,off,smoothstep(.0,.045,seal));
      intensity*=smoothstep(.0,.034,u);
      // Premultiply the radiance and extinction separately. Without extinction,
      // additive filaments bleach to a white bar against the midday sky.
      float absorption=min(.86,intensity*(v.z<.5?.25:(v.z<1.5?.69:.61)));
      vec3 glow=v.z<.5?tint*1.17:tint*vec3(.83,.78,1.);
      gl_FragColor=vec4(glow*intensity,absorption);
    }`
 }))
 stream.name='Axiom / discharge and radial spill'
 stream.renderOrder=3;stream.frustumCulled=false
 return stream
}

function sparkTracks(uniforms){
 const g=new T.BufferGeometry(),data=[]
 for(let i=0;i<298;i++)data.push((.6180339*i)%1,(.75487766*i)%1,(.413471*i)%1)
 g.setAttribute('position',new T.Float32BufferAttribute(data,3))
 const sparks=new T.Points(g,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
   vertexShader:columnGLSL+`
     varying float weight;
     void main(){
       float u=fract(position.x+seconds*(.26+.51*position.z));
       vec3 p=current(u,tau*position.y,3.+position.z*5.);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
       gl_PointSize=clamp((92.+385.*position.z)/max(1.,gl_Position.w),1.,9.);
       weight=.79*min(1.,smoothstep(.0,.17,u)*(1.-smoothstep(.78,.97,u)))*(1.-smoothstep(.05,.29,seal));
     }`,
   fragmentShader:`
    varying float weight;
    void main(){
       vec2 p=gl_PointCoord-.5;
       gl_FragColor=vec4(.47,.81,1.,weight*(1.-smoothstep(.01,.21,dot(p,p))));
    }`
 }))
 sparks.name='Axiom / ion spray'
 sparks.frustumCulled=false;sparks.renderOrder=4
 return sparks
}

function caustics(uniforms){
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
   vertexShader:`
     varying vec2 uv0;
     varying float light,flake;
     uniform float height,seconds,seal;
     void main(){
       uv0=uv*2.-1.;
       flake=position.z;
       vec4 p=modelViewMatrix*vec4(0.,flake*height,0.,1.);
       float width=1.+.084*cos(seconds*7.2);
       float burst=pow(max(0.,1.-abs(seal-.25)*4.),2.);
       p.xy+=uv0*mix(vec2(19.,12.),vec2(23.,17.),flake)*width*(1.+burst);
       gl_Position=projectionMatrix*p;
       light=(1.-smoothstep(.02+flake*.23,.17+flake*.27,seal))*(1.+burst);
     }`,
   fragmentShader:`
     varying vec2 uv0;
     varying float light,flake;
     void main(){
       float d=length(uv0);
       float halo=pow(max(0.,1.-d),3.);
       float crosslight=(1.-smoothstep(.0,.035,abs(uv0.y)))*(1.-smoothstep(.0,.91,d));
       vec3 tint=mix(vec3(.16,.29,.88),vec3(.85,.96,1.),halo);
       gl_FragColor=vec4(tint,light*(halo*.66+.32*crosslight));
     }`
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,1,0,0,1],3))
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1],2))
 g.setIndex([0,1,2,0,2,3,4,5,6,4,6,7])
 const halo=new T.Mesh(g,material)
 halo.renderOrder=5;halo.frustumCulled=false;halo.name='Axiom / point glints'
 return halo
}

// Hex cells live on an ellipsoidal surface with derivative-smoothed edges.
// Angular wavefronts traverse the shell in response to individual impacts.
function shield(){
 const uniforms={seconds:{value:0},elapsed:{value:2},hitAxis:{value:new T.Vector3(1,0,0)},release:{value:0}}
 const mesh=new T.Mesh(new T.SphereGeometry(1,64,48),new T.ShaderMaterial({
   transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,uniforms,
   vertexShader:`
    varying vec3 eye,n,s;
    uniform vec3 hitAxis;
    uniform float release,elapsed;
    void main(){
      s=position;
      float front=length(hitAxis-s)-elapsed*2.85;
      float shake=.031*exp(-75.*front*front-2.*elapsed);
      vec4 p=modelViewMatrix*vec4(s*(1.+shake+.044*release),1.);
      n=normalMatrix*normal; eye=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    varying vec3 n,eye,s;
    uniform vec3 hitAxis;
    uniform float seconds,elapsed,release;
    float band(float d,float w){return 1.-smoothstep(.0,w,abs(d));}
    void main(){
      vec3 u=normalize(s);
      float rim=1.-abs(dot(normalize(n),normalize(eye)));
      float v0=atan(u.z,u.x+.00001)*.15915494;
      // Periodic coordinate to keep the back seam closed.
      vec2 uv=vec2(36.*v0,u.y*17.);
      vec2 axis=vec2(1.,1.7320508);
      vec2 h=mod(uv+.5*axis,axis)-.5*axis;
      vec2 q=mod(uv,axis)-.5*axis;
      if(dot(q,q)<dot(h,h))h=q;
      vec2 cell=uv-h;
      float rand=fract(sin(dot(mod(cell,vec2(36.,62.)),vec2(47.37,11.316)))*1147.72);
      h=abs(h);
      float hex=max(h.x,dot(h,vec2(.5,.8660254)));
      float pix=clamp(fwidth(hex),.001,.3);
      float wire=smoothstep(.487-pix*.68,.5,hex)*min(1.,.092/pix);
      float node=smoothstep(.525,.572,length(h));
      float poles=1.-smoothstep(.88,.998,abs(u.y));
      float sweep=sin(6.2831853*v0*3.-seconds*1.35+u.y*6.);
      float stripe=pow(.5+.5*sweep,16.);
      float dom=pow(max(0.,rim),3.);
      float depth=length(u-hitAxis);
      float delta=depth-elapsed*2.85;
      float damp=1.-smoothstep(.0,.78,elapsed);
      float flash=exp(-depth*depth*17.-elapsed*6.);
      float shock=(band(delta,.102)+.63*band(delta+.16,.044))*damp;
      float wave=band(delta,.36)*damp;
      float dropout=release*2.6-.25-abs(cell.y)*.035-.45*rand;
      float unlock=band(dropout,.29);
      float field=(.018+.045*stripe+.095*dom+.22*flash)*(1.-.49*rand);
      float lining=.19+.36*stripe+.27*dom+wave;
      float opacity=.53*dom+field+poles*(wire*lining+.49*node*stripe)+.62*shock+.43*flash+.29*wave+.42*unlock;
      opacity*=1.-smoothstep(.0,.24,dropout);
      if(!gl_FrontFacing)opacity*=.32;
      vec3 color=mix(vec3(.055,.218,.44),vec3(.31,.77,1.),min(1.,wire+.44*dom+.65*stripe));
      color+=vec3(.35,.76,1.)*(shock*1.85+flash+dom*.33);
      color+=vec3(.39,.14,.87)*(.25+.7*rand)*wave+vec3(.84,.72,1.)*unlock;
      gl_FragColor=vec4(color,min(1.,opacity));
    }`
 }))
 mesh.name='Axiom / protective field'
 mesh.renderOrder=2
 return mesh
}

export function powerLink(root,portal,disc){
 // A depth-only insert follows the visible opening. Looking down on the
 // portal must not reveal the beam, shield or city through its opaque throat.
 const occluder=new T.Mesh(new T.CircleGeometry(63.3,64),
    new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:true,depthTest:true,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:5}))
 occluder.name='Aperture / depth insert'
 disc.add(occluder)
 const angle=disc.rotation.x
 const uniforms={seconds:{value:0},height:{value:0},seal:{value:0},apertureScale:{value:1},
    tilt:{value:new T.Vector2(Math.cos(angle),Math.sin(angle))}}
 const jet=discharge(uniforms),dust=sparkTracks(uniforms),glow=caustics(uniforms),field=shield()
 root.add(jet,dust,glow,field)
 let unlocked=-1,last=-1,impact=-5,prev=0
 function reset(){unlocked=-1;last=-1;impact=-5;prev=0}
 function paint(core,t,locked,seal,quality){
   if(t<last)reset()
   last=t
   const fx=field.material.uniforms
   field.position.copy(core.pos).y+=core.height*.49
   field.scale.set(23,core.height*.61,23)
   if(locked){
     unlocked=-1
     if(core.flash>prev&&t-impact>.23&&core.hitPoint){
        const d=fx.hitAxis.value
        d.subVectors(core.hitPoint,field.position).divide(field.scale)
        if(d.lengthSq()<.0001)d.set(1,0,0)
        d.normalize()
        impact=t
     }
   }else if(unlocked<0)unlocked=t
   prev=core.flash
   field.visible=locked||t-unlocked<.77
   fx.release.value=locked?0:Math.min(1,(t-unlocked)/.77)
   fx.seconds.value=t
   fx.elapsed.value=Math.min(2.,t-impact)
   const light=quality==='low'||quality==='medium'
   jet.visible=seal<.34;dust.visible=!light&&seal<.29;glow.visible=seal<.49
   if(!glow.visible)return
   jet.geometry.setDrawRange(0,light?jet.geometry.userData.low:jet.geometry.index.count)
   // Set the foot just inside the discharge crown, below the rotating aperture.
   jet.position.copy(core.pos).y+=core.height*.956
   dust.position.copy(jet.position);glow.position.copy(jet.position)
   uniforms.seconds.value=t
   uniforms.height.value=portal.y-jet.position.y
   uniforms.seal.value=seal
   uniforms.apertureScale.value=disc.scale.x
 }
 return {paint,reset}
}
