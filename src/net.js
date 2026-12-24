// Online lobbies: menu, remote pilots, co-op drones and match HUD.
import * as T from 'three'
import {createHero} from './hero.js'

const V=T.Vector3
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
const MODES={coop:'Co-op missions',tdm:'Team deathmatch',ffa:'Free for all'}
const DAMAGE={pulse:16,punch:20,cross:24,kick:34,uppercut:36,shock:45,slam:55,fracture:60,salvo:22,chest:12,sweep:7,flame:6}
const TEAM=['#4fc3ff','#ff6b5e'],SOLO=['#ffc051','#4fc3ff','#ff6b5e','#8dff9a']

export function netplay({scene,camera,fx,sound,pos,vel,actions,notify,trace,eye,local,enterMatch,spawn,leaveMatch,wreck,pressed}){
 let ws=null,me=null,room=null,entered=false,snap=null,lag=0,sendAt=0
 const pilots=new Map(),drones=new Map()

 // ---------- lobby window ----------
 const panel=el('div');panel.id='net';panel.hidden=true
 const box=el('div','netbox');panel.append(box)
 const hud=el('div');hud.id='nethud'
 const board=el('div','netboard'),goal=el('div','netgoal'),count=el('div','netcount'),tags=el('div')
 hud.append(tags,goal,board,count);document.body.append(hud,panel)
 let message=''
 const button=(text,go,cls)=>{const b=el('button',cls,text);b.type='button';b.onclick=()=>{sound.click();go()};return b}
 const saved=()=>{try{return localStorage.getItem('cz3.name')||''}catch{return ''}}
 let name=saved(),codeText=new URLSearchParams(location.search).get('room')||'',mode='coop'
 function field(label,value,max,change){
  const wrap=el('label',null,label),input=el('input');input.value=value;input.maxLength=max
  input.oninput=()=>change(input.value);wrap.append(input);return wrap
 }
 function select(value,change){
  const s=el('select')
  for(const [k,v] of Object.entries(MODES)){const o=el('option',null,v);o.value=k;s.append(o)}
  s.value=value;s.onchange=()=>change(s.value);return s
 }
 function draw(){
  box.replaceChildren(el('h2',null,'Multiplayer'))
  if(message)box.append(el('p','neterr',message))
  if(!room){
   box.append(field('Your name',name,16,v=>{name=v;try{localStorage.setItem('cz3.name',v)}catch{}}),
    el('h3',null,'Host a lobby'),select(mode,v=>mode=v),button('Create lobby',()=>connect({t:'create',mode,name}),'main'),
    el('h3',null,'Join a friend'),field('Lobby code',codeText,5,v=>codeText=v.toUpperCase()),
    button('Join lobby',()=>connect({t:'join',code:codeText,name}),'main'),button('Back',close))
   return
  }
  const host=room.host===me
  box.append(el('p','netcode','Lobby '+room.code))
  const link=location.origin+location.pathname+'?room='+room.code
  box.append(button('Copy invite link',()=>navigator.clipboard?.writeText(link).then(()=>{message='Link copied';draw()},()=>{message=link;draw()})))
  if(host&&room.phase==='lobby')box.append(select(room.mode,v=>send({t:'mode',mode:v})))
  else box.append(el('p',null,MODES[room.mode]))
  const list=el('ul')
  for(const p of room.players){
   const li=el('li',null,p.name+(p.id===room.host?' (host)':'')+(p.id===me?' (you)':''))
   li.style.color=color(p);list.append(li)
  }
  box.append(list)
  if(room.phase==='play')box.append(button('Enter match',enter,'main'))
  else if(room.phase==='over')box.append(el('p',null,'Match finished…'))
  else{
   if(room.mode==='tdm')box.append(button('Switch my team',()=>send({t:'team'})))
   box.append(host?button('Start game ('+room.players.length+'/4)',()=>send({t:'start'}),'main'):el('p',null,'Waiting for the host to start…'))
  }
  box.append(button('Leave lobby',quit))
 }
 const color=p=>room?.mode==='tdm'?TEAM[p.team]:SOLO[Math.max(0,room?.players.findIndex(o=>o.id===p.id))%4]
 function open(){panel.hidden=false;draw()}
 function close(){panel.hidden=true}

 // ---------- connection ----------
 const send=m=>ws?.readyState===1&&ws.send(JSON.stringify(m))
 function connect(first){
  message=''
  if(location.protocol==='file:'){message='Online play needs the server link, not a local file.';return draw()}
  if(ws?.readyState===1)return send(first)
  if(ws?.readyState===0)return
  message='Connecting…';draw()
  const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws')
  socket.onopen=()=>{message='';send(first)}
  socket.onmessage=e=>receive(JSON.parse(e.data))
  socket.onclose=()=>{
   if(ws!==socket)return
   ws=null;const was=entered;cleanup();message='Disconnected from the server';if(was)leaveMatch();open()
  }
 }
 function quit(){
  const was=entered
  send({t:'leave'});cleanup();message=''
  if(was)leaveMatch()
  draw()
 }
 function cleanup(){
  room=null;entered=false;snap=null
  document.body.classList.remove('netplay');count.textContent=board.textContent=goal.textContent=''
  clearWorld()
 }
 function clearWorld(){
  for(const id of [...pilots.keys()])removePilot(id)
  for(const id of [...drones.keys()])removeDrone(id)
  marker.visible=false
 }
 function enter(){
  if(!room||room.phase!=='play')return
  close();enterMatch(room.mode);entered=true
  document.body.classList.add('netplay');count.textContent=''
  send({t:'enter'})
 }
 function receive(m){
  if(m.t==='joined'){me=m.id;message=''}
  else if(m.t==='error'){message=m.text;draw()}
  else if(m.t==='room'){room=m;if(!panel.hidden)draw();score()}
  else if(m.t==='start'){clearWorld();entered=false;if(room)room.phase='play';open()}
  else if(m.t==='lobby'){
   const was=entered
   entered=false;snap=null;document.body.classList.remove('netplay');count.textContent=board.textContent=goal.textContent='';clearWorld()
   if(was)leaveMatch()
   open()
  }
  else if(m.t==='pong')lag=Math.round(performance.now()-m.at)
  else if(!entered)return
  else if(m.t==='spawn'){actions.netRevive();spawn(m.at);count.textContent=''}
  else if(m.t==='hp')actions.netHp(m.hp,m.from?eye().sub(new V(...m.from)).normalize():null)
  else if(m.t==='snap')apply(m)
  else if(m.t==='kill')notify((m.by||'A drone')+' took down '+m.who,2.2)
  else if(m.t==='note')notify(m.text,2.5)
  else if(m.t==='over')count.textContent=m.winner+' wins!'
  else if(m.t==='boom'){const p=new V(...m.p);fx.wave(p,m.big?18:5);fx.flash(p,0xff8a30,m.big?9:3,.3);sound.impact(true)}
  else if(m.t==='bolt')bolt(m)
  else if(m.t==='wreck')wreck(new V(...m.p),m.r,new V(...m.d),m.c)
  else if(m.t==='shot'){
   const p=pilots.get(m.id)
   if(p)fx.shot(p.hero.palms[p.hand^=1].getWorldPosition(new V()),new V(...m.p),false)
  }
 }
 // The pilot under fire decides whether cover, a dodge or a guard stopped it.
 function bolt(m){
  const from=new V(...m.from),mine=m.to===me
  const to=mine?eye():pilots.get(m.to)?.hero.root.position.clone().add(new V(0,1,0))
  if(!to)return
  fx.shot(from,to,false)
  if(!mine||actions.dead)return
  const d=to.clone().sub(from),len=d.length()
  if(trace(from,d.normalize(),len-1,0,false))return
  if(['dodge','backroll'].includes(actions.state.action))return
  if(pressed('KeyK')){sound.combat('guard');if(Math.random()<.75)return}
  send({t:'took',bolt:true})
 }

 // ---------- remote pilots ----------
 function makePilot(id){
  const hero=createHero(scene),tag=el('div','nettag'),label=el('span'),bar=el('i')
  tag.append(label,bar);tags.append(tag)
  const p={id,hero,tag,label,bar,buffer:[],suit:-1,time:0,hp:100,hand:0,action:'idle',age:0}
  hero.root.visible=false
  pilots.set(id,p);return p
 }
 function removePilot(id){
  const p=pilots.get(id)
  scene.remove(p.hero.root);p.tag.remove();pilots.delete(id)
 }
 const geo=new T.OctahedronGeometry(1.1),ring=new T.TorusGeometry(1.7,.16,8,24)
 const hull=new T.MeshStandardMaterial({color:0x2b3442,metalness:.8,roughness:.35})
 const glow=new T.MeshBasicMaterial({color:0xff5421})
 function makeDrone(d){
  const root=new T.Group(),core=new T.Mesh(geo,hull),band=new T.Mesh(ring,glow),lens=new T.Mesh(geo,glow)
  band.rotation.x=Math.PI/2;lens.scale.setScalar(.35);lens.position.z=-.95
  root.add(core,band,lens);root.scale.setScalar(d.boss?3.4:1);root.position.set(...d.p);scene.add(root)
  const tag=el('div','nettag'),label=el('span',null,d.boss?'COMMANDER':''),bar=el('i')
  tag.style.color='#ff8a5c';tag.append(label,bar);tags.append(tag)
  const it={root,tag,bar,goal:new V(...d.p),radius:d.boss?5.5:1.9}
  drones.set(d.id,it);return it
 }
 function removeDrone(id){
  const d=drones.get(id)
  scene.remove(d.root);d.tag.remove();drones.delete(id)
 }
 const marker=new T.Mesh(new T.CylinderGeometry(35,35,140,32,1,true),new T.MeshBasicMaterial({color:0xffc051,transparent:true,opacity:.1,side:T.DoubleSide,depthWrite:false}))
 marker.visible=false;scene.add(marker)

 function apply(m){
  snap=m
  const now=performance.now(),seen=new Set()
  for(const s of m.players){
   if(s.id===me)continue
   seen.add(s.id)
   const p=pilots.get(s.id)||makePilot(s.id)
   p.hp=s.hp;p.action=s.action
   p.buffer.push({at:now,p:s.p,a:s.a})
   if(p.buffer.length>12)p.buffer.shift()
  }
  for(const id of [...pilots.keys()])if(!seen.has(id))removePilot(id)
  const live=new Set()
  for(const d of m.drones){
   live.add(d.id)
   const it=drones.get(d.id)||makeDrone(d)
   it.goal.set(...d.p);it.hp=d.hp
  }
  for(const id of [...drones.keys()])if(!live.has(id))removeDrone(id)
  const task=m.mission
  marker.visible=!!task
  if(task)marker.position.set(task.at[0],task.at[1],task.at[2])
  if(room?.mode==='coop'){
   goal.textContent=!task?'Next mission incoming…':'Mission '+task.n+' · '+
    (task.kind==='hunt'?'Destroy the drones '+task.progress+'/'+task.goal:task.kind==='hold'?'Hold the gold zone '+task.progress+'/'+task.goal+' s':'Destroy the commander')+
    ' · '+Math.round(pos.distanceTo(marker.position))+' m'
  }
 }
 function score(){
  if(!entered||!room)return
  board.replaceChildren(el('b',null,MODES[room.mode]+(room.mode==='tdm'?'  '+room.score[0]+' : '+room.score[1]+' (30)':room.mode==='ffa'?' (first to 20)':'')))
  for(const p of [...room.players].sort((a,b)=>b.kills-a.kills)){
   const row=el('div',null,p.name+'  '+p.kills+' / '+p.deaths);row.style.color=color(p);board.append(row)
  }
  board.append(el('small',null,'Ping '+lag+' ms · Esc: menu'))
 }

 // ---------- per frame ----------
 function place(tag,at,show){
  const v=at.clone().project(camera)
  const visible=show&&v.z<1&&Math.abs(v.x)<1.1&&Math.abs(v.y)<1.1
  tag.hidden=!visible
  if(visible)tag.style.transform='translate(-50%,-100%) translate('+(v.x+1)*innerWidth/2+'px,'+(1-v.y)*innerHeight/2+'px)'
 }
 function update(dt){
  if(!entered)return
  // Draw others 100 ms in the past, blending between two known positions.
  const when=performance.now()-100
  for(const p of pilots.values()){
   const b=p.buffer
   while(b.length>2&&b[1].at<=when)b.shift()
   const a=b[0],c=b[1]||a
   const k=c.at>a.at?T.MathUtils.clamp((when-a.at)/(c.at-a.at),0,1.25):1
   const root=p.hero.root
   root.visible=p.hp>0
   root.position.set(...a.p).lerp(new V(...c.p),k)
   const [yaw=0,pitch=0,bank=0,boost=0,fly=0,suit=0,speed=0,vy=0,phase=0,grounded=0]=c.a
   const turn=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))
   root.rotation.y+=turn*(1-Math.exp(-dt*18))
   p.time+=dt
   if(root.visible)p.hero.update(dt,{time:p.time,suit:Math.round(suit),fly,boost,bank,pitch,speed,vy,phase,grounded:!!grounded,
    action:p.action,run:grounded?Math.min(1,speed/7):0,aim:0,fire:['pulse','beam'].includes(p.action)?1:0,
    vertical:T.MathUtils.clamp(vy/20,-1,1),sightPitch:pitch,hand:p.hand,land:0,stance:0,turn:0,strafe:0,brake:0,drift:0,roll:0,flip:0,spring:0,dive:0,sprint:0})
   const who=room?.players.find(o=>o.id===p.id)
   p.label.textContent=who?.name||''
   if(who)p.tag.style.color=color(who)
   p.bar.style.width=p.hp*.6+'px'
   place(p.tag,root.position.clone().add(new V(0,2.3,0)),p.hp>0)
  }
  for(const d of drones.values()){
   d.root.position.lerp(d.goal,1-Math.exp(-dt*12))
   d.root.lookAt(pos.x,pos.y+1,pos.z);d.root.rotateY(Math.PI)
   d.bar.style.width=(d.hp??1)*60+'px'
   place(d.tag,d.root.position.clone().add(new V(0,d.radius,0)),true)
  }
  if(actions.dead&&!count.textContent.endsWith('wins!')){
   deadAt||=performance.now()
   count.textContent='Respawn in '+Math.max(1,Math.ceil(3-(performance.now()-deadAt)/1000))
  }else deadAt=0
 }
 let deadAt=0
 // Twenty position updates a second, even while the pause menu is open.
 let pings=0
 setInterval(()=>{
  if(!entered)return
  send({t:'state',p:[pos.x,pos.y,pos.z],a:local(),action:actions.state.action})
  if(++pings%40===0){send({t:'ping',at:performance.now()});score()}
 },50)

 // ---------- weapons ----------
 function targets(){
  const list=[]
  if(!entered||!room)return list
  if(room.mode==='coop')for(const [id,d] of drones)list.push({id,center:d.root.position,radius:d.radius,height:0})
  else{
   const mine=room.players.find(p=>p.id===me)
   for(const [id,p] of pilots){
    const who=room.players.find(o=>o.id===id)
    if(p.hp<=0||!p.hero.root.visible||room.mode==='tdm'&&who?.team===mine?.team)continue
    list.push({id,center:p.hero.root.position.clone().add(new V(0,.95,0)),radius:.75,height:.55})
   }
  }
  return list
 }
 function ray(o,d,max,r=0){
  let best=null
  for(const t of targets()){
   for(const y of t.height?[-t.height,0,t.height]:[0]){
    const c=t.center.clone();c.y+=y
    const along=c.clone().sub(o).dot(d)
    if(along<0||along>max+t.radius)continue
    const miss=o.clone().addScaledVector(d,along).distanceTo(c),size=t.radius+r
    if(miss>size)continue
    const distance=Math.max(0,along-Math.sqrt(size*size-miss*miss))
    if(distance<=max&&(!best||distance<best.distance))best={distance,point:o.clone().addScaledVector(d,distance),normal:d.clone().negate(),pilot:true}
   }
  }
  return best
 }
 function aimAssist(from,dir,len,cone){
  let best=null,score=cone
  for(const t of targets()){
   const to=t.center.clone().sub(from),far=to.length()
   const dot=to.normalize().dot(dir)
   if(far<=len&&dot>=score){score=dot;best=t.center.clone()}
  }
  return best
 }
 const last=new Map()
 function damage(point,radius,laser){
  let n=0
  const action=actions.state.action,now=performance.now()
  for(const t of targets()){
   const low=t.center.y-t.height,high=t.center.y+t.height
   const gap=Math.hypot(point.x-t.center.x,point.y-T.MathUtils.clamp(point.y,low,high),point.z-t.center.z)
   if(gap>t.radius+T.MathUtils.clamp(radius*.45,.3,10))continue
   n++
   if(now-(last.get(t.id)||0)<90)continue
   last.set(t.id,now)
   const dmg=laser&&!['sweep','flame','chest'].includes(action)?8:DAMAGE[action]??18
   send({t:'hit',id:t.id,dmg})
  }
  return n
 }
 let wreckAt=0,shotAt=0
 return {
  open,quit,update,ray,damage,assist:aimAssist,
  get active(){return entered},get mode(){return room?.mode},get blocking(){return !panel.hidden},
  took:dmg=>send({t:'took',dmg}),
  wrecked(p,r,d,c){
   const now=performance.now()
   if(!entered||now-wreckAt<50)return
   wreckAt=now;send({t:'wreck',p:p.toArray(),r,d:d.toArray(),c})
  },
  fired(p){
   const now=performance.now()
   if(!entered||now-shotAt<80)return
   shotAt=now;send({t:'shot',p:p.toArray()})
  },
  auto(){if(codeText)open()}
 }
}
