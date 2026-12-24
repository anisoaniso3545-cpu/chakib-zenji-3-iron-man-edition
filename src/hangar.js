import {makePodium} from './podium21.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Reflector} from 'three/addons/objects/Reflector.js'

const PI=Math.PI, TAU=2*PI, {clamp,lerp,smoothstep}=T.MathUtils
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)

// The preview library shares rig geometry with the live pilot. Bake transforms
// once per distinct pose, never duplicate the full control rig or particle pools.
function statues(hero,suits){
  const cache=new Map()
  const result=suits.map((kit,i)=>{
    const mannequin=new T.Group()
    hero.setSuit(i)
    hero.update(1,{time:0,showcase:true,statue:true,inspection:0,fly:0,suit:i})
    hero.root.updateWorldMatrix(true,true)
    const inverse=hero.root.matrixWorld.clone().invert()
    const armor=hero.armorMaterial(i),parts=new Map()
    hero.root.traverseVisible(o=>{
      if(!o.isMesh||o.material.transparent||o.material.isShaderMaterial)return
      const m=o.material===hero.material||o.geometry.attributes.plateIndex?armor:o.material
      if(!parts.has(m))parts.set(m,[])
      parts.get(m).push([o.geometry,inverse.clone().multiply(o.matrixWorld)])
    })
    for(const [m,meshes] of parts){
      const key=meshes.map(([g,u])=>g.id+':'+u.elements.map(f=>Math.round(f*2000)).join(',')).join('/')
      let g=cache.get(key)
      if(!g){
        const pieces=meshes.map(([original,matrix])=>original.clone().applyMatrix4(matrix))
        g=pieces.length===1?pieces[0]:mergeGeometries(pieces)
        if(pieces.length>1)pieces.forEach(p=>p.dispose())
        g.computeBoundingSphere()
        cache.set(key,g)
      }
      mannequin.add(new T.Mesh(g,m))
    }
    mannequin.name=kit.title
    return mannequin
  })
  hero.setSuit(0)
  return result
}

// Sweep the bronze stripes and service rails into a small set of static meshes.
function workshop(){
  const groups=new Map()
  function add(m,g,x,y,z,rx=0,ry=0,rz=0){
    if(!groups.has(m))groups.set(m,[])
    if(rx)g.rotateX(rx)
    if(ry)g.rotateY(ry)
    if(rz)g.rotateZ(rz)
    g.translate(x,y,z)
    // These fixtures are all indexed, untextured primitives. Preserve the
    // vertex sharing of the hoops and rails when merging them by finish.
    g.deleteAttribute('uv')
    groups.get(m).push(g)
  }
  function box(m,x,y,z,w,h,d,ry=0,rz=0){add(m,new T.BoxGeometry(w,h,d),x,y,z,0,ry,rz)}
  function drum(m,y,r,h){add(m,new T.CylinderGeometry(r,r,h,52),0,y,0)}
  function ring(m,y,r,s){add(m,new T.TorusGeometry(r,s,5,72),0,y,0,PI/2)}
  function bake(){
    const root=new T.Group()
    for(const [m,pieces] of groups){
      const g=mergeGeometries(pieces)
      root.add(new T.Mesh(g,m))
      pieces.forEach(p=>p.dispose())
    }
    groups.clear()
    return root
  }
  return {add,box,drum,ring,bake}
}

