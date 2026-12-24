import {steer,separate} from './walk28.js'
import {streetKit} from './people21.js'
import * as T from 'three'
import {promenade,circuit,fairPoint} from './people25.js'

// The clear strip is between the shop fronts (38 m from block centre)
// and the tree trunks (40 m). Round the corners to maintain a continuous
// tangent, including when a pedestrian turns to sprint in the other direction.
const R=39, corner=1.38, straight=2*(R-corner)
const quarter=straight+corner*Math.PI*.5, lap=4*quarter
const {abs,sin,cos,min,max,sqrt,PI}=Math
const TAU=2*PI, clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
function ease(t,a,b){
  const u=clamp((t-a)/(b-a),0,1)
  return u*u*(3-2*u)
}
const wrap=(s,len)=>s-Math.floor(s/len)*len
function sample(block,s,lane,out) {
  if(block.park)return fairPoint(block,s,lane,out)
  const edge=Math.floor(s/quarter),t=s-edge*quarter
  // At Astoria, the storefront piers protrude 46 cm in front of the
  // building line. Ease the lanes back toward the shops at bus shelters.
  const walk=block.astoria&&edge===3 ? lane*.88+.156 : lane
  if(edge===block.shelterSide){
    const fromPanel=abs(t-straight*.5-6)
    const byStop=lane*.83-(edge===1?.25:.164)
    lane=byStop+(walk-byStop)*ease(fromPanel,3.8,7)
  }else lane=walk
  const theta=max(0,(t-straight)/corner)
  const c=cos(theta),d=sin(theta)
  const x=min(t,straight)-straight*.5+d*(corner+lane)
  const z=-straight*.5-c*(corner+lane)
  switch(edge){
    case 0:out.x=block.x+x;out.z=block.z+z;break
    case 1:out.x=block.x-z;out.z=block.z+x;break
    case 2:out.x=block.x-x;out.z=block.z-z;break
    default:out.x=block.x+z;out.z=block.z-x
  }
  out.tangent=(1-edge)*PI*.5-theta
}
const coats=[0xa95136,0x246e70,0xb98536,0x263346,0x6a8195,0x24493e,0x952931,0x563651,0xd7c8b3,0x244981,0x474541,0x505973]
const skins=[0x8c4f30,0xedb18e,0x75452c,0xc58263,0xe3aa87,0x633924,0xb77955,0xd59772]
const hair=[0x2d1f1b,0x251d1a,0x804d34,0x181417,0x58372a,0xc1996c,0x161317,0xbeb9ad]
const pants=[0x1e2c42,0x302d33,0x473b38,0x34506d,0x29302f,0x685646,0x23252d]
const shoes=[0x232329,0x484249,0xc4b9ad,0xa84c39,0x241e1d,0x424e56]

