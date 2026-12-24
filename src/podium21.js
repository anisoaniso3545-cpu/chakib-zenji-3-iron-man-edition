import * as T from 'three'

const {sin,cos,PI}=Math, TAU=2*PI
const {lerp,clamp,smoothstep}=T.MathUtils

// The turntable, its two raceways and the telescoping shoes are separate
// assemblies. Their anchors remain in deck units when the gallery moves.
export function makePodium(hall,suits,fixture,metal,shadow){
  const {drum,ring,box,add,bake}=fixture
  const {black,gun,tile,alloy,light,cold}=metal
  const base=new T.Group(),crown=new T.Group()
  base.name='Service lift'
  crown.name='Turntable'
  hall.add(base)
  base.add(crown)
  const accent=new T.MeshBasicMaterial({color:0xffffff})
  const shade=new T.MeshStandardMaterial({color:0x273341,metalness:.76,roughness:.27})
  const trim=new T.MeshBasicMaterial({color:0xffffff})
  const tracks=suits.map((kit,i)=>{
    const col=new T.Color(i===0?0xffa338:kit.color)
    col.offsetHSL(0,.14,-.066)
    return col
  })
  const steel=new T.MeshStandardMaterial({color:0x8293a5,metalness:.86,roughness:.216})
  const arc=(mat,r,section,from,length,y=0,vertical=false,steps=32)=>{
    const g=new T.TorusGeometry(r,section,6,steps,length)
    g.rotateZ(from)
    add(mat,g,0,y,0,vertical?0:-PI/2)
  }
  function tick(m,r,a,y,w,h,d){
    box(m,r*sin(a),y,r*cos(a),w,h,d,a)
  }
  function cylinder(m,top,bottom,y,height){
    add(m,new T.CylinderGeometry(top,bottom,height,96),0,y,0)
  }
  // Chamber at the base of the elevator, against the floor.
  cylinder(black,.93,1.08,-.145,.27)
  ring(alloy,-.061,.978,.012)
  ring(cold,-.033,.953,.01)
  for(let i=0;i<32;i++)tick(i%4?gun:steel,.991,TAU*i/32,-.112,.125,.095,.105)
  const sill=bake()
  sill.name='Lift pit'
  base.add(sill)
  drum(black,-.5,.648,1.)
  drum(gun,-.63,.689,.47)
  for(let i=0;i<16;i++){
    const a=TAU*i/16
    tick(alloy,.697,a,-.53,.036,.89,.059)
    tick(i%4?gun:trim,.731,a,-.45,.017,.74,.017)
  }
  const mast=bake()
  mast.name='Hydraulic column'
  base.add(mast)
  // Layered hard edges are visible as several reflective bands near the feet.
  cylinder(gun,.945,.724,-.265,.153)
  cylinder(black,.984,.96,-.168,.064)
  cylinder(steel,.915,.97,-.125,.032)
  cylinder(tile,.886,.92,-.079,.066)
  cylinder(gun,.813,.867,-.041,.039)
  cylinder(black,.649,.699,-.019,.029)
  drum(gun,-.008,.51,.014)
  ring(accent,-.201,.948,.012)
  ring(shade,-.156,.979,.009)
  ring(trim,-.104,.92,.013)
  ring(steel,-.048,.899,.008)
  ring(alloy,-.017,.639,.004)
  ring(shade,-.006,.511,.005)
  for(let i=0;i<24;i++){
    const a=TAU*i/24
    tick(black,.942,a,-.156,.139,.029,.083)
    tick(i%3?alloy:accent,.99,a,-.154,.072,.022,.021)
    if(i%2===0)tick(steel,.609,a,-.011,.013,.012,.03)
  }
  const housing=bake()
  housing.name='Armored spindle'
  crown.add(housing,shadow.clone())

  // Two independent raceways. An indexed sleeve spins on one, the other
  // carries the ring of glowing inlays and the pilot's mount.
  for(let i=0;i<96;i++){
    const a=TAU*i/96
    tick(i%8===0?light:i%4===0?accent:alloy,.759,a,-.017,i%8?.008:.017,.009,i%8?.049:.096)
    if(i%4===0)tick(gun,.856,a,-.033,.118,.016,.096)
    if(i%8===0)tick(trim,.861,a,-.023,.095,.009,.012)
  }
  for(let i=0;i<4;i++){
    arc(trim,.7,.006,PI*.5*i+.14,1.27,-.016)
    arc(light,.699,.007,PI*.5*i+.11,.096,-.015,false,4)
  }
  const dial=bake()
  dial.name='Azimuth marks'
  crown.add(dial)
  // Eight independent clamps share a single transform buffer per material.
  // Local +Z points away from the pilot. Their travel varies by suit weight.
  box(black,0,-.139,1.03,.187,.136,.124)
  box(gun,0,-.142,1.079,.221,.092,.15)
  box(steel,0,-.102,1.053,.218,.019,.167)
  box(shade,0,-.081,1.045,.121,.023,.163)
  box(trim,0,-.125,1.159,.143,.024,.016)
  for(const s of [-1,1])box(alloy,s*.095,-.107,1.084,.018,.081,.167)
  const shoes=bake().children.map(m=>{
    const mesh=new T.InstancedMesh(m.geometry,m.material,8)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.name='Indexing shoes'
    crown.add(mesh)
    return mesh
  })
  const transform=new T.Matrix4()

  // Stationary frame with two independently driven, interrupted light arcs.
  const gate=new T.Group()
  gate.name='Calibration arch'
  base.add(gate)
  for(let i=0;i<3;i++){
    const a=i*TAU/3+.57
    arc(gun,1.444,.052,a,1.78,0,true,64)
    arc(black,1.403,.022,a+.18,1.95,0,true,64)
    arc(cold,1.36,.009,a+.36,1.4,0,true,58)
    arc(light,1.321,.008,a+.54,1.08,0,true,45)
  }
  const outer=bake()
  outer.name='Fixed arch'
  gate.add(outer)
  for(let i=0;i<6;i++){
    const a=TAU*i/6
    arc(shade,1.266,.019,a,.6,0,true,30)
    arc(trim,1.241,.009,a+.01,.39,0,true,19)
    arc(light,1.241,.01,a-.024,.029,0,true,3)
    for(let j=0;j<7;j++){
      const b=a+.665+.039*j
      box(j===0?light:alloy,1.26*cos(b),1.26*sin(b),0,j===0?.062:.03,.007,.02,0,b)
    }
  }
  const inner=bake()
  inner.name='Inner arch'
  gate.add(inner)

  const signal=new T.Color(),glowUniform={value:1}
  const scan=new T.Mesh(new T.CylinderGeometry(.732,.76,2.44,56,1,true),
    new T.ShaderMaterial({
      uniforms:{hue:{value:signal},pulse:glowUniform},transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`varying vec2 v;varying float edge;
        void main(){
          v=uv;
          vec4 eye=modelViewMatrix*vec4(position,1.);
          edge=abs(dot(normalize(normalMatrix*normal),normalize(-eye.xyz)));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`uniform float pulse;uniform vec3 hue;varying vec2 v;varying float edge;
        void main(){
          float dy=v.y-pulse;
          float d=abs(dy);
          float scan=exp(-d*62.)*.41+exp(-d*392.)*.84;
          float tail=smoothstep(-.28,0.,dy)*(1.-smoothstep(-.02,.04,dy));
          float rule=step(.959,fract(v.x*76.));
          float rim=pow(max(0.,1.-edge),4.);
          float fade=smoothstep(0.,.09,pulse)*(1.-smoothstep(.76,1.,pulse));
          gl_FragColor=vec4(mix(hue,vec3(1.),scan*.4),fade*(scan+tail*(.052+rim*.36+rule*.15)));
        }`
    }))
  scan.position.y=1.204
  scan.name='Optical sweep'
  crown.add(scan)

  const halo=new T.Mesh(new T.PlaneGeometry(3.21,3.21),new T.ShaderMaterial({
    uniforms:{hue:{value:signal},energy:{value:.16}},
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 hue;uniform float energy;varying vec2 v;
      void main(){
        float r=length(v-.5)*2.;
        float inner=pow(max(0.,1.-r),1.25);
        float edge=exp(-abs(r-.779)*53.)+.51*exp(-abs(r-.808)*16.);
        gl_FragColor=vec4(hue,energy*(inner*.93+edge*.46));
      }`
  }))
  halo.position.z=.006
  gate.add(halo)
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const source=new T.Color(),end=new T.Color(),tint=new T.Color()
  let target=0,from=0,direction=1,index=0,step=1,turn=0
  function select(next,init=false){
    if(!init&&next===index)return
    from=dial.rotation.y-.139*turn
    const n=suits.length
    const diff=((next-index+n+n/2)%n)-n/2
    direction=Math.sign(diff)||1
    target=from+direction*(PI*.5+Math.min(3,Math.abs(diff))*PI/12)
    index=next
    source.copy(init?tracks[next]:tint)
    end.copy(tracks[next])
    step=init?1:0
    if(init)target=0
  }
  select(0,true)
  const ground=new T.Color(0x69caff),warm=new T.Color(0xff8448)
  const spindle=new T.Color()
  function update(dt,overview,zoom,ratio,short,deckY,under,rim,hero){
    const fixed=reduced?.matches
    if(!fixed)turn+=dt
    step=fixed?1:clamp(step+dt/.756,0,1)
    const u=smoothstep(step,0,1)
    const travel=step<1?sin(PI*smoothstep(step,0,.91)):0
    const snap=step<1?sin(PI*smoothstep(step,.23,1)):0
    const kit=suits[index]
    const pressure=clamp((kit.damage-.71)/.83,0,1)
    tint.copy(source).lerp(end,smoothstep(step,0,.56))
    signal.copy(tint)
    accent.color.copy(tint).multiplyScalar(2.6+travel*1.9)
    trim.color.copy(tint).lerp(ground,.07).multiplyScalar(1.34+.16*sin(turn*2.7)+travel*2.3)
    shade.color.copy(spindle.setHex(0x1d2634)).lerp(tint,.21)
    const rise=overview*(.273+.028*pressure)-travel*.154+.041*snap
    const fit=short?clamp(ratio/.47,.74,1):clamp(ratio*.49,.53,.94)
    const width=lerp(1,fit,overview)
    crown.position.y=rise
    crown.scale.set(width,1,width)
    mast.scale.set(width,Math.max(.15,rise-.2-deckY),width)
    mast.position.y=rise-.21
    sill.position.y=deckY+.201
    sill.scale.set(width,1,width)
    mast.visible=overview>.02
    sill.visible=overview>.02
    const locked=lerp(from,target,u)
    dial.rotation.y=locked+.139*turn
    const extension=.044*pressure+.082*travel
    for(let i=0;i<8;i++){
      const a=i*TAU/8+.376+.35*locked
      const slide=extension*(i%2?.63:1)
      transform.makeRotationY(a)
      transform.setPosition(slide*sin(a),-.063*travel,slide*cos(a))
      for(const shoe of shoes)shoe.setMatrixAt(i,transform)
    }
    for(const shoe of shoes)shoe.instanceMatrix.needsUpdate=true
    outer.rotation.z=.052*turn-.245*locked
    inner.rotation.z=.587*locked-.116*turn
    inner.visible=overview>.07
    gate.position.set(0,1.104*1.035+rise+.36*zoom,-1.62)
    const gateSize=lerp(1,short?Math.min(.912,ratio*2.15):Math.min(1,ratio/1.81),overview)
    gate.scale.set(.86*gateSize,1.035*(short?gateSize:1),1)
    halo.material.uniforms.energy.value=overview*.157+travel*.44
    halo.visible=halo.material.uniforms.energy.value>.001
    glowUniform.value=smoothstep(step,0,.93)
    scan.visible=step>0&&step<.92
    under.position.set(.03,.27+rise,.56)
    under.color.copy(ground).lerp(tint,.61*overview)
    under.intensity=1.05+travel*3.17
    rim.color.copy(warm).lerp(tint,.58*overview)
    rim.intensity=5.4+travel*6.2
    if(hero.root.parent===hall){
      hero.root.position.y=.028+rise
      hero.root.rotation.y+=direction*(-.63*travel+.18*snap)
      hero.root.updateMatrixWorld(true)
    }
  }
  return {update,select,get switching(){return step<1}}
}