function plaque(i,name,color,plate){
  const canvas=document.createElement('canvas')
  // Keep the text sharp on high-density screens without retaining a full
  // 512 px RGBA buffer for every small nameplate.
  canvas.width=320;canvas.height=65
  const g=canvas.getContext('2d',{alpha:false})
  g.scale(.625,.625)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const mesh=new T.Mesh(plate,new T.MeshBasicMaterial({map,fog:false}))
  let selected,condensed
  const line=new T.Color(color).getStyle()
  mesh.name='Bay '+String(i+1).padStart(2,'0')
  mesh.paint=(on,compact)=>{
    if(on===selected&&compact===condensed)return
    selected=on;condensed=compact
    g.fillStyle=on?'#ffc560':'#06101b';g.fillRect(0,0,512,104)
    g.fillStyle=line;g.fillRect(0,0,8,104)
    if(!compact){
      g.fillStyle=on?'#5c3612':'#afc3d1';g.font='600 51px monospace';g.fillText(String(i+1).padStart(2,'0'),35,71)
      g.fillStyle=on?'#bf7822':'#4b6379';g.fillRect(125,22,3,61)
    }
    g.fillStyle=on?'#29170c':'#f0f8ff'
    if(compact){
      g.font='bold 74px Arial';g.textAlign='center'
      g.fillText(name.toUpperCase(),259,80,463)
      g.textAlign='left'
    }else{
      g.font='bold 55px Arial'
      g.fillText(name.toUpperCase(),153,71,338)
    }
    map.needsUpdate=true
  }
  mesh.position.set(0,-.153,.951)
  return mesh
}
// A rough, panelled deck. Reflections only refresh when the camera or platforms
// move and a few times per second while idle. The close-up never sees the deck.
function deck(){
  const floor=new Reflector(new T.PlaneGeometry(46,37),{textureWidth:576,textureHeight:320,multisample:0,clipBias:.001})
  floor.rotation.x=-PI/2
  floor.position.set(0,-.348,0)
  floor.material.vertexShader='varying vec2 tile;\n'+floor.material.vertexShader.replace('vUv =','tile=position.xy; vUv =')
  floor.material.fragmentShader=`varying vec2 tile;
    varying vec4 vUv;
    uniform sampler2D tDiffuse;
    float hash(vec2 p){return fract(sin(dot(p,vec2(57.981,20.981)))*1042.3);}
    void main(){
      vec2 p=tile*vec2(.65,.47);
      vec2 panel=abs(fract(p+.5)-.5);
      float seam=smoothstep(.488,.498,max(panel.x,panel.y));
      float n=hash(floor(tile*vec2(860.,90.)));
      vec2 src=vUv.xy/vUv.w+vec2(.001,.005)*(n-.5);
      vec3 mirror=vec3(0.);
      for(int i=-2;i<=2;i++){
        mirror+=min(vec3(2.),texture2D(tDiffuse,src+vec2(.0006,.0029)*float(i)).rgb)*.2;
      }
      vec3 paint=vec3(.018,.029,.045)*(.84+.16*hash(floor(p+.5))+.16*n);
      gl_FragColor=vec4((paint+mirror*(.13+.055*n))*(1.-seam*.82),1.);
    }`
  const draw=floor.onBeforeRender
  let dirty=true,stamp=0,last=-1
  floor.onBeforeRender=function(...args){
    if(dirty||stamp-last>.16){draw.apply(this,args);last=stamp;dirty=false}
  }
  floor.tick=(time,motion,visible)=>{dirty=dirty||motion;stamp=time;floor.visible=visible}
  return floor
}

