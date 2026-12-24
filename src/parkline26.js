import {separate} from './walk28.js'
import * as T from 'three'
import {guestRenderer} from './guests26.js'
import {queueRails} from './rails26.js'

const V=T.Vector3,mod=(a,n)=>a-Math.floor(a/n)*n
const {abs,min,max,sin,cos,PI}=Math,UP=new V(0,1,0),D=new V(),dest=new V()
const clamp=a=>min(1,max(0,a)),smooth=a=>{a=clamp(a);return a*a*(3-2*a)}
const point=(x,z,y=0)=>new V(x,y,z),lerp=T.MathUtils.lerp
const unit=1.27
// Polylines are parameterised by distance. The same centreline places the
// stanchions and carries the waiting line into the ticket check.
function path(nodes){
  const distances=[0],head=nodes[0],tail=nodes.at(-1)
  for(let i=1;i<nodes.length;i++)distances.push(distances[i-1]+nodes[i-1].distanceTo(nodes[i]))
  const length=distances.at(-1)
  function sample(s,out){
    let i=1
    while(i<distances.length-1&&distances[i]<s)i++
    return out.lerpVectors(nodes[i-1],nodes[i],clamp((s-distances[i-1])/(distances[i]-distances[i-1])))
  }
  return {nodes,length,head,tail,sample}
}
function groundPath(pairs){return pairs.map(([x,z])=>point(x,z))}
function plans(coaster,wheel,round){
  const specifications=[
    {key:'coaster',x:-317,z:-1080,seats:[10,8,6,4,2],extra:[3,5,7,9,15,17,19,21],
     period:coaster.duration/2,units:2,wait:2,back:2,lead:17,pace:1.04,stop:coaster.dwell,
     line:[[-328,-1063],[-328,-1060],[-337,-1060],[-337,-1064],[-347,-1064]],
     into:[point(-328,-1066.75),point(-328,-1074.72,4.7),point(-328,-1076.66,4.7)],
     out:[point(-306,-1076.5,4.7),point(-306,-1074.72,4.7),point(-306,-1066.75),point(-306,-1058),point(-349,-1058),point(-349,-1064)],
     color:0xf05c33},
    {key:'wheel',x:-151,z:-1178,seats:[0],extra:Array.from({length:13},(_,i)=>i*4+1),
     period:3.5,units:32,wait:10,back:19,lead:12.3,pace:1.04,stop:2.6,
     line:[[-153.1,-1158.6],[-153.1,-1154],[-163,-1154],[-163,-1158],[-177,-1158]],
     into:[point(-153.1,-1161),point(-153.1,-1174,4.2),point(-152.25,-1175.64,4.59)],
     out:[point(-148.8,-1175.5,4.56),point(-148.8,-1174,4.2),point(-148.8,-1161),point(-148.8,-1151),point(-179,-1151),point(-179,-1158)],
     color:0x249dbc},
    {key:'orbit',x:-64,z:-1095,seats:[1,12,23,11],extra:[2,3,5,6,7,8,10,14,15,17,18,19,21],
     period:round.orbit.period,units:1,wait:3,back:2,lead:7.8,pace:.93,stop:round.orbit.loadTime,
     line:[[-66.25,-1073],[-66.25,-1070],[-78,-1070],[-78,-1074],[-88,-1074]],
     into:[point(-66.25,-1075.5),point(-66.25,-1078.25,.42)],
     out:[point(-61.75,-1078.25,.42),point(-61.75,-1075.5),point(-61.75,-1060),point(-81,-1060),point(-81,-1077),point(-88,-1077)],
     color:0xd43a3a},
    {key:'swings',x:-151,z:-1095,seats:[4,3,2,47,46,44],extra:[1,6,7,8,10,11,12,14,15,16,19,20,21,23,24,25,26,29,30,31,34,35,37,39,40,41,43],
     period:round.swings.period,units:1,wait:2,back:2,lead:9,pace:.96,stop:round.swings.loadTime,
     line:[[-153.25,-1076.7],[-153.25,-1073],[-168,-1073],[-168,-1069],[-180,-1069]],
     into:[point(-153.25,-1079.5),point(-153.25,-1082.7,.42)],
     out:[point(-148.75,-1082.7,.42),point(-148.75,-1079.5),point(-148.75,-1063),point(-182,-1063),point(-182,-1069)],
     color:0x159e9b}
  ]
  for(const s of specifications){
    s.queue=path(groundPath(s.line))
    s.front=s.queue.head
    s.ingress=path([s.front,...s.into])
    s.width=s.seats.length
    s.slots=s.units+s.wait+s.back
    s.entries=s.seats.map((slot,i)=>{
      let spot
      if(s.key==='coaster')spot=point(-325+2.961*(slot>>1)+.36,-1077.35,4.7)
      if(s.key==='wheel')spot=point(-152.08,-1175.78,4.63)
      if(s.key==='orbit')spot=point(-64+[6.98,2.4,-2.4,-6.98][i],-1080.14,.55)
      if(s.key==='swings')spot=point(-151+[5.45,3.54,1.66,-1.66,-3.54,-5.45][i],-1082.93,.42)
      const entry=path([s.front,...s.into,spot])
      const leave=s.key==='wheel'?path([point(-150.44,-1175.5,4.56),...s.out,s.queue.tail]):path([spot,...s.out,s.queue.tail])
      return {entry,leave,spot,slot}
    })
  }
  return specifications
}