// Fixed starts put walkers on both sidewalks at the opening junction.
const anchors=[
  [13,318],[13,328],[13,347],[13,372],[21,313],[42,313],[72,313],
  [-13,320],[-13,337],[-13,359],[-31,313],[-58,313],
  [13,281],[13,270],[13,242],[20,287],[31,287],[43,287],[58,287],[71,287],
  [-13,275],[-13,259],[-26,287],[-55,287]
]
function population() {
  let seed=1058437,total=0
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const pick=list=>list[Math.floor(list.length*random())]
  const blocks=[]
  function add(block,s,clearance=6.8,spectator=false){
    const {people,length}=block
    if(clearance&&people.some(p=>abs(wrap(p.start-s+.5*length,length)-.5*length)<clearance))return
    const scale=.903+.151*random(),style=Math.floor(random()*8)
    const shoulder=.86+.23*random()
    const p={
      scale,width:shoulder,coat:pick(coats),skin:pick(skins),pants:pick(pants),shoes:pick(shoes),hair:pick(hair),
      style,glasses:random()<.17,pack:style===2||style===5||style===7,bag:pick(pants),accent:pick(coats),
      start:s,initialDir:random()>.5?1:-1,pace:1.04+random()*.57,sprint:4.15+1.86*random(),
      look:TAU*random(),reaction:.06+.21*random(),duration:5.7+random()*3.51,
      phase0:random(),lane0:.287+.083*random(),spectator,
      interval:spectator?min(7.5,block.d*.42,length/block.seats*.5-1.6):0
    }
    if(block.park){
      p.vista=block.seats===2?(s<block.half?-.78:.78):.22*sin(p.look)
      p.pace*=.77
      p.lane0=.37
      if(style%3===0)p.coat=pick([0x288a99,0xe57535,0xc34043,0x3371a6,0xf0c664,0x89b57e,0x994573])
    }
    people.push(p);total++
  }
  function street(sign,i,j){
    const block={x:i*104+52,z:sign*(144+104*j),people:[],last:0,length:lap,rx:40,rz:40}
    // Clear the shelter panels and projecting piers at the original junctions.
    block.astoria=block.x===52&&block.z===352
    if(j<7&&abs(i)<=4&&(i+j)%2===0&&(j!==0||i%4!==0))block.shelterSide=3
    if(block.x===-52&&block.z===352)block.shelterSide=1
    const {x,z,people}=block
    blocks.push(block)
    for(const [X,Z] of anchors){
      const dx=X-x,dz=Z-z
      if(abs(dx)>40||abs(dz)>40)continue
      const side=abs(dx)>abs(dz)?dx>0?1:3:dz>0?2:0
      const u=[dx,dz,-dx,-dz][side]
      add(block,side*quarter+straight*.5+u)
    }
    const count=people.length?18:9+Math.floor(random()*5)
    for(let n=0;people.length<count&&n<count*4;n++)add(block,lap*random())
  }
  // Fill the original map first to preserve the positions and looks of
  // residents. The second pass adds neighbours without reseeding the city.
  for(const sign of [-1,1])for(let i=-8;i<8;i++)for(let j=0;j<7;j++)street(sign,i,j)
  for(let i=-8;i<8;i++)for(let j=7;j<11;j++){
    if(i>=-4&&i<0&&j>=9)continue
    street(-1,i,j)
  }
  let residents=0
  for(const block of blocks){
    const target=Math.round(block.people.length*1.58)
    for(let i=0;block.people.length<target&&i<120;i++)add(block,lap*random(),5.3)
    if(block.z>-820)residents+=block.people.length
  }
  const visitorsBefore=total
  for(const settings of promenade){
    const b=circuit(settings)
    blocks.push(b)
    for(let i=0;i<b.count;i++)add(b,(i+.16+.68*random())*b.length/b.count,0)
    const startSeat=b.seats===2?b.w+b.arc+b.d*.5:.42*b.length/b.seats
    for(let i=0;i<b.seats;i++)add(b,i*b.length/b.seats+startSeat,0,true)
  }
  return {blocks,total,residents,visitors:total-visitorsBefore}
}
function start(block,p) {
  p.shift=0;p.wait=0;p.detour=false
  p.s=p.start;p.phase=p.phase0;p.speed=p.spectator?0:p.pace;p.dir=p.initialDir
  p.lane=p.spectator?-1.16:p.lane0*p.dir
  p.offset=0;p.attention=0;p.liftLook=0;p.gesture=0
  p.stride=1.34+.3*(p.pace-1.22)
  p.panic=0;p.alert=0;p.run=0;p.turn=0;p.avoid=0;p.evac=0
  p.flinch=2;p.impact=0;p.side=1;p.escape=p.dir
  sample(block,p.s,p.lane,p);p.yaw=p.tangent+(p.spectator?p.vista-PI*.5:p.dir<0?PI:0)
}
const probe={}
function distance(block,p,s,point,lane=p.lane) {
  sample(block,wrap(s,block.length),lane,probe)
  return Math.hypot(probe.x-point.x,probe.z-point.z)
}
function warn(block,p,point,radius,range,map) {
  // A short and a longer look-ahead give a useful answer near blind corners
  // where choosing from just the direction of the tangent would be ambiguous.
  const plus=3*distance(block,p,p.s+3,point)+distance(block,p,p.s+9,point)
  const minus=3*distance(block,p,p.s-3,point)+distance(block,p,p.s-9,point)
  let dir=abs(plus-minus)<.12?p.dir:plus>minus?1:-1
  // Prefer an open escape to a tight turn around a large street fixture.
  if(map&&distance(block,p,p.s-dir*4,point)>Math.hypot(p.x-point.x,p.z-point.z)){
    sample(block,wrap(p.s+dir*4,block.length),p.lane,probe)
    if(map.near(probe.x,probe.z)?.some(o=>!o.owner.dead&&o.rx>1&&o.rz>1&&
      abs(o.x-probe.x)<o.rx+.3&&abs(o.z-probe.z)<o.rz+.3))dir=-dir
  }
  const strength=min(1,radius/30)
  const proximity=1-range/radius
  const impact=.19+.26*strength+.55*proximity
  const delay=.017+.34*p.reaction+.086*(1-proximity)+.023*(1-strength)
  if(p.panic>0){
    // Repeated damage ticks from the same beam should not restart the
    // hesitation animation. React again if another impact cuts across the route.
    p.panic=max(p.panic,p.duration*.8)
    if(dir===p.dir||abs(plus-minus)<=9||p.turn>0||p.flinch<.56)return
    p.dir=dir;p.turn=.36;p.flinch=0
  }else{
    if(p.alert&&p.impact>=impact)return
    p.alert=p.alert?min(p.alert,delay):delay
    p.escape=dir
  }
  p.impact=impact
  const outward=distance(block,p,p.s,point,.35)>distance(block,p,p.s,point,-.35)
  p.evac=outward?.35:-.35
  // Local +X follows the outside curb for a forward walker. Choose the
  // protecting arm once in the exit direction, even during a half turn.
  p.side=outward?-dir:dir
}
function advance(block,p,dt,time,ground,player,map) {
  p.lastX=p.x;p.lastZ=p.z;p.lastS=p.s;p.lastOffset=p.offset
  const length=block.length
  p.flinch=min(2,p.flinch+dt)
  if(p.alert>0){
    p.alert-=dt
    if(p.alert<=0){
      p.flinch=-p.alert;p.alert=0
      if(p.escape!==p.dir){p.dir=p.escape;p.turn=.34}
      p.panic=p.duration
    }
  }
  p.panic=max(0,p.panic-dt);p.turn=max(0,p.turn-dt)
  p.avoid=max(0,p.avoid-dt)
  const run=min(1,p.panic*1.72)
  let lane=p.panic>p.duration-1.6?p.evac:p.dir*p.lane0+.038*sin(.97*time+p.look)
  const brace=p.flinch<.048+.073*p.impact||p.turn>.22
  let target=brace?.19:p.pace+(p.sprint-p.pace)*run
  let room=Infinity,passing=false,abreast=0
  if(p.spectator){
    // Each spectator has room on the inside shoulder to run to cover.
    // They never cross a stream of moving visitors or queue at a ride.
    lane=-1.16
    if(!p.panic)target=0
    else if(p.dir*p.offset>=p.interval-.2){
      target=0
      if(p.flinch<.15){p.dir=-p.dir;p.turn=.29}
    }
    room=p.interval-p.dir*p.offset
  }else for(const other of block.people){
    if(other===p||other.spectator)continue
    const raw=(other.s-p.s)*p.dir
    if(raw>3.9&&raw<length-1.08||raw< -1.08&&raw>3.9-length)continue
    const gap=raw<0?raw+length:raw
    const lateral=p.lane-other.lane
    // Keep an occupied passing lane until the shoulders have cleared.
    // A U-turn caused by a second blast can exchange the preferred lanes.
    if((gap<1.08||gap>length-1.08)&&abs(lateral)>.42)abreast=lateral<0?-.375:.375
    if(gap>3.9)continue
    if(p.dir!==other.dir){
      lane=.375*p.dir;passing=true
      // Use half the free space when both are approaching. Wait for the
      // lanes to clear before passing, especially after an abrupt reversal.
      if((gap<1.08?abs(lateral):lateral*p.dir)<.58)room=min(room,max(0,(gap-.89)*.5))
    }else if(abs(lateral)<.61){
      target=min(target,max(0,other.speed+1.6*(gap-1.3)))
      room=min(room,max(0,gap-.89))
    }
  }
  p.lane+=((abreast||lane)-p.lane)*(1-Math.exp(-dt*(passing||abreast?10:5.2)))
  p.speed+=(target-p.speed)*(1-Math.exp(-dt*(p.turn>0||brace?15:6)))
  if(dt&&room<dt*p.speed)p.speed=max(0,room/dt)
  p.run=clamp((p.speed-p.pace)/(p.sprint-p.pace),0,1)
  let travel=dt*p.speed
  if(!p.avoid){
    sample(block,wrap(p.s+p.dir*(travel+1.25),length),p.lane,probe)
    if(ground(probe.x,probe.z)<-.95&&ground(p.x,p.z)>-.75){
      p.dir=-p.dir;p.avoid=2;p.turn=.34;travel=0
    }
  }
  const stride=p.scale*(1.34+.3*(p.pace-1.22)+1.62*p.run)
  if(p.spectator)p.offset+=travel*p.dir
  p.s=wrap(p.s+travel*p.dir,length)
  p.phase=(p.phase+travel/stride)%1
  p.stride=stride/p.scale
  sample(block,p.s,p.lane,p)
  steer(block,p,dt,player,ground,map)
  const stop=p.spectator&&p.speed<.26
  const yaw=p.tangent+(stop?p.vista-PI*.5:p.dir<0?PI:0)
  // Follow a passing pilot with the eyes first. A nearby visitor raises
  // their hand only when facing the pilot. An alarm overrides the greeting.
  const dx=player.x-p.x,dz=player.z-p.z,dy=player.y-1.46,d2=dx*dx+dz*dz
  const attention=!p.panic&&!p.alert&&d2<169&&abs(dy)<17
  let turn=0,tilt=stop?-.27:0,wave=0
  if(attention){
    const angle=Math.atan2(dx,dz)-p.yaw
    const limit=cos(angle)
    if(limit>-.07){
      turn=clamp(Math.atan2(sin(angle),limit),-.88,.88)
      tilt=clamp(-Math.atan2(dy,sqrt(d2)),-.62,.29)
      if(limit>.34&&p.look<1.38)wave=ease(sin(time*1.77+p.look),.12,.91)
    }
  }
  if(stop&&!p.alert&&!p.panic)wave=max(wave,ease(sin(time*1.44+3*p.look),.32,.81))
  const interp=1-Math.exp(-dt*6.5)
  p.attention+=(turn-p.attention)*interp
  p.liftLook+=(tilt-p.liftLook)*interp
  p.gesture+=(wave-p.gesture)*interp
  const delta=Math.atan2(sin(yaw-p.yaw),cos(yaw-p.yaw))
  p.yaw+=delta*(1-Math.exp(-dt*(p.turn>0?19:14)))
}

