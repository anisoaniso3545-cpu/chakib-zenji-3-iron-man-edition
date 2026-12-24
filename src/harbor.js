import {pushBox} from './contacts27.js'
import * as T from 'three'

const V=T.Vector3, SEA=-5.02, END=1050
const {sin,cos,abs,min,max,exp,PI,hypot}=Math
const {smoothstep,clamp}=T.MathUtils

// Build four rigid sections per vessel. The local bow points in +X.
// Each section is a single surface with flat normals and vertex colors.
function shipyard(express){
  const skin=express?0xe5e6db:0xffbc18,band=express?0x168997:0xe6780c
  const bottom=0x202c38,rubber=0x131e26,deck=0xab9981,glass=0x173648
  const rail=0xe7e6d7,sill=0x45535b
  let vertices=[],colors=[]
  const color=new T.Color()
  function quad(c,a,b,d,e){
    color.setHex(c)
    for(const v of [a,b,d,d,e,a]){
      vertices.push(...v)
      colors.push(color.r,color.g,color.b)
    }
  }
  function pane(a,b,d,e){
    // Narrow vertical gaps between raked rear windows.
    quad(sill,a,b,d,e)
  }
  // Hull and cabin cross-sections each support a changing beam, deck
  // height and rake of the windows at the ends.
  function strip(c,x0,x1,y0,y1,z0,z1,x2=x0,x3=x1,z2=z0,z3=z1){
    const l=[x0,y0,-z0],r=[x1,y0,-z1],u=[x2,y1,-z2],v=[x3,y1,-z3]
    const L=[x0,y0,z0],R=[x1,y0,z1],U=[x2,y1,z2],W=[x3,y1,z3]
    quad(c,L,R,W,U);quad(c,l,u,v,r)
    quad(c,l,L,U,u);quad(c,R,r,v,W)
    quad(c,u,U,W,v);quad(c,l,r,R,L)
  }
  function box(c,x,y,z,w,h,d){
    const a=x-w/2,b=x+w/2,i=y-h/2,j=y+h/2,k=z-d/2,l=z+d/2
    const l0=[a,i,k],r0=[b,i,k],l1=[a,j,k],r1=[b,j,k]
    const L0=[a,i,l],R0=[b,i,l],L1=[a,j,l],R1=[b,j,l]
    quad(c,L0,R0,R1,L1);quad(c,l0,l1,r1,r0)
    quad(c,l0,L0,L1,l1);quad(c,R0,r0,r1,R1)
    quad(c,l1,L1,R1,r1);quad(c,l0,r0,R0,L0)
  }
  function buoy(x,y,z){
    for(let i=0;i<16;i++){
      const p=(j,r)=>[x+cos(j*PI/8)*r,y+sin(j*PI/8)*r,z]
      const a=p(i,.32),b=p(i+1,.32),c=p(i+1,.186),d=p(i,.186)
      const ink=i%4===0?rail:0xf64113
      if(z>0)quad(ink,a,b,c,d)
      else quad(ink,b,a,d,c)
    }
  }
  const parts=[]
  function save(center,bounds){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.translate(-center[0],-center[1],0)
    g.computeVertexNormals()
    const hit=bounds.map(([x0,x1,y0,y1,z])=>new T.Box3(
      new V(x0-center[0],y0-center[1],-z),new V(x1-center[0],y1-center[1],z)))
    parts.push({g,offset:new V(...center,0),hit})
    vertices=[];colors=[]
  }
  const sections=[[-10.6,2.01,1.56],[-9.35,2.62,1.52],[0,2.72,1.52],[6.3,2.63,1.56],[8.5,2.13,1.66],[10.4,1.05,1.78],[11.3,.16,1.87]]
  for(let i=1;i<sections.length;i++){
    const [x,a,u]=sections[i-1],[X,b,v]=sections[i]
    const layers=[[-.62,.68,bottom],[.08,.88,bottom],[.16,.91,band],[.31,.943,rubber],[.36,.97,skin],[.81,1,rubber],[.94,1,skin],[1,1,deck]]
    for(let j=1;j<layers.length;j++){
      const f=([scale,k])=>[scale<0?scale:scale*u,scale<0?scale:scale*v,a*k,b*k]
      const [y0,y1,z0,z1]=f(layers[j-1]),[y2,y3,z2,z3]=f(layers[j])
      const ink=layers[j-1][2]
      for(const s of [-1,1]){
        const A=[x,y0,s*z0],B=[X,y1,s*z1],C=[X,y3,s*z3],D=[x,y2,s*z2]
        if(s>0)quad(ink,A,B,C,D)
        else quad(ink,B,A,D,C)
      }
      if(i===1||i===3)quad(bottom,[x,y0,-z0],[x,y0,z0],[x,y2,z2],[x,y2,-z2])
      if(i===2||i===6)quad(bottom,[X,y1,z1],[X,y1,-z1],[X,y3,-z3],[X,y3,z3])
    }
    quad(deck,[x,u,-a],[x,u,a],[X,v,b],[X,v,-b])
    if(i===2||i===6){
      const bow=i===6
      for(const s of [-1,1]){
        const start=bow?6.75:-10.3,len=bow?1.82:3.06
        for(const y of [1.91,2.39])box(rail,start+len*.5,y,2.02*s,len+.08,.047,.045)
        for(let k=0;k<4;k++)box(rail,start+k*len/3,1.96,2.02*s,.055,.9,.055)
        box(rubber,bow?7.04:-8.57,.79,s*(bow?2.54:2.64),.33,.87,.17)
        box(rubber,bow?4.7:-4.7,.76,s*2.7,.32,.82,.16)
        box(sill,bow?8.3:-9.2,1.76,1.45*s,.18,.4,.18)
        box(sill,bow?8.3:-9.2,1.96,1.45*s,.34,.06,.19)
      }
      if(!bow){
        box(rail,-10.36,2.39,0,.048,.045,4.07)
        box(rubber,-10.58,.87,0,.18,.36,4.05)
      }
      if(bow)save([5,.79],[[0,6.35,-.53,1.56,2.68],[6.35,8.69,-.38,1.7,2.38],[8.69,10.48,-.32,1.84,1.38],[10.48,11.3,-.17,1.88,.5]])
      else save([-5,.79],[[-10.58,-9.41,-.49,1.56,2.2],[-9.41,0,-.55,1.52,2.7]])
    }
  }
  strip(skin,-7.77,6.9,1.47,2.01,2.34,2.34)
  strip(glass,-7.77,6.9,2.01,3.51,2.34,2.34,-7.1,5.64,2.21,2.21)
  strip(skin,-7.43,5.91,3.51,3.76,2.42,2.42,-7.25,5.7,2.35,2.35)
  // The channels under the roof are exposed when the canopy separates.
  box(sill,-.83,3.776,0,12.41,.039,4.21)
  for(let i=0;i<6;i++)box(bottom,-6.33+i*2.15,3.8,0,.096,.083,4.34)
  for(let j=-1;j<2;j++){
    const z=j*1.1
    pane([-7.8,2,z+.045],[-7.131,3.51,z+.045],[-7.131,3.51,z-.045],[-7.8,2,z-.045])
    pane([6.944,2,z-.041],[5.674,3.51,z-.041],[5.674,3.51,z+.041],[6.944,2,z+.041])
  }
  for(const s of [-1,1]){
    for(let i=0;i<11;i++){
      const x=-6.93+i*1.22
      box(bottom,x,2.76,s*2.328,.074,1.49,.051)
      box(i%3===0?0x819ca4:0x507684,x+.61,3.265,s*2.28,1.13,.098,.034)
    }
    for(let k=0;k<3;k++){
      const x=-.86+k*.61,z=s*2.707
      const a=[x,.65,z],b=[x+.29,.65,z],d=[x+.56,1.146,z],e=[x+.27,1.146,z]
      if(s>0)quad(bottom,a,b,d,e)
      else quad(bottom,b,a,e,d)
    }
    box(band,-.44,1.75,2.35*s,12.58,.118,.074)
    box(bottom,-5.11,2.58,2.356*s,1.09,2.12,.071)
    box(skin,-5.11,2.58,2.399*s,.98,2.03,.057)
    box(glass,-5.11,2.93,2.435*s,.69,.97,.033)
    box(rubber,-4.76,2.28,2.452*s,.078,.175,.057)
    buoy(-6.43,2.34,s*2.426)
    box(band,3.31,1.59,2.418*s,.18,.11,.22)
  }
  save([-.66,2.57],[[-7.38,5.97,1.5,3.82,2.34],[5.97,6.75,1.54,2.73,2.34]])
  const wheel=express?2.67:2.01
  strip(express?band:skin,-7.19,5.67,3.79,3.946,2.22,2.22)
  box(sill,-4.26,3.952,0,2.47,.128,3.52)
  box(sill,-1.72,3.956,0,1.64,.077,3.09)
  for(let i=0;i<4;i++)box(bottom,-2.36+.415*i,4.013,0,.25,.041,2.86)
  strip(skin,wheel-2.21,wheel+2.42,3.85,4.34,1.67,1.66)
  strip(glass,wheel-2.18,wheel+2.42,4.34,5.42,1.65,1.65,wheel-1.94,wheel+2.69,1.57,1.58)
  strip(skin,wheel-2.27,wheel+2.8,5.42,5.62,1.86,1.86)
  for(const s of [-1,1]){
    box(rail,-1.98,3.99,s*2.053,9.43,.101,.092)
    box(sill,wheel,4.89,s*1.655,.078,1.11,.063)
    const z=s*.592
    pane([wheel-2.2,4.34,z+.044],[wheel-1.955,5.42,z+.044],[wheel-1.955,5.42,z-.044],[wheel-2.2,4.34,z-.044])
    pane([wheel+2.45,4.34,z-.045],[wheel+2.71,5.42,z-.045],[wheel+2.71,5.42,z+.045],[wheel+2.45,4.34,z+.045])
    box(s>0?0x27db91:0xf93218,wheel+1.28,5.51,s*1.88,.29,.12,.08)
    box(band,-4.26,4.45,s*1.13,2.15,1.18,1)
    box(sill,-4.26,5.11,s*1.13,2.28,.154,1.03)
    for(let j=0;j<4;j++)box(bottom,-4.26,4.39+j*.152,s*1.645,1.67,.074,.054)
  }
  box(rail,wheel,6.27,0,.115,1.44,.115)
  box(rail,wheel,6.62,0,.18,.17,1.52)
  box(rail,wheel-.035,6.91,0,.21,.21,.21)
  box(rail,wheel-.73,5.81,.91,.56,.47,.56)
  box(sill,wheel+.66,6.28,-.85,.034,1.42,.034)
  save([0,4.63],[[-5.46,-3.11,3.86,5.16,1.65],[wheel-2.07,wheel+2.68,3.86,5.65,1.79]])
  return parts
}