function person(id,ride,staff=false){
  return {id,ride,staff,position:new V(),forward:new V(0,0,-1),right:new V(1,0,0),up:new V(0,1,0),
    seat:0,walk:0,step:0,ticket:0,panic:0,cheer:0,state:'line',place:-1}
}
function level(g,x,z){
  g.up.copy(UP)
  if(x*x+z*z<.0000001)g.forward.set(0,0,-1)
  else g.forward.set(x,0,z).normalize()
  g.right.crossVectors(g.forward,UP)
}
function follow(g,route,dist,reverse,speed,time){
  route.sample(dist,g.position)
  const d=route.sample(dist+.45,D).sub(route.sample(dist-.45,dest))
  if(reverse)d.negate()
  level(g,d.x,d.z)
  g.walk=clamp(speed/.98)
  g.step=4.34*dist*(reverse?-1:1)+g.id*.43
}
function passenger(g,station,index,vehicle,time,rides){
  const key=station.key
  if(key==='wheel'){
    const cabin=vehicle===null?index>>1:mod(24-vehicle,32)
    g.position.copy(rides.wheel.cabins[cabin])
    g.position.x+=-151+(index%2?.64:-.64);g.position.y-=.35;g.position.z-=1178.38
    level(g,0,1)
    g.place=cabin*2+(index&1)
  }else if(key==='coaster'){
    g.place=index+(vehicle!==null?mod(vehicle,2)*12:0)
    rides.coaster.seat(g.place,g)
    g.position.x-=317;g.position.z-=1137
  }else{
    g.place=index
    rides[key].seat(index,g)
  }
  g.state='riding';g.seat=1;g.walk=0
  const lift=sin(time*1.67+g.id*5.31)
  const energy=key==='coaster'?clamp((g.position.y-7)*.15)+abs(g.forward.y):key==='swings'?clamp((g.position.y-2)*.24):.58
  g.cheer=clamp(energy)*smooth(.14+lift*.94)*+(g.id%4!==1)
}
// Foot placement and the rider's root share one transform as they sit down.
// This also works for the wheel, whose cabin moves through the platform.
function transfer(g,s,item,cycle,time,u,enter,rides){
  passenger(g,s,item.slot,cycle,time,rides)
  u=clamp(u)
  const seated=smooth((u-.61)/.39),facing=smooth((u-.48)/.43)
  const stance=s.key==='wheel'?(enter?item.spot:s.out[0]):item.spot
  if(s.key==='wheel'){
    dest.copy(stance)
    // Keep the crossing at walking speed while the door passes the deck.
    // The following half of the transfer takes place inside the gondola.
    dest.x=lerp(enter?-152.08:-150.44,g.position.x+.64,smooth(u*1.6))
    dest.z=lerp(dest.z,-1176.45,smooth(u*1.7))
  }else dest.copy(stance)
  D.subVectors(g.position,dest);D.y=0;D.normalize()
  if(!enter)D.negate()
  if(facing<1){
    const from=Math.atan2(D.x,D.z),to=Math.atan2(g.forward.x,g.forward.z)
    const a=from+Math.atan2(sin(to-from),cos(to-from))*facing
    level(g,sin(a),cos(a))
  }
  const floor=s.key==='wheel'?4.99:s.key==='orbit'?.91:s.key==='coaster'?4.73:.42
  g.position.y=lerp(floor,g.position.y,seated)
  g.position.lerp(dest,1-smooth(u))
  g.walk=(1-seated)*.88;g.seat=seated;g.cheer=0;g.step=13*u*(enter?1:-1)
  g.state=enter?'boarding':'leaving'
}