// Small turned contours keep shoulders, clothes, shoes and faces rounded.
// Local forward is +Z. Each ring is [height, radius X, radius Z, offset Z].
// Vertex colour gradients add shadow under collars, cuffs and hems.
function form(n,rows,modify) {
  const pos=[],tint=[],index=[]
  const last=n*(rows.length-1)
  for(let j=0;j<rows.length;j++){
    const [y,rx,rz,z=0]=rows[j]
    for(let i=0;i<n;i++){
      const a=i*TAU/n
      const x=cos(a),f=sin(a)
      pos.push(rx*x,y+(modify?modify(j,x,f):0),z+rz*f)
      const l=j===0?.59:j===1?.79:j===rows.length-1?.94:1
      tint.push(l,l,l)
      if(j){
        const k=(j-1)*n+i,b=(j-1)*n+(i+1)%n
        index.push(k,k+n,b,b,k+n,b+n)
      }
    }
  }
  for(let i=1;i<n-1;i++)index.push(0,i,i+1,last,last+i+1,last+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
function figures(scene) {
  const group=new T.Group()
  group.name='Pedestrians'
  scene.add(group)
  const MAX=208,meshes=[]
  const cloth=new T.MeshLambertMaterial({vertexColors:true}),matte=new T.MeshLambertMaterial()
  function batch(name,geometry,capacity,material=cloth) {
    const m=new T.InstancedMesh(geometry,material,MAX*capacity)
    m.name=name
    m.count=0;m.frustumCulled=false
    m.receiveShadow=material===cloth||material===matte
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(MAX*capacity*3),3)
    m.instanceColor.setUsage(T.DynamicDrawUsage)
    meshes.push(m);group.add(m)
    return m
  }
  function classic(){
    const jackets=batch('Coats',form(10,[
      [-.079,.184,.129],[-.063,.193,.144],[.018,.187,.136],
      [.19,.157,.116,.008],[.347,.184,.131,.014],[.438,.201,.117],
      [.484,.162,.103],[.516,.08,.08]]),1)
    const legs=batch('Trousers',form(7,[
      [-.53,.21,.23],[-.46,.38,.42],[-.17,.42,.49],[.15,.49,.53],[.39,.46,.46],[.51,.22,.21]]),4)
    const arms=batch('Sleeves',form(7,[
      [-.61,.14,.17],[-.48,.39,.42],[.18,.48,.5],[.4,.51,.5],[.55,.42,.39],[.635,.19,.17]]),4)
    const heads=batch('Faces',form(12,[
      [-.12,.04,.055,.036],[-.096,.074,.081,.017],[-.04,.086,.093,.017],
      [.008,.095,.105,.004],[.065,.09,.1],[.1,.07,.092],[.127,.04,.056]]),1)
    const styles=batch('Hair',form(10,[
      [-.037,.092,.107,.002],[.038,.106,.114],[.094,.088,.103],[.13,.061,.071],[.139,.027,.039]],
      (j,x,f)=>j<2?max(0,f)*(.091-.019*j+.018*x)+min(0,f)*.037:0),1)
    const shoe=batch('Shoes',form(8,[
      [-.086,.053,.121,.046],[-.072,.063,.137,.047],[-.052,.064,.136,.047],
      [-.021,.062,.133,.044],[.011,.052,.095,.003],[.034,.046,.069,-.011]]),2)
    const distant=batch('Street silhouettes',form(5,[
      [-.5,.28,.26],[-.38,.425,.447],[.34,.49,.48],[.5,.37,.31]]),8)
    const detail=batch('Garment details',new T.BoxGeometry(),30,matte)
    const pack=batch('Rucksacks',form(10,[
      [-.192,.129,.087],[-.154,.159,.114],[.012,.151,.117],[.134,.136,.096],[.185,.099,.063]]),1)
    const soft=batch('Facial details and accessories',new T.SphereGeometry(.5,8,5),30,matte)
    return {jackets,legs,arms,heads,styles,shoe,distant,detail,pack,soft}
  }
  const fitted=streetKit(batch)
  const {jackets,legs,calves,arms,heads,styles,shoe,distant,detail,pack,soft}=fitted||classic()
  const shadeMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){float a=1.-smoothstep(.0,.5,length(v-.5));gl_FragColor=vec4(.011,.013,.022,.59*a);}'
  })
  const contact=batch('Contact shadows',new T.PlaneGeometry().rotateX(-PI*.5),3,shadeMat)
  const root=new T.Matrix4(),trunk=new T.Matrix4(),head=new T.Matrix4(),ankle=new T.Matrix4()
  const swatches=new Map(),local=new T.Matrix4()
  const v=new T.Vector3(),sc=new T.Vector3(),orient=new T.Quaternion(),e=new T.Euler()
  const dirs=[-1,1]
  function joint(m,parent,x,y,z,rx=0,ry=0,rz=0){
    orient.setFromEuler(e.set(rx,ry,rz,'YXZ'))
    local.compose(v.set(x,y,z),orient,sc.set(1,1,1))
    m.multiplyMatrices(parent,local)
  }
  function draw(batch,parent,tint,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
    // Affine instance matrices share a parent. Compose their three basis
    // columns directly in the instance buffer and skip identity rotations.
    const i=batch.count++,arr=batch.instanceMatrix.array,k=i*16
    const m=parent.elements
    const r=rx||ry||rz?local.makeRotationFromEuler(e.set(rx,ry,rz,'YXZ')).elements:null
    for(let j=0;j<3;j++){
      const a=m[j],b=m[j+4],c=m[j+8]
      arr[k+j]=w*(r?a*r[0]+b*r[1]+c*r[2]:a)
      arr[k+j+4]=h*(r?a*r[4]+b*r[5]+c*r[6]:b)
      arr[k+j+8]=d*(r?a*r[8]+b*r[9]+c*r[10]:c)
      arr[k+j+12]=a*x+b*y+c*z+m[j+12]
    }
    arr[k+3]=arr[k+7]=arr[k+11]=0;arr[k+15]=1
    let c=swatches.get(tint)
    if(!c){c=new T.Color(tint);swatches.set(tint,c)}
    batch.setColorAt(i,c)
  }
  function skin(p,time,ground,distance) {
    const close=distance<35,mid=distance<61
    const {x,z,run,phase,coat,skin,hair,pants,width,style,speed}=p
    const weight=min(1,speed/p.pace)
    const stride=p.stride||1.34
    const stepAngle=TAU*phase
    const wave=sin(stepAngle+.18)*weight
    const strike=cos((phase-.125)*TAU*2)
    // Drop the hips before the hands reach the brow. The shielding arm
    // stays raised through the first strides, then trails into the swing.
    const age=p.flinch,intensity=p.impact
    const recoil=age<.57?(.39+.61*intensity)*ease(age,0,.117)*(1-ease(age,.142,.57)):0
    const shield=age<1.17?ease(age,.012,.16)*(1-ease(age,.32+.33*intensity,.76+.41*intensity)):0
    const checkBack=age<2?ease(age,.65,.99)*(1-ease(age,1.14,1.93)):0
    const idle=p.spectator?1-weight:0
    const breath=idle*sin(2.4*time+p.look)
    const hip=.916-.055*run+.024*strike*weight-.173*recoil+.056*idle+.007*breath
    const bend=.045+.24*run+.327*recoil+.025*strike*weight-.045*idle+.015*breath
    const timeLook=time*.94+p.look
    const sway=.015*sin(stepAngle)*weight-.042*p.side*recoil+.029*idle*sin(timeLook)
    const look=.13*sin(timeLook)+.045*sin(timeLook*2.7)+(p.attention||0)*(1-shield)+
      p.side*(min(1,p.turn*5)*.43+.75*checkBack-.18*shield)
    const nod=-bend*.66+.018*sin(timeLook)+.268*recoil+.087*shield+(p.liftLook||0)*(1-shield)
    const height=ground(x,z)
    orient.setFromEuler(e.set(0,p.yaw,0))
    root.compose(v.set(x,height,z),orient,sc.setScalar(p.scale))
    draw(contact,root,0xffffff,0,.026,0,.86,1,1.32)
    joint(trunk,root,sway,hip,0,bend,.19*wave+p.side*(.29*checkBack-.19*recoil),
      -.034*wave-.083*min(1,p.turn*5)+.185*p.side*recoil)
    if(fitted)fitted.style(jackets,p,skin)
    draw(jackets,trunk,coat,0,0,0,width,style===4?1.035:1,1)
    // At street scale a face is about two pixels across beyond 68 m.
    // Keep the colour, stride, dress and silhouette using a cheaper mesh.
    if(distance>68){
      draw(distant,trunk,skin,0,.62,.053,.212,.238,.243)
      draw(distant,trunk,hair,0,.724,.025,.222,.147,.233)
      for(const s of dirs){
        const swing=s*wave
        const lift=.105*max(0,s*cos(stepAngle))*(1+run)*weight
        const reach=swing*(.342+.161*run)
        draw(distant,root,pants,s*.085,(hip+.07+lift)*.5,reach*.5,.162,hip+.019-lift,.164,-reach)
        draw(distant,root,p.shoes,s*.085,.056+lift,reach+.043,.12,.128,.26)
        let a=swing*(.54+.35*run)-.17
        if(s>0)a-=2.32*(p.gesture||0)*(1-shield)
        a+=(-2.16-a)*shield*(s===p.side?1:.4+.53*intensity)
        draw(distant,trunk,coat,s*.208*width,.418-.25*cos(a),-.25*sin(a),.143,.585,.132,a)
      }
      return
    }
    if(fitted){
      joint(head,trunk,0,.655,.029,nod,
        look-.15*wave,.023*wave+.15*p.side*shield)
      // At walking distance render the sculpt, sewn garments and hairstyle.
      // Transition to the simple head once the face is about six pixels high.
      if(distance<29){
        const faceWidth=(style===1||style===3||style===7 ? .922 : 1)+.33*(width-1)
        const faceHeight=1+.031*sin(p.look)
        fitted.style(heads,p,hair)
        draw(heads,head,skin,0,0,0,faceWidth,faceHeight)
        fitted.style(styles,p,p.accent)
        draw(styles,head,hair,0,0,0,faceWidth,faceHeight)
        fitted.style(detail,p,p.accent,p.bag,pants)
        draw(detail,trunk,coat,0,0,0,width,style===4?1.035:1,1)
      }else{
        draw(distant,head,skin,0,-.013,.018,.193,.227,.222)
        draw(distant,head,style===6||style===2?p.accent:hair,0,.077,-.01,.209,.147,.219)
      }
    }else{
      const tall=style===4||style===7
      if(tall)draw(soft,trunk,coat,0,-.055,-.008,.379*width,.303,.258)
      draw(soft,trunk,skin,0,.526,.015,.142,.163,.136)
      joint(head,trunk,0,.655,.029,nod,
        look-.15*wave,.023*wave+.15*p.side*shield)
      draw(heads,head,skin,0,0,0)
      draw(styles,head,hair,0,0,0,style===4?1.13:1,style===4?1.12:1,1)
      if(style===1||style===3||style===6)draw(soft,head,hair,0,-.035,-.069,.212,.31,.112)
      if(style===1){
        draw(soft,head,hair,0,.073,-.112,.113,.124,.119)
        draw(soft,head,hair,0,-.073,-.147,.091,.279,.08,.19+.22*run+.13*wave)
      }else if(style===2||style===6){
        draw(soft,head,p.accent,0,.09,0,.235,.17,.248)
        if(style===2)draw(soft,head,p.accent,0,.061,.106,.18,.024,.195,.1)
        if(style===6)draw(soft,head,p.accent,0,.185,-.045,.082,.08,.084)
      }
      if(mid){
        draw(soft,head,skin,0,-.028,.105,.035,.064,.048,.29)
        draw(soft,trunk,style===5?p.accent:coat,0,.494,-.005,.261,.087,.235)
        draw(detail,trunk,0x39393f,0,.048,.125,.009,.222,.012,.096)
        draw(detail,trunk,0x39393f,0,.249,.125,.009,.183,.013,-.089)
        if(style===7||style===0){
          draw(detail,trunk,0xe2ddd1,0,.399,.127,.089,.147,.014,-.23)
          draw(detail,trunk,p.accent,0,.391,.137,.032,.162,.011,-.23)
          draw(detail,trunk,p.accent,0,.242,.14,.037,.151,.011,.09)
        }
        if(p.pack){
          draw(pack,trunk,p.bag,0,.256,-.127)
          draw(detail,trunk,p.bag,0,.218,-.217,.224,.146,.071)
          draw(detail,trunk,0x92877a,0,.253,-.254,.166,.008,.004)
        }else if(style===4){
          draw(soft,trunk,coat,0,.465,-.115,.324,.193,.18)
        }else if(style===3){
          draw(detail,trunk,p.bag,0,.225,.143,.031,.6,.015,0,0,-.54)
          draw(soft,trunk,p.bag,-.175,.028,.05,.11,.235,.208,.22)
        }
        if(p.glasses)draw(detail,head,0x211c1c,0,.011,.115,.149,.01,.011)
        for(const s of dirs){
          draw(soft,head,skin,s*.092,-.008,0,.044,.063,.039)
          if(p.glasses)draw(soft,head,0x242634,s*.041,.006,.104,.082,.052,.027,0,s*.245)
          else if(close){
            draw(soft,head,0x302022,s*.04,.004,.101,.017,.011,.009)
            draw(detail,head,hair,s*.04,.023,.099,.042,.005,.006,0,s*.3,-s*.052)
          }
          if(p.pack){
            draw(detail,trunk,p.bag,s*.116*width,.32,.088,.034,.238,.052,.091,0,-s*.084)
            draw(detail,trunk,p.bag,s*.125*width,.45,.071,.036,.115,.049,-.68,0,s*.14)
            draw(detail,trunk,p.bag,s*.117*width,.458,-.026,.036,.043,.15,-.10,0,s*.14)
          }
          if(style===3||style===6)draw(soft,head,hair,s*.091,-.064,-.01,.058,.241,.124,-.18)
        }
        if(close)draw(soft,head,0x713e35,0,-.064,.103,.049,.009,.009)
      }
      }
    // The stance foot travels backwards in local coordinates by the same
    // distance the pelvis moves forward. Solve the knee position from the two
    // fixed limb lengths for a stable heel strike and push-off.
    const stance=.514-.279*run
    for(const s of dirs){
      const step=(phase+(s>0?.5:0))%1
      const swing=max(0,(step-stance)/(1-stance))
      const lift=sin(PI*swing)
      const reach=step<stance?.5*stance-step:-.5*stance*cos(swing*PI)-.042*sin(TAU*swing)
      const footZ=reach*stride*weight
      const footY=.089+weight*lift*lift*(.126+.21*run)*(.92+.4*cos(PI*swing))
      const footAngle=lift*(.44+.51*run)*weight
      const lx=s*.082*width,dy=hip-footY
      const dist=sqrt(dy*dy+footZ*footZ)
      const rise=sqrt(max(0,.448*.448-.25*dist*dist))/dist
      const kneeY=(hip+footY)*.5+footZ*rise,kneeZ=footZ*.5+dy*rise
      if(fitted){
        draw(legs,root,pants,lx,(hip+kneeY)*.5,kneeZ*.5,width,1,1,Math.atan2(-kneeZ,hip-kneeY))
        draw(calves,root,pants,lx,(kneeY+footY)*.5,(kneeZ+footZ)*.5,width,1,1,Math.atan2(kneeZ-footZ,kneeY-footY))
        joint(ankle,root,lx,footY,footZ,footAngle,.065*s)
        fitted.style(shoe,p,0xffffff,0xdbd6cb)
        draw(shoe,ankle,p.shoes,0,0,0)
        if(mid)draw(contact,root,0xffffff,lx,.03,footZ+.028,.295*(1-.67*lift),1,.479*(1-.67*lift))
      }else{
        draw(legs,root,pants,lx,(hip+kneeY)*.5,kneeZ*.5,.158*width,.475,.17,
          Math.atan2(-kneeZ,hip-kneeY))
        draw(legs,root,pants,lx,(kneeY+footY)*.5,(kneeZ+footZ)*.5,.126*width,.495,.13,
          Math.atan2(kneeZ-footZ,kneeY-footY))
        joint(ankle,root,lx,footY,footZ,footAngle,.065*s)
        draw(shoe,ankle,p.shoes,0,0,0)
        if(mid){
          draw(contact,root,0xffffff,lx,.03,footZ+.028,.295*(1-.67*lift),1,.479*(1-.67*lift))
          draw(soft,root,pants,lx,kneeY,kneeZ,.138*width,.124,.134)
          draw(shoe,ankle,0xb4afa8,0,-.077,0,1.015,.15,1.013)
          if(close)draw(detail,ankle,0xbab5b0,0,-.005,.083,.073,.008,.03,.24)
        }
      }
      // The near arm crosses the forehead. At close range the other hand
      // guards the side of the head. YXZ joint angles preserve bone length
      // as each elbow moves out of the body's sagittal plane.
      const cycle=cos(TAU*(step+.25-.5*stance))*weight
      const near=s===p.side,guard=shield*(near?1:.3+.7*ease(intensity,.24,.8))
      let angle=.13+run*.34+(.364+.62*run)*cycle
      let lower=angle-.359-1.17*run
      angle+=((near?-2.07:-1.55)-angle)*guard
      lower+=((near?-3.53:-3.52)-lower)*guard
      // The outside hand either points toward a ride or waves. Blend out
      // before a recoil so it cannot pull the protective arm off the head.
      const hello=s>0?(p.gesture||0)*(1-shield)*(1-run):0
      const pointing=p.spectator&&p.look>4.1
      angle+=((pointing?-1.71:-1.22)-angle)*hello
      lower+=((pointing?-1.99:-2.95)-lower)*hello
      const spread=s*(.105+(near?-.035:.245)*guard+.26*hello)
      const cross=-s*(near?.824:.51)*guard+(pointing?-.14:.41*sin(time*8+p.look))*hello
      const shoulder=s*(.173*width+.01)
      const upper=.293*cos(spread),fore=.247*cos(cross)
      const elbowX=shoulder+.293*sin(spread)
      const elbowY=.414-upper*cos(angle),elbowZ=-upper*sin(angle)
      const wristX=elbowX+.247*sin(cross)
      const wristY=elbowY-fore*cos(lower),wristZ=elbowZ-fore*sin(lower)
      const handX=wristX+.057*sin(cross),handY=wristY-.057*cos(cross)*cos(lower)
      const handZ=wristZ-.057*cos(cross)*sin(lower)
      if(fitted){
        const short=style===2||style===3
        draw(arms,trunk,coat,(shoulder+elbowX)*.5,(.414+elbowY)*.5,elbowZ*.5,1,1,1,angle,0,spread)
        draw(arms,trunk,short?skin:coat,(elbowX+wristX)*.5,(elbowY+wristY)*.5,(elbowZ+wristZ)*.5,
          .82,.84,.83,lower,0,cross)
        if(distance<29){
          fitted.style(soft,p,short?skin:pants)
          draw(soft,trunk,skin,handX,handY,handZ,1,1-.21*run+.21*hello,1+.21*hello,lower+.071,-1.34*hello,cross)
        }else draw(distant,trunk,skin,handX,handY,handZ,.069,.118,.077,lower,0,cross)
        continue
      }
      draw(arms,trunk,coat,(shoulder+elbowX)*.5,(.414+elbowY)*.5,elbowZ*.5,.137,.324,.14,angle,0,spread)
      const sleeve=style===0||style===2||style===3
      draw(arms,trunk,sleeve?skin:coat,(elbowX+wristX)*.5,(elbowY+wristY)*.5,
        (elbowZ+wristZ)*.5,.105,.268,.108,lower,0,cross)
      draw(soft,trunk,skin,handX,handY,handZ,.081,.144-.042*run,.097,lower+.071,0,cross)
      if(close){
        draw(soft,trunk,coat,shoulder,.411,0,.146,.137,.161)
        draw(soft,trunk,coat,elbowX,elbowY,elbowZ,.12,.111,.117)
        if(!sleeve||s>0)draw(soft,trunk,sleeve?0x2d2726:pants,wristX-.018*sin(cross),
          wristY+.018*cos(cross)*cos(lower),wristZ+.018*cos(cross)*sin(lower),.095,.055,.098,lower,0,cross)
        draw(soft,trunk,skin,handX-s*.015,handY+.01,handZ+.034,.044,.061,.041,lower,0,cross)
      }
    }
  }
  function begin(){for(const m of meshes)m.count=0}
  function end(){
    for(const m of meshes){
      if(!m.count)continue
      for(const attr of [m.instanceMatrix,m.instanceColor,...(m.userData.dyes||[])]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,m.count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
  // Count submitted triangles, including hidden clothing variants. The
  // silhouette and stride are retained for everyone. Spend the remaining
  // budget on the closest faces first, keeping room for articulated walkers.
  const triangles=batch=>batch.geometry.index.count/3
  const base=triangles(jackets)+8*triangles(distant)+triangles(contact)
  const articulated=fitted?2*(triangles(legs)+triangles(calves)+triangles(shoe)+
    2*triangles(arms)+triangles(contact)-2*triangles(distant)):0
  const detailed=fitted?triangles(heads)+triangles(styles)+triangles(detail)+
    2*triangles(soft)-4*triangles(distant):0
  const nearby=[]
  function budget(list){
    if(!fitted)return
    nearby.length=0
    let close=0
    for(const p of list){
      if(p.distance<=68)nearby.push(p)
      if(p.distance<29)close++
    }
    const free=239_900-base*list.length
    if(nearby.length*articulated+close*detailed<=free)return
    const faces=min(close,Math.floor(free/(detailed+3.3*articulated)))
    const bodies=Math.floor((free-faces*detailed)/articulated)
    nearby.sort(byRange)
    for(let i=faces;i<nearby.length;i++){
      const p=nearby[i]
      p.distance=i<bodies?max(29,p.distance):69
    }
  }
  return {MAX,skin,begin,end,budget}
}

function byRange(a,b){return a.distance-b.distance}
export function createCrowd(scene,city) {
  const {blocks,total,residents,visitors}=population()
  const actors=figures(scene),active=[]
  let time=0,visible=0,running=0,alerted=0
  // Each zebra has a resident commuter. The full body rig is shared with
  // the sidewalk crowd, including waiting, stride and emergency sprint.
  const network=city.streets29,commuters=network?.walkers??[]
  if(network){
    commuters.length=0
    for(const b of blocks){
      if(b.park||!b.people.length)continue
      const x=b.x-52,z=b.z-52*Math.sign(b.z)
      if(abs(x)>728||abs(z)<196||z>716||z< -1028)continue
      for(const h of [true,false]){
        const p={...b.people[+h],crosswalk:true,w:.64,d:.64,horizontal:h,b,x0:x,z0:z}
        commuters.push(p)
      }
    }
  }
  const zebra={park:true}
  function commute(p,dt,player,ground){
    const {x0:x,z0:z,horizontal:h}=p
    const light=network.cycle(x,z),dx=+h,dz=1-dx
    const lane=11.36+p.look*.08
    const X=x+dz*lane,Z=z+dx*lane
    p.panic=max(0,p.panic-dt)
    if(!p.crossing&&light>=30&&light<31.4&&!p.panic&&!p.refuge){
      let safe=true
      for(let j=-9;j<=9&&safe;j++){
        const a=X+dx*j,b=Z+dz*j
        if(ground(a,b)<-.25)safe=false
        for(const o of city.walks.near(a,b)??[]){
          if(!o.owner.dead&&abs(a-o.x)<o.rx+.6&&abs(b-o.z)<o.rz+.6)safe=false
        }
      }
      p.crossing=safe
    }
    p.lastS=p.s;p.lastX=p.x;p.lastZ=p.z
    p.turn=max(0,p.turn-dt)
    const pace=p.panic?4.7:1.75+p.pace*.16
    let step=p.crossing?min(dt*pace,11-p.dir*p.s):0
    if(step>0&&ground(X+dx*(p.s+p.dir*.6),Z+dz*(p.s+p.dir*.6))<-.4){
      p.dir*=-1;p.panic=4;step=0
    }
    p.s+=p.dir*step
    let retreat=0
    if(!p.crossing){
      const last=p.refuge
      p.refuge=p.panic?min(12,last+4.4*dt):max(0,last-1.6*dt)
      retreat=p.refuge-last
    }
    p.speed=(step+abs(retreat))/max(.00001,dt);p.run=+(p.speed>3)
    p.phase=(p.phase+step/(p.run?2.8:1.53))%1
    p.x=X+dx*p.s;p.z=Z+dz*p.s
    const heading=retreat?(p.axis?Math.sign(p.s)*Math.sign(retreat):Math.sign(retreat)):p.dir
    const along=!!retreat&&!p.axis
    p.x+=p.refuge*(p.axis?dx*Math.sign(p.s):dz)
    p.z+=p.refuge*(p.axis?dz*Math.sign(p.s):dx)
    p.yaw=Math.atan2((along?dz:dx)*heading,(along?dx:dz)*heading)
    p.attention=p.crossing?0:.48*sin(time*1.6+p.look)
    // A clear walk signal is only a snapshot. Recheck the crossing
    // while moving, and roll back route progress when there is no gap.
    if(p.crossing){
      p.tangent=h?PI/2:0
      p.lane=0
      steer(zebra,p,dt,player,ground,city.walks)
      if(p.s*p.dir>=10.9999){p.crossing=false;p.dir*=-1}
    }else if(abs(p.x-player.x)<160&&abs(p.z-player.z)<160){
      if(retreat){
        // Steer on the sidewalk using distance from the curb as route
        // progress. Keep the crosswalk coordinate pinned to this kerb.
        const side=Math.sign(p.s),ux=p.axis?dx*side:dz,uz=p.axis?dz*side:dx
        const a=p.escapePath??={wait:0,turn:0,
          shift:(p.lastX-p.x)*uz-(p.lastZ-p.z)*ux}
        p.shift=0
        a.x=p.x;a.z=p.z;a.tangent=Math.atan2(ux,uz)
        a.dir=Math.sign(retreat);a.lane=0;a.panic=p.panic
        a.s=p.refuge;a.lastS=p.refuge-retreat
        a.lastX=p.lastX;a.lastZ=p.lastZ;a.yaw=p.yaw
        steer(zebra,a,dt,player,ground,city.walks)
        p.x=a.x;p.z=a.z;p.yaw=a.yaw;p.refuge=a.s
        p.speed=Math.hypot(p.x-p.lastX,p.z-p.lastZ)/dt
        p.run=+(p.speed>3)
        p.phase=(p.phase+p.speed*dt/(p.run?2.8:1.53))%1
        if(!p.refuge){
          p.shift=(p.x-X)*dz-(p.z-Z)*dx
          p.escapePath=null
        }
      }else{
        p.shift=Math.sign(p.shift)*max(0,abs(p.shift)-dt*2.9)
        p.x+=dz*p.shift;p.z-=dx*p.shift
        if(p.refuge&&p.escapePath){p.x=p.escapePath.x;p.z=p.escapePath.z}
        separate(p,city.walks.near(p.x,p.z),player)
      }
    }
  }
  function reset(){
    time=visible=running=alerted=0
    for(const p of commuters){
      start(p.b,p);p.escapePath=null;p.refuge=0;p.axis=0;p.s=-11*p.dir;p.crossing=false
      commute(p,0,{x:Infinity,z:Infinity},city.ground)
    }
    for(const block of blocks){
      block.last=0;block.until=0
      for(const p of block.people)start(block,p)
    }
    actors.begin()
  }
  // Populate a newly visible block at the right walking distance. Alarms
  // can also wake a block outside the camera radius, e.g. a distant laser hit.
  function wake(block,t){
    const missed=t-block.last
    if(missed<=.001)return
    const {people,length}=block
    for(let i=0;i<people.length;i++){
      const p=people[i]
      if(p.spectator)continue
      let distance=missed*p.pace
      p.s=wrap(p.s+distance*p.dir,length)
      // During long absences analytic travel can catch a slower pedestrian.
      // Settle into the nearest free space *behind* an occupied spot. This
      // runs only on re-entry, never for a block being continuously walked.
      if(missed>.07){
        p.shift=0;p.wait=0;p.lane=p.lane0*p.dir
        for(let j=0;j<i;j++){
          const q=people[j]
          if(q.spectator||abs(q.lane-p.lane)>.58)continue
          const gap=wrap(q.s-p.s+.5*length,length)-.5*length
          if(abs(gap)>=1.12)continue
          const correction=1.16-gap*p.dir
          p.s=wrap(p.s-p.dir*correction,length)
          distance-=correction
          j=-1
        }
      }
      p.phase=wrap(p.phase+distance/(1.34*p.scale),1)
      sample(block,p.s,p.lane,p);p.yaw=p.tangent+(p.dir<0?PI:0)
    }
    block.last=t
  }
  function alarm(point,radius){
    const y=max(0,(point.y-1.65)*.55),range2=radius*radius-y*y
    if(range2<=0)return 0
    let count=0
    for(const b of blocks){
      if(abs(b.x-point.x)>radius+b.rx+1||abs(b.z-point.z)>radius+b.rz+1)continue
      wake(b,time)
      for(const p of b.people){
        const d2=(p.x-point.x)**2+(p.z-point.z)**2
        if(d2<=range2){
          warn(b,p,point,radius,sqrt(d2+y*y),city.walks)
          b.until=time+10
          count++
        }
      }
    }
    for(const p of commuters)if((p.x-point.x)**2+(p.z-point.z)**2<=range2){
      if(!p.refuge){
        const a=p.x-point.x,b=p.z-point.z
        p.axis=(p.horizontal?a:b)*Math.sign(p.s)>(p.horizontal?b:a)
      }
      p.panic=4;count++
      if(p.crossing){
        const away=p.horizontal?p.x-point.x:p.z-point.z
        if(abs(away)>.35)p.dir=Math.sign(away)
        else if(abs(p.s)>1)p.dir=Math.sign(p.s)
      }
    }
    return count
  }
  // Keep the entire crowd simulated. Only skip the expensive limb transforms
  // when the body and its reflections are all outside the current view.
  const frustum=new T.Frustum(),projection=new T.Matrix4(),body=new T.Sphere(new T.Vector3(),2.3)
  function frameView(camera){
    const y=.05*Math.tan((camera.fov+8)*Math.PI/360),x=y*camera.aspect
    projection.makePerspective(-x,x,y,-y,.05,480)
    frustum.setFromProjectionMatrix(projection.multiply(camera.matrixWorldInverse))
  }
  function inFrame(p,ground){
    const y=ground(p.x,p.z)+1
    body.center.set(p.x,y,p.z)
    if(frustum.intersectsSphere(body))return true
    body.center.y=-y
    if(frustum.intersectsSphere(body))return true
    body.center.y=-10.04-y
    return frustum.intersectsSphere(body)
  }
  // A detour can merge two previously distinct lanes. Separate only the
  // affected neighbours and reapply the hard contacts after each pass.
  function shoulders(b,viewer){
    for(let k=0;k<6;k++){
      let moved=false
      for(const p of b.people){
        if(!p.detour)continue
        for(const q of b.people){
          if(p===q||abs(p.x-q.x)>.59||abs(p.z-q.z)>.59)continue
          const x=p.x-q.x,z=p.z-q.z,d=sqrt(x*x+z*z)
          if(d>.579)continue
          const push=(.585-d)*.5/(d||1),dx=(d?x:1)*push,dz=z*push
          p.x+=dx;p.z+=dz;q.x-=dx;q.z-=dz
          separate(p,city.walks?.near(p.x,p.z),viewer)
          separate(q,city.walks?.near(q.x,q.z),viewer)
          q.detour=true;moved=true
        }
      }
      if(!moved)break
    }
  }
  function update(dt,playerPosition,ground=city.ground){
    const camera=scene.userData.crowdCamera
    if(camera)frameView(camera)
    time+=dt;visible=running=alerted=0
    actors.begin()
    active.length=0
    const {x,y,z}=playerPosition
    const radius2=max(0,155*155-y*y)
    for(const b of blocks){
      const close=radius2>0&&max(0,abs(b.x-x)-b.rx-1)**2+max(0,abs(b.z-z)-b.rz-1)**2<radius2
      if(!close&&time>b.until)continue
      wake(b,time-dt)
      b.last=time
      let changed=false
      for(const p of b.people){
        advance(b,p,dt,time,ground,playerPosition,city.walks)
        if(p.detour)changed=true
      }
      if(changed)shoulders(b,playerPosition)
      if(!close)continue
      for(const p of b.people){
        const d2=(p.x-x)**2+(p.z-z)**2
        if(d2>=radius2)continue
        const distance=sqrt(d2+y*y)
        if(!camera||distance<16||inFrame(p,ground)){
          p.distance=distance;active.push(p)
        }
        visible++
        if(p.panic>0&&p.run>.3)running++
        if(p.panic>0||p.alert>0)alerted++
      }
    }
    for(const p of commuters){
      commute(p,dt,playerPosition,ground)
      const d2=(p.x-x)**2+(p.z-z)**2
      if(d2>=radius2)continue
      p.distance=sqrt(d2+y*y)
      if(!camera||p.distance<16||inFrame(p,ground))active.push(p)
      visible++
      if(p.run)running++
      if(p.panic)alerted++
    }
    // A plaza can have more visitors than fit in the instance buffer. A
    // short list is already stable. Only sort when we must select a subset.
    if(active.length>actors.MAX){
      active.sort(byRange);active.length=actors.MAX
      if(!camera)visible=active.length
    }
    actors.budget(active)
    for(const p of active)actors.skin(p,time,ground,p.distance)
    actors.end()
  }
  function stats(){return {visible,running,alerted,total:total+commuters.length,residents,visitors,crossing:commuters.filter(p=>p.crossing).length}}
  reset()
  function nearby(point,radius){
    const rows=[]
    for(const b of blocks)for(const p of b.people)if(Math.hypot(p.x-point.x,p.z-point.z)<radius)
      rows.push({x:p.x,z:p.z,block:[b.x,b.z],start:p.start,s:p.s,lane:p.lane,dir:p.dir,speed:p.speed,alert:p.alert,run:p.run,panic:p.panic,shift:p.shift,detour:p.detour})
    for(const p of commuters)if(Math.hypot(p.x-point.x,p.z-point.z)<radius)
      rows.push({x:p.x,z:p.z,block:[p.x0,p.z0],crosswalk:true,crossing:p.crossing,s:p.s,speed:p.speed,dir:p.dir,panic:p.panic,run:p.run})
    return rows
  }
  return {update,alarm,reset,stats,nearby}
}