// A single foam sheet per ferry. The angular bow wave splits at the
// stem, and the two turbulent propeller trails expand behind the transom.
function makeWash(scene,count){
  const phase={value:0}
  const geometry=new T.PlaneGeometry(55,33).rotateX(-PI*.5).translate(-14,0,0)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{t:phase},
    vertexShader:`
      varying vec2 offset;
      varying vec3 power;
      void main(){
        offset=position.xz;
        power=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying vec3 power;
      uniform float t;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.107,.112,.097));
        q+=dot(q,q.yzx+23.17);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float x=offset.x,z=abs(offset.y),turb=t+power.z;
        float age=11.-x,tail=-10.-x;
        vec2 p=offset+vec2(turb*6.37,0.);
        float n=noise(p*vec2(.65,1.42))+.55*noise(p*vec2(1.3,3.8)-turb*.27);
        float ripple=noise(p*vec2(5.1,10.7)+turb*.19);
        float crest=z-.284*age-.38*n;
        float side=(exp(-abs(crest)*1.45)+.41*exp(-abs(crest+1.6)*1.9))
          *smoothstep(-.4,2.1,age)*(1.-smoothstep(8.,51.,age));
        float screw=(z-1.11-.058*tail)/(1.+.118*max(tail,0.));
        float froth=exp(-screw*screw*1.14)*smoothstep(-.97,.34,tail)*(1.-smoothstep(3.,31.,tail));
        float rim=(1.-smoothstep(.15,.83,abs(z-2.67+.12*n)))*(1.-smoothstep(7.,11.,abs(x)));
        float edge=(1.-smoothstep(2.,4.7,z))*(1.-smoothstep(8.,12.,abs(x)));
        float wash=power.x*(side*.81+froth*.89+rim*.45)*smoothstep(.31,1.32,n+.41*ripple);
        wash*=.44+.72*ripple;
        float alpha=clamp(wash+power.y*.41*edge,0.,.86);
        gl_FragColor=vec4(mix(vec3(.021,.073,.082),vec3(.68,.89,.97),smoothstep(.034,.49,wash)),alpha);
      }`
  })
  const mesh=new T.InstancedMesh(geometry,material,count)
  mesh.frustumCulled=false;mesh.name='Ferry wakes'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,new T.Color())
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  return {mesh,phase}
}