function line(g,s,index,advanced,rate,time){
  const gap=max(0,index-advanced),d=gap*unit
  g.lineDistance=d
  follow(g,s.queue,d,true,rate,time)
  g.state='line'
  // Pause for the reader, reach with the right hand, then walk through.
  if(rate>0&&gap<.95)g.ticket=1-smooth(gap/.95)
  g.position.y=0
  // Families shuffle within the ropes and turn to watch the ride.
  const room=clamp(gap-.3)
  g.position.addScaledVector(g.right,room*(.175*sin(g.id*7.54)+.043*sin(time*1.32+g.id)))
  if(room){
    const a=room*(.25*sin(time*.8+g.id*5.4)+.31*sin(g.id*4.32))
    g.forward.multiplyScalar(cos(a)).addScaledVector(g.right,sin(a));g.right.crossVectors(g.forward,UP)
  }
}
function tick(s,clock,rides,time){
  const cycle=Math.floor((clock+s.lead)/s.period)
  const progress=clock+s.lead-cycle*s.period
  const advanced=cycle*s.width+min(s.width,progress/s.pace)
  const rate=progress<s.width*s.pace?unit/s.pace:0
  const wheel=s.key==='wheel'
  s.staff.position.copy(s.front);s.staff.position.x+=1.02;s.staff.position.z-=.18
  level(s.staff,-1,.3)
  s.staff.ticket=s.staff.panic=s.staff.walk=0;s.staff.state='staff'
  for(let offset=-s.wait;offset<s.units+s.back;offset++){
    const k=cycle-offset,age=clock-k*s.period
    const base=mod(k,s.slots)*s.width
    for(let i=0;i<s.width;i++){
      const actor=s.actors[base+i],item=s.entries[i],index=k*s.width+i
      const signed=age+s.lead-s.pace*i
      const elapsed=age-s.units*s.period
      actor.seat=actor.ticket=actor.cheer=actor.panic=actor.walk=0;actor.place=-1
      if(signed<0){line(actor,s,index,advanced,rate,time);if(signed>-.7)actor.ticket=smooth(1+signed/.7)}
      else if(elapsed>=0){
        const delay=wheel?0:(s.width-1-i)*.115
        const rise=wheel?1.32:s.key==='coaster'?1.36:2.1
        if(elapsed<delay)passenger(actor,s,item.slot,k,time,rides)
        else if(elapsed<delay+rise)transfer(actor,s,item,k,time,1-(elapsed-delay)/rise,false,rides)
        else{
          const depart=elapsed-delay-rise,exit=item.leave
          const next=index+s.slots*s.width
          const target=max(0,(next-advanced)*unit)
          const speed=wheel?1.81:s.key==='orbit'?1.7:1.89
          // Stagger the exiting row at the turnstile. The return lane runs
          // all the way to the tail so an identity never has to teleport.
          const merge=wheel?0:(s.width-i-1)*.92
          const headway=exit.nodes[0].distanceTo(exit.nodes[1])
          const approach=headway/(wheel?1.6:1.95)+merge
          const d=depart<approach?depart*headway/approach:headway+(depart-approach)*speed
          if(d>=exit.length+s.queue.length-target&&target<=s.queue.length)line(actor,s,next,advanced,rate,time)
          else{
            if(d<=exit.length)follow(actor,exit,d,false,speed,time)
            else follow(actor,s.queue,s.queue.length-(d-exit.length),true,speed,time)
            actor.state='exit'
          }
        }
      }else if(age<s.stop){
        const start=wheel?1.32:3.47+.13*i
        const end=wheel?2.63:s.stop-.63-.1*i
        if(age<start){
          const arrive=s.lead+start-i*s.pace
          const speed=item.entry.length/arrive
          follow(actor,item.entry,min(item.entry.length,signed*speed),false,speed,time)
          actor.ticket=1-smooth(signed/.48)
          actor.state='admitted'
        }else if(age<end)transfer(actor,s,item,k,time,(age-start)/(end-start),true,rides)
        else passenger(actor,s,item.slot,k,time,rides)
      }else passenger(actor,s,item.slot,k,time,rides)
      s.staff.ticket=max(s.staff.ticket,actor.ticket)
    }
  }
  for(const a of s.through)passenger(a,s,a.index,null,time,rides)
}
export function parkVisitors(parent,coaster,wheel,round,collision,walks){
  const rides={coaster,wheel,...round}
  const stations=plans(coaster,wheel,round),actors=[],active=[]
  const group=new T.Group();group.name='Northstar / guests';parent.add(group)
  const renderer=guestRenderer(group)
  const frustum=new T.Frustum(),clip=new T.Matrix4(),sphere=new T.Sphere(new V(),2.45),inView=[]
  function add(s,staff=false){
    const g=person(actors.length,s.key,staff)
    s.all.push(g);actors.push(g);return g
  }
  for(const s of stations){
    s.all=[]
    s.actors=Array.from({length:s.slots*s.width},()=>add(s))
    s.through=s.extra.map(index=>Object.assign(add(s),{index}))
    const a=s.staff=add(s,true)
    a.state='staff';a.position.copy(s.front);a.position.x+=1.02;a.position.z-=.18
    level(a,-1,.3)
    s.fence=queueRails(parent,s,collision)
    s.phase=s.key==='orbit'||s.key==='swings'?round[s.key].phaseTime:0
    s.last=-100
  }
  if(actors.length>256)throw Error('Pier passenger pool exceeded')
  let time=0
  const counters={line:0,admitted:0,boarding:0,riding:0,leaving:0,exit:0,staff:0,flee:0}
  function alarm(p,r){
    for(const s of stations){
      for(const a of s.all){
        if(a.seat>0||a.position.y>1.3||a.state==='riding'||a.state==='boarding'||s.closed)continue
        const dx=a.position.x-p.x,dz=a.position.z-p.z
        if(dx*dx+dz*dz+(p.y-a.position.y)**2>r*r)continue
        if(a.evade&&a.evade.remaining>1)continue
        const length=Math.hypot(dx,dz)||1
        const e=a.evade={pos:a.position.clone(),remaining:2.5+.23*(a.id%5),dx:dx/length,dz:dz/length}
        if(a.state==='line'){
          e.dist=a.lineDistance
          const test=d=>s.queue.sample(d,D).distanceToSquared(p)
          e.sign=test(e.dist+3)>=test(e.dist-3)?1:-1
        }
      }
    }
  }
  function react(a,s,dt,player,ground){
    const e=a.evade,q=a.position
    if(e){
      e.remaining-=dt
      const oldX=e.pos.x,oldZ=e.pos.z
      if(e.remaining>0){
        const speed=4.2+.22*(a.id%4)
        if(e.dist!==undefined){
          e.dist+=e.sign*speed*dt
          s.queue.sample(e.dist,e.pos)
          // Continue out past the end of the ropes.
          if(e.dist>s.queue.length){
            const tail=s.queue.nodes.at(-2)
            e.pos.addScaledVector(D.subVectors(s.queue.tail,tail).normalize(),e.dist-s.queue.length)
          }else if(e.dist<0)e.pos.z+=e.dist
        }else{
          e.pos.x+=e.dx*speed*dt;e.pos.z+=e.dz*speed*dt
        }
      }else if(a.state!=='riding'&&a.seat===0&&q.y<1.3){
        const d=e.pos.distanceTo(q)
        if(d<=max(.04,dt*4.4)){a.evade=null;return}
        e.pos.lerp(q,min(1,dt*4.4/d))
      }
      separate(e.pos,walks?.near(e.pos.x,e.pos.z),player)
      if(ground&&ground(e.pos.x,e.pos.z)<-.55){e.pos.x=oldX;e.pos.z=oldZ}
      q.copy(e.pos)
      const dx=q.x-oldX,dz=q.z-oldZ,dist=Math.hypot(dx,dz)
      if(dist>.00001)level(a,dx,dz)
      a.state='flee';a.seat=a.cheer=a.ticket=0;a.place=-1
      a.panic=clamp(e.remaining*2);a.walk=min(1,dist/max(.001,dt*2))
      a.step=time*17+a.id
    }
    if(!a.seat&&player&&Math.abs(player.y-q.y)<1.93){
      // Keep the passing side through a shuffle. Projecting each fresh
      // timetable sample alone would swap sides in the middle of a pass.
      const dx=player.x-q.x,dz=player.z-q.z
      const ahead=dx*a.forward.x+dz*a.forward.z
      const across=dx*a.right.x+dz*a.right.z
      let shift=0
      if(!e&&ahead>-.94&&ahead<1.88&&abs(across)<.82){
        if(!a.pass)a.pass=across>0?-1:1
        shift=across+a.pass*.82
      }else a.pass=0
      a.lean=(a.lean||0)+T.MathUtils.clamp(shift-(a.lean||0),-dt*2.7,dt*2.7)
      q.addScaledVector(a.right,a.lean)
      separate(q,null,player,q.y)
    }else{a.lean=a.pass=0}
  }
  function evacuate(s){
    // Leave the platform along the access lanes if the ride goes down.
    if(s.closed)return
    s.closed=true
    for(const a of s.all){
      a.evade=null
      if(a.seat>.1||a.position.y>1.3){a.position.copy(s.out.at(-2));a.position.x+=sin(4.5*a.id)*3;a.position.z+=cos(a.id)*2}
      const angle=(a.id*2.39)%PI
      level(a,cos(angle),.6+sin(angle))
      a.seat=0;a.state='flee';a.ticket=0;a.cheer=0
    }
  }
  function update(dt,viewer,closed,ground,riding){
    time+=dt
    active.length=0
    for(const key in counters)counters[key]=0
    for(const s of stations){
      const distance=(s.x-viewer.x)**2+(s.z-viewer.z)**2
      s.fence.visible=distance<191*191&&!closed.has(s.key)
      const off=closed.has(s.key)
      if(!off)s.closed=false
      if(off)evacuate(s)
      if(distance>286*286)continue
      const then=time-s.last
      if(off){
        if(!s.gone)s.gone=time
        if(time-s.gone>5)continue
        for(const a of s.all){
          a.position.addScaledVector(a.forward,dt*4.85);a.position.y=0
          a.step=time*17+a.id;a.panic=1;a.walk=1
        }
      }else if(then>(distance>202*202?.045:0)||dt===0){
        s.last=time
        const clock=s.key==='wheel'?wheel.time+1.32:s.key==='coaster'?time+coaster.dwell:s.phase+time
        tick(s,clock,rides,time)
      }
      for(const a of s.all){
        if(!off)react(a,s,dt,riding?null:viewer,ground)
        else separate(a.position,walks?.near(a.position.x,a.position.z),riding?null:viewer)
        if(a.position.y===0&&ground)a.position.y=ground(a.position.x,a.position.z)
        if(a.position.y<-.65)continue
        counters[a.state]++;active.push(a)
      }
    }
    if(!active.length)group.visible=false
  }
  function draw(viewer,camera){
    if(!active.length)return
    // Use this frame's final camera, including free look and inversions.
    // Cull before sorting by proximity or uploading any joint transforms.
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    inView.length=0
    for(const a of active){
      sphere.center.copy(a.position).addScaledVector(a.up,.68)
      if(frustum.intersectsSphere(sphere))inView.push(a)
    }
    group.visible=inView.length>0
    if(group.visible)renderer.draw(inView,viewer,time)
  }
  function reset(){
    time=0;active.length=0
    for(const a of actors){a.evade=null;a.lean=a.pass=0}
    for(const s of stations){s.closed=false;s.last=-100;s.gone=0}
    group.visible=false
  }
  function stats(){return {total:actors.length,...counters,render:group.visible?{...renderer.stats}:null}}
  return {update,draw,reset,alarm,stats,actors,stations}
}
