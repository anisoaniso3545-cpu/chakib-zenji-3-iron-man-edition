import * as T from 'three'
import {prepare19} from './assets19.js'
import {createHero} from './hero.js'
import {ionFront} from './aero.js'
import {effects} from './effects.js'
import {specials} from './specials.js'
import {suits} from './suits.js'
const $=id=>document.getElementById(id)
const V=T.Vector3,step=1/60,clamp=T.MathUtils.clamp
const scenes={
  Ground:[['run','Run'],['sprint','Sprint'],['stop','Sprint and stop'],['curve','Bend run'],['side','Strafe'],['back','Backpedal'],['idle','Idle'],['launch','Lift-off'],['land','Touchdown'],['hard','Kneeling landing'],['skate','Skid landing'],['backroll','Back roll'],['rollRise','Roll into flight'],['takeoff','Runway launch']],
  Air:[['hover','Hover'],['flight','Cruise'],['boost','Afterburner'],['drift','Bank and drift'],['carve','Power turn'],['arrest','Air brake'],['flip','Somersault'],['vault','Back vault'],['roll','Barrel roll'],['dive','Dive'],['ram','Wall brace'],['push','Wall kick'],['corkL','Left corkscrew'],['corkR','Right corkscrew'],['loop','Vertical loop'],['airdrop','Air drop']],
  Combat:[['airCombo','Air intercept'],['knee','Knee and rebound'],['combo','Jab / cross / kick'],['punch','Jab'],['cross','Cross'],['kick','Kick'],['uppercut','Uppercut'],['block','Guard'],['parry','Counter'],['dodge','Evade'],['hurt','Hit reaction'],['ko','Knockdown']],
  Systems:[['assembly','Suit up'],['pulse','Alternating palms'],['beam','Twin beam'],['chest','Core burst'],['salvo','Salvo'],['flame','Flame jets'],['sweep','Solar sweep'],['shock','Shock wave'],['fracture','Fracture'],['slam','Ground slam'],['carry','Lift and throw']]
}
const times={punch:.365,cross:.435,kick:.58,uppercut:.593,parry:.405,dodge:.46,block:.87,hurt:.34,ko:1.04,shock:.63,fracture:1.02,launch:.5,slam:.6,chest:1.1,salvo:1.25,sweep:1.65,flame:1.2,beam:1}
async function start(){
 await prepare19()
 const canvas=$('view'),scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.05,110)
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16
 const sky=await new T.TextureLoader().loadAsync($('sky').textContent)
 sky.mapping=T.EquirectangularReflectionMapping;sky.colorSpace=T.SRGBColorSpace
 scene.environment=sky;scene.environmentIntensity=.98
 scene.background=new T.Color(0x0d1523);scene.fog=new T.FogExp2(0x0d1523,.089)
 const hero=createHero(scene)
 const fx=effects(scene,hero),front=ionFront(scene)
 const forward=new V(0,0,-1),proxy={position:new V(0,1.43,.2),quaternion:new T.Quaternion()}
 const end=new V(0,1.43,-8)
 const fxPreview=specials({scene,hero,sound:{combat(){}},fx,assist:()=>null,
   trace(o,d,len){if(d.z>=-.00001)return null
     const distance=(-8-o.z)/d.z
     return distance>=0&&distance<len?{distance,point:o.clone().addScaledVector(d,distance),normal:new V(0,0,1)}:null
   },hit(){}})
 let visuals=true,lastPulse=-1
 const key=new T.DirectionalLight(0xffeddb,4.7);key.position.set(1,2,-1)
 const rim=new T.DirectionalLight(0x9edaff,6.1);rim.position.set(-1,1,1)
 const glow=new T.PointLight(0xff9a73,5.1,8);scene.add(key,rim,glow,new T.HemisphereLight(0xfffffa,0xacc9ff,1.08))
 const floor=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshStandardMaterial({color:0x172436,roughness:.7,metalness:.68}))
 floor.rotation.x=-Math.PI*.5;floor.position.y=-.018
 const grid=new T.GridHelper(60,120,0x425369,0x33445a);grid.position.y=-.012
 grid.material.transparent=true;grid.material.opacity=.55
 const shade=new T.Mesh(new T.PlaneGeometry(1.43,1.74),new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(0.,0.,0.,.86*(1.-smoothstep(.0,.5,distance(v,vec2(.5)))));}' }))
 shade.rotation.x=-Math.PI*.5;scene.add(floor,grid,shade)
 const bands=new T.Group()
 for(let j=0;j<2;j++){
   const ring=new T.Mesh(new T.TorusGeometry(1.68+.12*j,j?.002:.006,6,96),new T.MeshBasicMaterial({color:j?0x536e87:0x456886}))
   ring.rotation.x=-Math.PI/2;bands.add(ring)
 }
 scene.add(bands)
 let selected=0,previous=suits.length-1,dirty=true,frame=0,playing=true,yaw=1.56,el=.11,zoom=1,drag=null,mode='run',count=120,clock=0
 const buttons=[...$('pose').querySelectorAll('button')]
 function look(i){
    dirty=true
    yaw=[Math.PI,Math.PI/2,0,Math.PI*.746][i];el=i===3?.25:.095;zoom=1
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
 }
 buttons.forEach((b,i)=>b.onclick=()=>look(i));look(1)
 for(const [name,items] of Object.entries(scenes)){
    const group=document.createElement('optgroup');group.label=name
    for(const [v,t] of items)group.append(new Option(t,v))
    $('motion').append(group)
 }
 suits.forEach((s,i)=>$('suit').add(new Option(String(i+1).padStart(2,'0')+'   /   '+s.title,String(i))))
 const loc=hero.root.position
 const moving=()=>['run','sprint','stop','curve','side','back','takeoff'].includes(mode)
 function animate(index){
    const t=index/60-(mode==='takeoff'?.65:0),u=clamp((t-.18)/.81,0,1),arc=u*u*(3-2*u)
    const ramp=mode==='takeoff',ram=mode==='ram',sm=T.MathUtils.smoothstep
    const fly=mode==='knee'||ramp&&t>=2.65||mode==='airCombo'||mode==='assembly'||Object.keys(scenes.Air).some(i=>scenes.Air[i][0]===mode)||mode==='launch'&&t>=.29||(mode==='land'||mode==='hard')&&t<.51
    const speed=ramp?12.6*sm(t,0,.151)+86*sm(t,2.65,3.35):ram?96:mode==='stop'?12.6*T.MathUtils.smoothstep(t,.054,.21)*(1-T.MathUtils.smoothstep(t,1.006,1.19)):mode==='knee'||mode==='airCombo'||mode==='assembly'?0:moving()?(mode==='sprint'?12.6:6.9):fly?['hover','airdrop','land','hard','launch'].includes(mode)?0:mode==='boost'?121:36:0
    const state={time:t+1,suit:selected,action:'idle',phase:0,run:+(moving()&&!fly),sprint:+(mode==='sprint'||ramp&&!fly),speed,fly:+fly,grounded:!fly}
    if(moving()&&!fly){
       if(mode==='curve'){
          hero.root.rotation.y=-1.52*T.MathUtils.smoothstep(t,.36,1.34)
          loc.x-=Math.sin(hero.root.rotation.y)*speed*step
          loc.z-=Math.cos(hero.root.rotation.y)*speed*step
       }else if(mode==='side'){loc.x+=step*speed;state.strafe=1}
       else loc.z+=(mode==='back'?1:-1)*step*speed
    }
    loc.y=fly?.74:0
    if(mode==='assembly'){state.showcase=true;state.assembly=Math.max(0,t);loc.y=.015}
    if(mode==='launch'){
      loc.y=.85*sm(t,.29,.56)
      state.chargeLift=sm(t,.174,.29)*(1-sm(t,.289,.31))
      state.liftBurst=t>.29?1-sm(t,.29,.51):0
    }
    if(mode==='skate'){
       state.fly=+(t<.62);state.grounded=!state.fly
       state.skatePrep=sm(t,.298,.606)*(1-sm(t,.611,.69))
       state.skate=sm(t,.61,.702)*(1-sm(t,.944,1.346))
       state.speed=27*(1-sm(t,.59,.925));state.pitch=-.145*(1-sm(t,.366,.591))
       loc.y=1.83*(1-sm(t,.118,.63))
    }
    if(mode==='rollRise'||mode==='backroll'){
       const u=(t-.23)/.91
       if(u>=0&&u<1){state.action='backroll';state.phase=u}
       if(mode==='rollRise'&&t>=1.215){
          state.fly=1;state.grounded=false;state.vertical=1
          loc.y=1.14*sm(t,1.215,1.757)
          apply('launch',1.215,.5)
       }
    }
    if(mode==='hard'){
       loc.y=2.3*(1-sm(t,.03,.51))
       state.flare=sm(t,.09,.43)
       state.kneel=sm(t,.51,.627)*(1-sm(t,.92,1.431))
       if(t>=.51)state.land=Math.exp(-6*(t-.51))
    }
    if(mode==='land'){loc.y=.74*(1-T.MathUtils.smoothstep(t,.02,.51));if(t>.51)state.land=Math.exp(-7*(t-.51))}
    if(mode==='drift'){state.drift=.85*Math.sin(t*Math.PI);state.strafe=1;state.bank=.68*Math.sin(t*Math.PI)}
    if(mode==='vault'){
       const v=clamp((t-.18)/1.2,0,1)
       state.spring=v;state.grounded=t<.18;state.fly=+!state.grounded;state.speed=0
       state.flip=Math.PI*2*sm(v,.115,.962)
       loc.y=.427*sm(v,.135,.32)
    }
    if(mode==='flip')state.flip=-Math.PI*2*arc
    if(mode==='roll')state.roll=Math.PI*2*arc
    if(mode==='corkL'||mode==='corkR'){
      state.cork=Math.PI*2*sm(t,.3,1.284)*(mode==='corkL'?1:-1)
      loc.y+=.36*(1-Math.cos(state.cork))
    }
    if(mode==='loop'){
      const u=clamp((t-.18)/2.44,0,1)
      state.loop=2*Math.PI*u
      loc.y+=.27*(1-Math.cos(state.loop))
    }
    if(mode==='push'){
      state.breach=sm(t,.12,.43)*(1-sm(t,.44,.74))
      state.wallKick=Math.sin(Math.PI*clamp((t-.47)/.525,0,1))
      state.speed=34*(1-sm(t,.31,.52))+18*sm(t,.66,.85)
      loc.y+=.37*sm(t,.51,.81)
    }
    if(mode==='dive')state.dive=T.MathUtils.smoothstep(t,.22,.59)
    state.boost=ramp?sm(t,2.65,2.83):+(mode==='boost'||ram)
    if(mode==='carve'){
       const slide=sm(t,.11,.41)*(1-sm(t,.91,1.31))
       state.drift=slide;state.carve=slide;state.slip=-slide*sm(t,.22,.85)
       state.boost=1-sm(t,.11,.52)+sm(t,.912,1.162)
       state.speed=95-67*slide
       if(visuals&&index===55)front.start(selected?suits[selected].color:null)
       if(visuals)front.move(step,loc,forward)
       state.surge=front.gain
    }
    if(mode==='arrest'){
       const a=Math.max(0,t-.392)
       state.brakeAge=a
       state.arrest=(1-Math.exp(-a*21))*(1-sm(a,1.48,1.64))
       state.speed=98*Math.exp(-a*6.6);state.boost=Math.exp(-a*5)
       state.pitch=.21*(1-sm(a,0,.33))
    }
    if(ramp){
       state.ready=1-sm(t,.23,.79)
       state.windup=sm(t,.15,1.04)*(1-sm(t,2.65,2.88))
       state.land=.32*sm(t,2.53,2.65)*(1-sm(t,2.65,2.68))
       loc.y=.74*sm(t,2.65,3.02)
       apply('launch',2.65,.5)
    }
    if(ram)state.breach=sm(t,.41,.56)*(1-sm(t,1.21,1.55))
    function apply(a,start,d){
       if(t>=start&&t<start+d){state.action=a;state.phase=(t-start)/d;return true}return false
    }
    const length=times[mode]
    if(length)apply(mode,.18,length)
    if(mode==='ko'&&t>=1.22){state.action='ko';state.phase=1}
    if(mode==='airCombo'){
       state.stance=1
       const sm=T.MathUtils.smoothstep
       const phase=(a,b,c,d)=>sm(t,a,b)*(1-sm(t,c,d))
       apply('punch',.09,.49)||apply('cross',.58,.435)||apply('kick',1.015,.58)
       state.airWind=phase(.09,.16,.16,.245)
       state.airDrive=phase(.153,.239,.246,.322)
       state.airReturn=phase(1.293,1.383,1.421,1.583)
    }
    if(mode==='knee'){
       state.stance=1
       if(apply('kick',.16,.58)){
         state.kneeDrive=true;state.airDrive=sm(t,.163,.24)*(1-sm(t,.303,.415))
       }
       if(t>=.516&&t<1.554){
          state.action='somersault';state.kneeDrive=false;state.phase=(t-.516)/1.038
          const v=state.spring=.135+(t-.516)/1.2
          state.flip=Math.PI*2*sm(v,.115,.962)
          loc.y=.427*sm(v,.135,.32)
       }
    }
    if(mode==='combo'){
       state.stance=1
       apply('punch',.1,.365)||apply('cross',.465,.435)||apply('kick',.9,.58)
    }
    if(mode==='carry')apply('lift',.04,.62)||apply('carry',.66,.47)||apply('throw',1.13,.55)
    if(mode==='airdrop')apply('lift',.12,.62)||apply('carry',.74,.34)||apply('airdrop',1.08,.94)
    if(mode==='pulse'&&t>.08&&t<1.6){
       const a=(t-.08)/.31;state.hand=Math.floor(a)%2;state.phase=a%1;state.action='pulse';state.fire=1
    }
    if(state.action==='beam')state.aim=state.fire=1
    if(['beam','flame','block'].includes(state.action))state.phase=Math.min(.71,state.phase*2.35)
    hero.update(step,state)
    if(visuals){
       fxPreview.update(step,{...state,camera:proxy,heading:forward,kit:suits[selected]})
       if(state.action==='pulse'&&lastPulse!==state.hand&&state.phase>.18){
         lastPulse=state.hand
         fx.shot(hero.palms[state.hand].getWorldPosition(new V()),end,false)
       }
       if(mode==='beam')fx.laserTo(state.action==='beam'&&state.phase>.2?end:null)
       fx.update(step,camera,0)
    }
    grid.position.x=Math.round(loc.x);grid.position.z=Math.round(loc.z)
    floor.position.x=loc.x;floor.position.z=loc.z
    bands.position.set(loc.x,0,loc.z);bands.visible=!moving()
    shade.position.copy(bands.position);glow.position.copy(loc).add(new V(-1.7,1.27,-1.34))
 }
 function timeline(){
   $('time').textContent=String(frame+1).padStart(3,'0')+'   /   '+count
   $('track').value=frame
 }
 function jump(n){
    dirty=true
    frame=(n+count)%count;loc.set(0,0,0);hero.root.rotation.y=0
    front.clear();fxPreview.reset();fx.clear();fx.tint(selected?suits[selected].color:null,suits[selected]);lastPulse=-1;fx.update(0,camera,0)
    hero.update(0,{time:0,suit:selected,showcase:true})
    for(let i=-25;i<=frame;i++)animate(i)
    clock=0;timeline()
 }
 function suit(n){
    const next=(n+suits.length)%suits.length
    if(next!==selected)previous=selected
    selected=next
    $('otherSuit').textContent=suits[previous].title
    $('compare').title='Pause and compare this frame with '+suits[previous].title+' [C]'
    $('label').textContent=suits[selected].title;$('suit').value=String(selected)
    $('index').textContent='Armor '+String(selected+1).padStart(2,'0')+' / '+suits.length
    jump(frame)
 }
 function pause(isPaused){playing=!isPaused;$('run').textContent=playing?'Pause':'Play'}
 function skip(dir){pause(true);jump(frame+dir)}
 function resize(){
    dirty=true
    camera.aspect=innerWidth/innerHeight
    camera.setViewOffset(innerWidth,innerHeight,camera.aspect<1?0:-innerWidth*.09,camera.aspect<1?-innerHeight*.092:0,innerWidth,innerHeight)
    camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));renderer.setSize(innerWidth,innerHeight,false)
 }
 $('prev').onclick=()=>suit(selected-1);$('next').onclick=()=>suit(selected+1)
 $('suit').onchange=e=>suit(+e.target.value)
 // A/B the last two models without losing the framing, move or playhead.
 function compare(){pause(true);suit(previous)}
 $('compare').onclick=compare
 $('motion').onchange=e=>{mode=e.target.value;count=mode==='loop'?168:mode==='takeoff'?279:mode==='assembly'?160:mode==='airdrop'||mode==='arrest'?144:120;$('track').max=count-1;jump(0);pause(false)}
 $('track').oninput=e=>{pause(true);jump(+e.target.value)}
 $('run').onclick=()=>pause(playing);$('back').onclick=()=>skip(-1);$('forward').onclick=()=>skip(1)
 onkeydown=e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return
   if(e.code==='KeyC'){
     e.preventDefault()
     if(!e.repeat)compare()
     return
   }
   if(e.target.tagName==='SELECT')return
   if(['Space','ArrowLeft','ArrowRight'].includes(e.code)){
     e.preventDefault();if(e.code==='Space')pause(playing);else skip(e.code==='ArrowRight'?1:-1)
   }
 }
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
 canvas.onlostpointercapture=()=>drag=null
 canvas.onpointermove=e=>{if(drag){
   dirty=true
   yaw-=(e.clientX-drag[0])*.009;el=clamp(el+(e.clientY-drag[1])*.007,-.48,1.4)
   drag=[e.clientX,e.clientY];for(const b of buttons)b.setAttribute('aria-pressed','false')
 }}
 canvas.onwheel=e=>{e.preventDefault();dirty=true;zoom=clamp(zoom*Math.exp(e.deltaY*.00082),.43,1.7)}
 $('vfx').onclick=()=>{
   visuals=!visuals;$('vfx').textContent=visuals?'Effects on':'Effects off'
   if(!visuals){front.clear();fxPreview.reset();fx.clear();fx.update(0,camera,0)}
   jump(frame)
 }
 $('rate').onchange=()=>clock=0
 window.addEventListener('resize',resize);resize();suit(0)
 let prev=performance.now()
 function loop(t){
   const delta=clamp((t-prev)*.001,0,.1);prev=t
   if(playing){
     clock+=delta*Number($('rate').value)
     while(clock>=step){
       clock-=step
       if(++frame===count){
         if(moving()&&mode!=='stop'&&mode!=='curve'&&mode!=='takeoff'){frame=0;animate(frame)}
         else jump(0)
       }else animate(frame)
     }
   }
   if(playing)timeline()
   else if(!dirty){requestAnimationFrame(loop);return}
   dirty=false
   const lift=mode==='sweep'?(.32*T.MathUtils.smoothstep(frame,21,34)*(1-T.MathUtils.smoothstep(frame,94,108))):0
   const aim=loc.clone().add(new V(0,.993+lift,0))
   const dist=zoom*(camera.aspect<1?7.2:innerHeight<495?5:4.7)*(mode==='sweep'?1.105:mode==='skate'?1.055:1)
   camera.position.set(Math.sin(yaw)*Math.cos(el),Math.sin(el),Math.cos(yaw)*Math.cos(el)).multiplyScalar(dist).add(aim)
   camera.position.y=Math.max(.075,camera.position.y)
   camera.lookAt(aim)
   renderer.render(scene,camera);requestAnimationFrame(loop)
 }
 loop(prev)
}
start().catch(e=>{console.error(e);$('fail').textContent=e.message})