// Screen-facing mist and ballistic droplets share a single instance pool.
// Emission depends on distance over water so it does not change with FPS.
function makeSpray(scene){
  const capacity=480
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;varying vec3 strength;
    void main(){
      p=position.xy;strength=instanceColor;
      vec4 mv=modelViewMatrix*instanceMatrix[3];
      // Project each droplet's current velocity, including its vertical
      // acceleration. From the cockpit spray fans away from the pilot.
      vec3 flow=mat3(modelViewMatrix)*instanceMatrix[2].xyz;
      vec2 along=flow.xy+flow.z*mv.xy/max(.06,-mv.z);
      along=length(along)>.0001?normalize(along):vec2(0.,1.);
      vec2 across=vec2(along.y,-along.x);
      mv.xy+=across*p.x*instanceMatrix[0].x+along*p.y*instanceMatrix[1].y;
      strength.x*=smoothstep(.48,2.46,-mv.z);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying vec2 p;varying vec3 strength;
    float hash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.107,.112,.097));
      q+=dot(q,q.yzx+23.17);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
           mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float r=dot(p,p);
      float a=1.-smoothstep(.021,.81,r);
      if(strength.y>.5){
        vec2 q=p+strength.z*91.;
        float swirl=noise(q*3.93)+.73*noise(q*12.01);
        float flecks=smoothstep(.72,.941,noise(q*vec2(37.,18.)));
        a=(.218*swirl+.47*flecks)*(1.-smoothstep(.025,.96,r));
      }
      gl_FragColor=vec4(vec3(.69,.86,.95)*strength.z,a*strength.x);
    }`
  }),capacity)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  // Use the same shader variant from preflight through the first splash.
  mesh.setColorAt(0,new T.Color())
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  // On a direct launch the hangar may not have had time to precompile.
  // Prime this program once with zero instances, then cull idle spray.
  let primed=false
  mesh.onAfterRender=()=>{primed=true}
  mesh.count=0;mesh.frustumCulled=false
  mesh.name='Jet spray';mesh.renderOrder=1;scene.add(mesh)
  let cursor=0,active=0,count=0,seed=8,along=0
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const drops=Array.from({length:capacity},()=>({age:0,lifetime:0}))
  const m=new T.Matrix4(),ink=new T.Color(),last=new V()
  let previous=false
  function add(x,z,vx,vy,vz,size,intensity,mist){
    const s=drops[cursor]
    if(s.lifetime===0)active++
    cursor=(cursor+1)%capacity
    s.x=x;s.y=SEA+.045;s.z=z;s.vx=vx;s.vy=vy;s.vz=vz
    s.size=size;s.intensity=intensity;s.mist=mist;s.age=0
    s.lifetime=mist?.52+.68*random():.27+random()*.45
    s.albedo=.81+random()*.62
  }
  function splash(x,z,amplitude,n=58){
    for(let i=0;i<n;i++){
      const angle=2*PI*random(),speed=(1+6*random())*amplitude,mist=i%5===0
      add(x+random()-.5,z+random()-.5,speed*cos(angle),(2+9*random())*amplitude,speed*sin(angle),mist?.68:.018+random()*.034,.94,mist)
    }
  }
  function step(dt,p,v,flying){
    const speed=flying?hypot(v.x,v.z):0
    const lift=smoothstep(speed,5,45)*(1-smoothstep(p.y-SEA,1.8,10.4))
    const over=abs(p.z)<68||p.z>828||p.z< -1244||abs(p.x)>841
    if(over&&lift>.026&&p.y>SEA-.64){
      const vx=v.x/speed,vz=v.z/speed
      const length=previous?hypot(p.x-last.x,p.z-last.z):0
      const dist=length>speed*dt*2+.16||length<=.001?speed*dt:length
      const spacing=.38+.49*(1-lift)
      along+=min(dist,12)
      while(along>=spacing){
        along-=spacing
        const baseX=p.x-vx*along,baseZ=p.z-vz*along
        for(const s of [-1,1]){
          const lateral=s*(.26+random()*.46)
          const strength=lift*(.64+.59*random())
          const out=s*(2+5.6*strength),mist=random()>.63
          const drift=.056*speed*random()
          add(baseX+vz*lateral,baseZ-vx*lateral,vz*out+vx*drift,
            (1.25+3.86*strength)*(.44+.78*random()),-vx*out+vz*drift,
            (mist?.21+.19*random():.007+.012*random())*min(1.25,.46+strength),min(1,.17+strength),mist)
        }
      }
      previous=true;last.copy(p)
    }else{previous=false;along=0}
    count=0
    if(active)for(const d of drops){
      if(!d.lifetime)continue
      d.age+=dt
      const t=d.age/d.lifetime
      const g=d.mist?3.2:17.5,drag=d.mist?2.45:.72
      const distance=(1-exp(-drag*d.age))/drag
      const y=d.y+d.vy*distance-.5*g*d.age*d.age
      if(t>=1||y<SEA){d.lifetime=0;active--;continue}
      const r=d.size*(d.mist?.67+1.79*t:1-.43*t)
      m.makeScale(r,d.mist?r*1.33:r*4.45,1).setPosition(d.x+d.vx*distance,y,d.z+d.vz*distance)
      m.elements[8]=d.vx;m.elements[9]=d.vy-g*d.age*exp(drag*d.age);m.elements[10]=d.vz
      mesh.setMatrixAt(count,m)
      mesh.setColorAt(count++,ink.setRGB(d.intensity*(1-t*t),+d.mist,d.albedo))
    }
    mesh.count=count;mesh.visible=count>0||!primed
    if(count)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  function clear(){
    cursor=active=count=along=0;previous=false;seed=8
    for(const d of drops)d.lifetime=0
    mesh.count=0;mesh.visible=!primed
  }
  return {step,splash,clear,get active(){return count}}
}

export function harbor(scene){
  // The pylons occupy |z| 48..56. The gate course uses z=0. Keep
  // separate one-way shipping lanes even when yielding to a low pilot.
  const routes=[[86,-17,false],[-42,20,false],[503,-17,true],[-454,20,true],
    [-406,-17,false],[393,20,false],[-824,-17,true],[812,20,true]]
  const material=new T.MeshPhongMaterial({vertexColors:true,shininess:24,specular:0x11151a})
  const designs=[false,true].map(express=>shipyard(express).map(({g,offset,hit},i)=>{
    const mesh=new T.InstancedMesh(g,material,routes.length/2)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.name=(express?'Express ':'Water taxi ')+['stern','bow','saloon','wheelhouse'][i]
    mesh.count=0;mesh.receiveShadow=true;mesh.frustumCulled=false;scene.add(mesh)
    return {mesh,offset,hit}
  }))
  const fleet=routes.map(([base,lane,express],i)=>({
    base,lane,express,id:-700-i,direction:Math.sign(lane),yaw:lane<0?PI:0,
    parts:designs[+express].map(({mesh,offset,hit})=>({
      mesh,offset,hit,matrix:new T.Matrix4(),inverse:new T.Matrix4(),release:new T.Matrix4(),
      shift:new V(),kick:new V(),spin:new V(),angles:new V()
    }))
  }))
  const wash=makeWash(scene,fleet.length),spray=makeSpray(scene)
  // The splash follows the actual impact. A vessel passing underneath
  // takes damage from the same collision as an ordinary hit on the river.
  scene.userData.onChipSplash=(point,strength=.5)=>{
    const power=clamp(strength,.25,.95)
    spray.splash(point.x,point.z,power,Math.ceil(5+power*12))
  }
  scene.userData.onRiverImpact=(point,span,compact=false)=>{
    if(compact){
      const amplitude=clamp(.65+span*.082,.85,1.7)
      spray.splash(point.x,point.z,amplitude,Math.round(28*amplitude))
      if(span>4)damage(point,span*.48,new V(0,-1,0))
      return
    }
    const half=clamp(span*.46,3,11)
    for(let i=-2;i<=2;i++)
      spray.splash(point.x+i*4.1,point.z+Math.sin(i*2)*half*.58,1.35+.44*Math.cos(i))
    damage(point,half+1.5,new V(0,-1,0))
  }
  const matrix=new T.Matrix4(),local=new T.Matrix4(),angles=new T.Euler(),tint=new T.Color()
  const bounds=new T.Box3(),cast=new T.Ray(),point=new V(),axis=new V(),offset=new V()
  let time=0,broken=0
  function sever(ship,part,index,dir){
    if(part.loose)return
    part.loose=true;part.wet=false
    const end=index===0?-1:1,top=index>1
    const out=abs(dir.z)>.4?Math.sign(dir.z):(index===3?1:-1)
    // At separation the part keeps the vessel's speed and attitude.
    // It no longer tracks later course changes or a wrap past the map edge.
    part.shift.setFromMatrixPosition(part.matrix)
    part.release.copy(part.matrix).setPosition(0,0,0)
    // Kick the upper assembly over the rail before letting it roll.
    // An axial hit sends the saloon and roof to opposite sides.
    part.kick.set(dir.x*3.1+ship.direction*(8+(top?0:6.7*end)),top?4.72+index*1.72:1.55,
                  top?out*((index===3?12.4:10.1)+2.4*abs(dir.z)):dir.z*4.2+end*.55)
    part.spin.set(top?out*1.34:end*.45,dir.x*.28+end*.16,ship.direction*(top?-.46:end*.54))
    broken++
  }
  function transform(ship,part,index,dt){
    if(part.gone)return
    const {matrix:m,offset:q,shift,kick,spin,angles:a}=part
    if(part.loose){
      const wasWet=part.wet
      const damping=wasWet?3.4:1.17
      const travel=(1-exp(-damping*dt))/damping
      shift.x+=kick.x*travel;shift.z+=kick.z*travel
      kick.x*=exp(-damping*dt);kick.z*=exp(-damping*dt)
      if(!wasWet){
        shift.y+=kick.y*dt-11.2*dt*dt;kick.y-=22.4*dt
      }else{
        shift.y-=(index===0?.73:index===1?1.07:1.49)*dt
      }
      a.addScaledVector(spin,travel)
      if(wasWet)spin.multiplyScalar(exp(-1.43*dt))
      if(shift.y<SEA-4.8){part.gone=true;return}
      if(!wasWet&&kick.y<0&&shift.y<SEA+(index<2?.49:.08)){
        part.wet=true
        spray.splash(shift.x,shift.z,index<2?1.11:.79)
      }
      local.makeRotationFromEuler(angles.set(a.x,a.y,a.z))
      m.multiplyMatrices(local,part.release).setPosition(shift)
      return
    }
    const wave=time*1.72+ship.id
    const pitch=.014*sin(wave)+ship.hurt*.074
    const roll=.021*cos(wave*.89)+ship.hurt*.167+ship.dodge*.051
    matrix.makeRotationFromEuler(angles.set(roll,ship.yaw+ship.turn,pitch,'YXZ'))
    offset.copy(q).applyMatrix4(matrix)
    m.copy(matrix).setPosition(ship.x+offset.x,ship.y+offset.y,ship.z+offset.z)
    part.inverse.copy(m).invert()
  }
  function draw(){
    for(const design of designs)for(const {mesh} of design)mesh.count=0
    const foam=wash.mesh
    foam.count=0;wash.phase.value=time
    for(const ship of fleet){
      if(ship.parts.every(p=>p.gone))continue
      for(const a of ship.parts)if(!a.gone)a.mesh.setMatrixAt(a.mesh.count++,a.matrix)
      const opacity=ship.hp?1:max(0,1-ship.sunk/3)
      if(opacity>0){
        matrix.makeRotationY(ship.yaw+ship.turn).setPosition(ship.x,SEA+.041,ship.z)
        foam.setMatrixAt(foam.count,matrix)
        foam.setColorAt(foam.count++,tint.setRGB(opacity*.98,opacity,abs(ship.id)*.71))
      }
    }
    for(const design of designs)for(const {mesh} of design){
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
    }
    foam.visible=foam.count>0
    if(foam.visible)foam.instanceMatrix.needsUpdate=foam.instanceColor.needsUpdate=true
  }
  // The boxes follow the actual rocking of the hull and its detached
  // sections. Expanding in vessel space protects the flight capsule.
  function ray(o,d,range,r=0){
    const y=o.y+d.y*range,z=o.z+d.z*range
    if(min(o.y,y)>3+r||max(o.y,y)<SEA-1.6-r||min(o.z,z)>41+r||max(o.z,z)<-41-r)return null
    let best=null
    for(const ship of fleet){
      if(abs(ship.x-o.x)>range+20+r||abs(ship.z-o.z)>range+12+r)continue
      for(const part of ship.parts){
        if(part.loose||part.gone)continue
        cast.origin.copy(o).applyMatrix4(part.inverse)
        cast.direction.copy(d).transformDirection(part.inverse)
        for(const box of part.hit){
          bounds.copy(box).expandByScalar(r)
          if(!cast.intersectBox(bounds,point))continue
          const length=cast.origin.distanceTo(point)
          if(length>range)continue
          if(abs(bounds.min.y-point.y)<1e-5)axis.set(0,-1,0)
          else if(abs(bounds.max.y-point.y)<1e-5)axis.set(0,1,0)
          else if(abs(bounds.min.x-point.x)<1e-5)axis.set(-1,0,0)
          else if(abs(bounds.max.x-point.x)<1e-5)axis.set(1,0,0)
          else axis.set(0,0,point.z<0?-1:1)
          if(cast.direction.dot(axis)>0)continue
          range=length
          best={id:ship.id,part,vessel:true,distance:length,point:o.clone().addScaledVector(d,length),normal:axis.clone().transformDirection(part.matrix)}
        }
      }
    }
    return best
  }
  function damage(p,r,d){
    if(r<=0||abs(p.z)>41+r||p.y>3+r||p.y<SEA-2-r)return 0
    let hits=0
    for(const ship of fleet){
      if(!ship.hp||abs(p.x-ship.x)>r+13||abs(p.z-ship.z)>r+5)continue
      let nearest=Infinity
      for(const part of ship.parts){
        if(part.loose)continue
        point.copy(p).applyMatrix4(part.inverse)
        for(const hit of part.hit)nearest=min(nearest,hit.distanceToPoint(point))
      }
      if(nearest>r)continue
      hits++
      axis.copy(d||point.set(0,1,0)).normalize()
      ship.hp=max(0,ship.hp-(r>=8?3:r>=5?2:1))
      ship.hurt=.86
      if(ship.hp===0)ship.sunk=0
      spray.splash(clamp(p.x,ship.x-10,ship.x+10),ship.z+Math.sign(p.z-ship.z)*2.65,.86)
      for(let j=0;j<4;j++)if(!ship.hp||j>ship.hp)sever(ship,ship.parts[j],j,axis)
    }
    return hits
  }
  const foot=new V(),boot=new V(),carry=new V(),below=new V(0,-1,0)
  function update(dt,p,v,flying,standing=false){
    // Retain a contact for this frame only. Walking off, launching and hull
    // separation automatically release the boot without inheriting a warp.
    const support=standing&&p&&p.y<3.2&&abs(p.z)<43&&abs(p.x)<895
      ?ray(foot.copy(p).addScaledVector(below,-.49),below,.19,.38):null
    const ride=support?.normal.y>.7?support:null
    if(ride)boot.copy(p).applyMatrix4(ride.part.inverse)
    time+=dt
    for(const ship of fleet){
      const sign=ship.direction,old=ship.z
      ship.hurt*=exp(-dt*3.91)
      if(ship.hp){
        // Yield to a pilot hovering on the water. Stay in lane during
        // a chase so the pilot can still intercept a boat at speed.
        if(ship.id!==ride?.id&&p&&v&&p.y<2.1&&hypot(v.x,v.z)<4&&abs(p.z-ship.lane)<5){
          const ahead=sign*(p.x-ship.x)
          if(ahead>0&&ahead<48)ship.avoid=51+ahead
        }
        ship.avoid=max(0,ship.avoid-8*dt)
        const target=ship.avoid>0?1:0
        ship.dodge+=(target-ship.dodge)*(1-exp(-dt*1.36))
        ship.z=ship.lane+sign*10*ship.dodge
        ship.x+=8*sign*dt
        if(abs(ship.x)>END)ship.x-=sign*2*END
        ship.turn+=(-Math.atan2((ship.z-old)*sign,max(.0001,8*dt))-ship.turn)*(1-exp(-dt*3.6))
      }else ship.sunk+=dt
      ship.y=SEA+.047*sin(time*2.7+ship.id)-.083*(3-ship.hp)
      for(let i=0;i<4;i++)transform(ship,ship.parts[i],i,dt)
    }
    carry.setScalar(0)
    if(ride){
      foot.copy(boot).applyMatrix4(ride.part.matrix)
      if(abs(foot.x)<=895&&foot.distanceToSquared(p)<(dt*22+.5)**2){carry.subVectors(foot,p);p.copy(foot)}
    }
    spray.step(dt,p,v,flying)
    draw()
  }
  function reset(){
    time=broken=0;spray.clear()
    for(const ship of fleet){
      ship.x=ship.base;ship.z=ship.lane;ship.hp=3
      ship.hurt=ship.sunk=ship.turn=ship.avoid=ship.dodge=0
      for(const a of ship.parts){
        a.loose=a.gone=a.wet=false
        a.shift.setScalar(0);a.kick.setScalar(0);a.spin.setScalar(0);a.angles.setScalar(0)
      }
    }
    update(0,point,axis,false)
  }
  reset()
  function separate(p,v){
    if(p.y>4||abs(p.z)>43)return
    for(const ship of fleet){
      if(abs(ship.x-p.x)>21||abs(ship.z-p.z)>13)continue
      for(const part of ship.parts)if(!part.loose&&!part.gone)
        for(const box of part.hit)pushBox(p,v,part.matrix,part.inverse,box)
    }
  }
  return {update,reset,ray,damage,separate,carry,get stats(){
    return {fleet:fleet.map(({id,x,y,z,hp,direction,express,parts})=>({id,x,y,z,hp,speed:hp?direction*8:0,express,
      visible:parts.filter(a=>!a.gone).length})),broken,spray:spray.active,wakes:wash.mesh.count}
  }}
}