// Softbox and ceiling strip reflections in the hangar. Generate radiance
// once in linear colour. The environment is prefiltered by Three at load.
export function hangarLights(){
  const w=256,h=128,data=new Float32Array(w*h*4)
  const strip=(x,y,z,halfWidth,halfHeight,power,r,g,b)=>{
    const normal=vec(x,y,z).normalize()
    const right=vec(normal.z,0,-normal.x).normalize()
    return {normal,right,up:normal.clone().cross(right),halfWidth,halfHeight,power,r,g,b}
  }
  const sources=[
    strip(-.74,.44,.88,.196,.45,8.1,1,.80,.62),
    strip(-1,-.03,.22,.11,.73,2.7,1,.51,.24),
    strip(-.63,1,-.45,.31,.16,10.6,.68,.83,1),
    strip(.75,.35,.32,.115,.61,4.6,.7,.87,1),
    strip(1,.2,-.68,.17,.61,7.3,.74,.91,1),
    strip(-.85,.25,-.67,.15,.59,8.2,.71,.87,1),
    strip(.02,1,.11,1.08,.105,9.8,.74,.88,1),
    strip(-.19,.13,1,.62,.045,2.4,.78,.96,1),
    strip(.22,-.65,.91,.72,.045,1.7,.58,.7,1)
  ]
  const dir=vec()
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=((i+.5)/w-.5)*TAU,v=((j+.5)/h-.5)*PI
    dir.set(Math.cos(v)*Math.cos(u),Math.sin(v),Math.sin(u)*Math.cos(v))
    let l=.045+.037*(dir.y+1)
    let r=l*.78,g=l*.87,b=l*1.25
    for(const s of sources){
      const f=dir.dot(s.normal)
      if(f<=0)continue
      const x=Math.abs(dir.dot(s.right)/f),y=Math.abs(dir.dot(s.up)/f)
      const k=(1-smoothstep(x,s.halfWidth*.91,s.halfWidth*1.09))*(1-smoothstep(y,s.halfHeight*.93,s.halfHeight*1.07))*s.power
      r+=k*s.r;g+=k*s.g;b+=k*s.b
    }
    const p=(j*w+i)*4
    data[p]=r;data[p+1]=g;data[p+2]=b;data[p+3]=1
  }
  const hdr=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  hdr.mapping=T.EquirectangularReflectionMapping;hdr.needsUpdate=true
  return hdr
}

export function hangar(world,hero,suits){
  const hall=new T.Scene(),rail=new T.Group(),n=suits.length
  hall.background=new T.Color(0x0b121d)
  hall.fog=new T.FogExp2(0x233d57,.048)
  hall.environment=world.userData.hangarLight||hangarLights()
  hall.environmentIntensity=.37
  hall.add(rail)
  const standard=(color,metalness=.7,roughness=.38)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const lamp=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)})
  const black=standard(0x0b1118,.5),gun=standard(0x303b49),alloy=standard(0x606f82),tile=standard(0x1a2331,.35),bronze=standard(0xbc5623,.52)
  const light=lamp(3,4.2,5.6),hot=lamp(5,1.08,.14),cold=lamp(.17,.34,.52),steel=lamp(.028,.052,.082)
  const {box,drum,ring,add,bake}=workshop()
  const floor=deck()
  rail.add(floor)
  // The recessed service wall has a deep middle aisle, catwalks and
  // overhead rails. Dark stanchions separate each set of soft lights.
  box(black,0,10,-12,40,22,.4)
  box(black,0,19.65,-1,42,.35,22)
  for(let i=-12;i<=12;i++){
    const x=i*1.48
    box(tile,x,9.34,-11.2,1.43,20.1,.79)
    box(black,x,9.34,-10.65,1.26,20.1,.32)
    box(gun,x,2.4,-10.45,1.19,5.1,.21)
    box(black,x,2.6,-10.32,.93,4.28,.13)
    for(let k=0;k<8;k++)box(tile,x,1.2+.22*k,-10.21,.78,.197,.16)
    box(alloy,x-.66,4,-10.17,.063,10,.38)
    box(steel,x,6.65,-10.38,.995,2.32,.19)
    for(let k=0;k<4;k++)box(gun,x,5.64+k*.54,-10.23,1,.057,.12)
    box(i%3?cold:light,x+.57,3.76,-10.24,.021,1.84,.045)
    box(i%3?steel:hot,x,4.53,-10.05,.48,.032,.06)
    box(gun,x,19.15,-2,.35,.47,17)
    box(cold,x,12.64,-10.31,.03,7.96,.12)
    if(i%2===0)box(cold,x,18.89,-3,.108,.073,13)
    if(i%3===0){
      box(black,x+.73,4.4,-9.6,.38,10,.9)
      box(gun,x+.73,4.4,-9.13,.25,10,.1)
      box(cold,x+.73,4.7,-9.06,.023,7,.035)
      box(light,x+.73,6.81,-9.04,.04,.68,.028)
    }
    box(gun,x,5.43,-8.81,.049,.85,.047)
  }
  for(const height of [.33,5,8.35]){
    box(gun,0,height,-9.45,40,.28,1.8)
    box(black,0,height,-8.48,40,.16,.17)
    box(height===5?cold:steel,0,height-.051,-8.38,40,.022,.03)
  }
  for(let i=0;i<3;i++)box(alloy,0,5.34+i*.243,-8.82,40,.025,.022)
  for(const s of [-1,1]){
    for(let i=0;i<8;i++){
      const x=s*(.38+i*.63)
      box(tile,x,3.33,-7.78,.57,7.36,.21)
      box(gun,x-.23*s,3.35,-7.59,.073,7.5,.18)
      if(i===1||i===5)box(cold,x,2.88,-7.63,.023,4.94,.04)
      if(i===2||i===7)box(hot,x,4.17,-7.62,.038,.52,.06)
    }
    box(black,3.69*s,3,-7.38,.33,7.63,.33)
    box(light,3.61*s,3.13,-7.16,.031,5.2,.03)
    for(let j=0;j<20;j++)box(j%5===0?bronze:gun,3.78*s,.13+j*.25,-7.14,.097,.199,.04)
    box(black,6.2*s,5.9,-6.8,.58,9,.79,0,.47*s)
    box(gun,6.2*s,5.9,-6.31,.43,9,.22,0,.47*s)
    box(cold,6.09*s,5.85,-6.18,.023,8.83,.05,0,.47*s)
    for(let j=0;j<4;j++){
      const x=s*(1.9+j*2.35)
      box(black,x,-.336,-1,.21,.019,13)
      box(j===0?hot:cold,x,-.321,-1,.018,.01,12.85)
      box(alloy,x+s*.101,-.323,-1,.013,.011,12.95)
    }
  }
  rail.add(bake())
  // Common hardware for each service cradle.
  drum(black,-.194,.875,.3)
  drum(tile,-.059,.827,.103)
  drum(gun,-.028,.585,.052)
  ring(alloy,-.008,.804,.009)
  ring(cold,-.004,.755,.006)
  ring(cold,-.178,.875,.012)
  for(let i=0;i<36;i++){
    const a=TAU*i/36
    box(i%3===0?light:alloy,.702*Math.sin(a),-.004,.702*Math.cos(a),.017,.008,i%3?.037:.067,a)
  }
  for(const s of [-1,1]){
    box(black,.69*s,1.08,-.459,.137,2.4,.15)
    box(alloy,.687*s,1.21,-.37,.069,2.28,.034)
    box(light,.68*s,1.19,-.348,.023,1.97,.016)
    box(gun,.714*s,.245,-.373,.142,.602,.16)
    box(gun,.714*s,2.16,-.394,.133,.244,.16)
    box(hot,.69*s,.524,-.284,.073,.02,.025)
    box(gun,.539*s,2.364,-.431,.115,.396,.13,0,s*.899)
    box(steel,.42*s,1.03,-.795,.051,2,.032)
  }
  box(black,0,1.05,-.804,1.02,2.34,.097)
  box(tile,0,1.152,-.722,.703,2.38,.074)
  box(gun,0,2.48,-.398,.838,.109,.281)
  box(cold,0,2.436,-.249,.728,.023,.049)
  const base=bake()
  // Light cones are local dust scatter, layered between the pilot and his
  // neighbours. Each bay has one instanced decal beneath its boots.
  const wash=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;void main(){v=uv;
      vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;}`,
    fragmentShader:`varying vec2 v;void main(){
      vec2 p=v-.5;
      float radial=max(0.,1.-length(p*vec2(2.35,2.)));
      float cols=pow(max(0.,1.-abs(abs(p.x)-.326)*12.),4.)*max(0.,1.-p.y*p.y*4.);
      gl_FragColor=vec4(.25,.58,1.,.142*cols+.29*radial*radial);
    }`})
  const halo=new T.Mesh(new T.PlaneGeometry(2.12,2.82),wash)
  halo.position.set(0,1.21,-.27);base.add(halo)
  const shadow=new T.Mesh(new T.PlaneGeometry(1.37,1.07),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;
      vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(0.,0.,0.,.94*(1.-smoothstep(.085,.49,length(v-.5))));}`
  }))
  shadow.rotation.x=-PI/2;shadow.position.y=.003;base.add(shadow)
  ring(hot,-.066,.843,.011)
  ring(hot,-.002,.644,.006)
  for(const s of [-1,1]){
    box(bronze,s*.741,1.24,-.361,.042,2,.032)
    box(hot,s*.715,1.19,-.331,.035,1.97,.018)
  }
  const active=bake()
  // Two stacked wings and one front row unfold into five shelves on
  // a narrow screen. Each shelf uses the same rail geometry.
  box(black,0,-.268,-.18,1,.166,1.3)
  box(gun,0,-.266,.486,1,.139,.058)
  box(steel,0,-.195,.524,1,.018,.036)
  const truss=bake()
  const balconies=Array.from({length:5},()=>truss.clone())
  const stands=[],pilots=statues(hero,suits),plate=new T.PlaneGeometry(1.37,.278)
  const cases=new T.Group()
  cases.add(...balconies)
  hall.add(cases)
  // Cradles use the same metal, cutouts, contact shadows and light wash.
  // Batch by finish and update transforms only during rack travel or resize.
  const instance=(g,m)=>{
    const mesh=new T.InstancedMesh(g,m,n)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    cases.add(mesh)
    return mesh
  }
  const cradles=base.children.map(m=>{
    m.updateMatrix()
    return instance(m.geometry.clone().applyMatrix4(m.matrix),m.material)
  })
  const post=instance(new T.BoxGeometry(.172,1,.341),gun)
  const pose=new T.Matrix4(),scaleRack=new T.Matrix4().makeScale(1,.922,1)
  active.scale.y=.922
  for(let i=0;i<n;i++){
    const stand=new T.Group(),rack=new T.Group()
    const badge=plaque(i,suits[i].title,suits[i].color,plate)
    stand.add(rack,pilots[i],badge)
    cases.add(stand)
    pilots[i].position.y=.006
    stands.push({stand,pilot:pilots[i],rack,badge})
  }
  const station=makePodium(hall,suits,{box,ring,drum,add,bake},
    {black,gun,tile,alloy,light,cold},shadow)
  const key=new T.DirectionalLight(0xfff4ea,3.88)
  key.position.set(-3.64,2.94,2.44)
  const edge=new T.DirectionalLight(0xbdddff,7.3)
  edge.position.set(1.3,1.65,-2.31)
  const rim=new T.PointLight(0xff8448,5.4,3.7)
  rim.position.set(-1.6,1.36,-1.1)
  const under=new T.PointLight(0x69caff,1.05,1.9)
  under.position.set(.03,.27,.39)
  hall.add(key,edge,rim,under,new T.HemisphereLight(0xd5e9ff,0xa9d6ff,.51))
  const dots=new T.BufferGeometry(),pts=[]
  for(let j=0;j<990;j++)pts.push(Math.random()*17-8.5,Math.random()*9-.7,Math.random()*10-8)
  dots.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  const sparks=new T.Points(dots,new T.PointsMaterial({color:0xb6d2fb,size:.008,transparent:true,opacity:.43,depthWrite:false}))
  rail.add(sparks)
  let chosen=0,expanded=false,pull=0,priorZoom=0,oldWidth=0,oldHeight=0
  const screenPoint=vec(),pointer=new T.Vector2(),ray=new T.Raycaster(),destination=vec()
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  function select(index,init=false){
    index=(index+n)%n
    if(index===chosen&&!init)return
    stands[chosen].badge.paint(false,innerWidth<880)
    chosen=index
    stands[chosen].badge.paint(true,innerWidth<880)
    station.select(index,init)
    stands[chosen].rack.add(active)
  }
  select(0,true)
  function update(camera,t,close,dt=1/60){
    const w=innerWidth,h=innerHeight,ratio=w/h,mobile=ratio<=.86,portrait=ratio<=1.075
    const layout=Math.abs(+expanded-pull)>0||w!==oldWidth||h!==oldHeight
    const motion=station.switching||layout||Math.abs(close-priorZoom)>.0005
    floor.tick(t,motion,close<.45)
    oldWidth=w;oldHeight=h;priorZoom=close
    pull=reduced?.matches?+expanded:clamp(pull+(expanded?1:-1)*dt/.69,0,1)
    const overview=smoothstep(pull,0,1)
    hall.fog.density=lerp(.048,.031,overview)
    hall.environmentIntensity=.37+.097*overview-.118*close*(1-overview)
    const zoom=close*(1-overview)
    key.position.set(-3.64,2.94-1.75*zoom,2.44+.56*zoom)
    key.intensity=3.88-1.14*zoom+.16*overview
    edge.intensity=7.3-1.85*zoom+.42*overview

    const yEye=portrait?2.04:1.53,zEye=portrait?14.6:8.67
    const depression=portrait?.06:.084,shift=portrait?.254:.069
    const z=lerp(mobile?8.72:4.46,mobile?2.42:1.425,zoom)
    camera.fov=34
    camera.position.set(0,lerp(1.13+.534*zoom,yEye,overview),lerp(z,zEye,overview))
    camera.rotation.set(-lerp(.002,depression,overview),0,0,'YXZ')
    const cx=mobile?0:-.12*(1-overview)
    const cy=lerp(mobile?.185:.045-.097*zoom,shift,overview)
    camera.setViewOffset(w,h,cx*w,cy*h,w,h)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    const deckY=lerp(-.348,portrait?-1.53:-1.64,overview)
    rail.position.y=deckY+.348
    station.update(dt,overview,zoom,ratio,portrait,deckY,under,rim,hero)
    sparks.rotation.y=.026*t;sparks.position.y=.117*Math.sin(t*.51)
    cases.visible=overview>.018
    if(!cases.visible||!layout)return

    // Specify the rack centres in display fractions, then unproject into
    // real bays. Their bodies, badges and selecting rays share one transform.
    const a=Math.sin(depression),b=Math.cos(depression)
    const tangent=2*Math.tan(17*PI/180)
    // Keep the outer cases inside the field of view. The camera looks
    // through the gap between the wings, over the shorter front tier.
    const short=h<510
    const span=portrait?.18:.089
    const bottom=short?.646:.693
    const pedestal=portrait?Math.min(.0275,.083*ratio):Math.min(short?.06:.069,.041*ratio)
    for(let i=0;i<n;i++){
      const column=stands[i]
      const front=!portrait&&i>=16
      const row=portrait?Math.floor(i/6):front?2:Math.floor(i/8)
      const wing=portrait||front?0:i%8<4?-1:1
      const cols=portrait?6:front?n-16:4
      const shelf=portrait?row:front?4:row*2+(wing>0?1:0)
      const slot=front?i-16:i%cols
      const layoutY=portrait?.457+.078*row:front?bottom:short?.215+.202*row:.222+.215*row
      const stride=front?.964/cols:portrait?.157:span
      const depth=portrait?8.23-row*.345:front?6.6:11.86-.46*row
      const view=depth*tangent
      const scale=view*pedestal
      const progress=smoothstep(overview,.04+row*.044,.86+row*.034)
      const y=(.5-layoutY-shift-(wing?0:(1-progress)*.73))*view
      const mid=wing*(.3015+(1-progress)*.39)
      const x=(mid+(slot-(cols-1)*.5)*stride)*ratio*view
      const foot=yEye+y*b-depth*a-scale*1.03
      const depthZ=zEye-y*a-depth*b
      const turn=-Math.atan2(x,zEye-depthZ)
      if(!slot){
        const balcony=balconies[shelf]
        balcony.position.set(mid*ratio*view,foot,depthZ)
        balcony.scale.set((cols-1)*stride*ratio*view+1.61*scale,scale,scale)
      }
      const lift=Math.max(.08,foot-deckY-.177*scale)
      pose.makeScale(scale,lift,scale)
      pose.setPosition(x,deckY+lift*.5,depthZ-.714*scale)
      post.setMatrixAt(i,pose)
      column.stand.position.set(x,foot,depthZ)
      column.stand.scale.setScalar(scale)
      column.rack.rotation.y=turn
      column.pilot.rotation.y=PI+turn*.87-.16
      column.badge.paint(i===chosen,w<880)
      const plateWidth=clamp(stride*ratio*view/(1.37*scale)*.832,1.06,portrait?3.26:2.33)
      column.badge.scale.set(plateWidth,portrait?1.67:w<880?1.4:Math.min(1.35,plateWidth),1)
      // Signboards face the lens. Projecting each one back along its
      // cradle's centre ray avoids side labels overlapping on wide screens.
      const offset=column.badge.position.z
      column.badge.rotation.x=-depression
      column.badge.position.x=-x*offset/(zEye-depthZ)
      column.badge.position.y=-.177+(yEye-foot)*offset/(zEye-depthZ)

      column.stand.updateMatrix()
      column.rack.updateMatrix()
      pose.multiplyMatrices(column.stand.matrix,column.rack.matrix).multiply(scaleRack)
      for(const fixture of cradles)fixture.setMatrixAt(i,pose)
    }
    post.instanceMatrix.needsUpdate=true
    for(const fixture of cradles)fixture.instanceMatrix.needsUpdate=true
    cases.updateMatrixWorld(true)
  }
  function screen(i,camera){
    const p=screenPoint.set(0,1.02,0)
    if(cases.visible)p.applyMatrix4(stands[i].stand.matrixWorld)
    else p.y+=.597*priorZoom
    p.project(camera)
    return {x:(1+p.x)*innerWidth*.5,y:(1-p.y)*innerHeight*.5}
  }
  const pickBox=new T.Box3(),badges=stands.map(s=>s.badge),hits=[]
  function pick(clientX,clientY,camera){
    if(!cases.visible)return -1
    pointer.set(clientX/innerWidth*2-1,1-clientY/innerHeight*2)
    ray.setFromCamera(pointer,camera)
    // An angled view can put the edge of a visible nameplate inside the
    // generous hit box of a different suit below it. Test the actual
    // nameplate triangles before falling back to those touch targets.
    hits.length=0
    ray.intersectObjects(badges,false,hits)
    if(hits.length)return badges.indexOf(hits[0].object)
    let winner=-1,near=Infinity
    for(let i=0;i<n;i++){
      const {stand,badge}=stands[i]
      const p=stand.getWorldPosition(screenPoint)
      const scale=stand.scale.x
      const w=.85*scale
      pickBox.min.set(p.x-w,p.y-.29*scale,p.z-.47*scale)
      pickBox.max.set(p.x+w,p.y+2.36*scale,p.z+.48*scale)
      let hit=ray.ray.intersectBox(pickBox,destination)
      if(!hit){
        badge.getWorldPosition(screenPoint)
        const r=.688*badge.scale.x*scale
        pickBox.min.set(p.x-r,p.y-.18*scale,p.z-.21*scale)
        pickBox.max.set(p.x+r,p.y+.18*scale,p.z+.21*scale)
        hit=ray.ray.intersectBox(pickBox,destination)
      }
      if(hit&&ray.ray.origin.distanceToSquared(hit)<near){near=ray.ray.origin.distanceToSquared(hit);winner=i}
    }
    return winner
  }
  return {scene:hall,update,select,pick,screen,
    get visibleCount(){return cases.visible?n:1},
    overview(value){expanded=!!value},get isOverview(){return expanded}}
}
