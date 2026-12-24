import {PORTAL_Y,RELAY_HP,CAPITAL_HP,deflect} from './altitude36.js'
import {Vector3 as V,MathUtils,Quaternion,Euler} from 'three'
import {arrive,reinforcements} from './defense35.js'
import {fleet33,fleetBay33,fleetSpine33} from './fleet33.js'
import {pick34,multiplier34} from './contacts34.js'
import {wreck34} from './wreck34.js'
import {breachArt} from './invasion33-art.js'
import {invasionHud} from './invasion33-hud.js'

const {min,max,sin,cos,hypot,atan2,abs,sqrt}=Math
const clamp=MathUtils.clamp
const up=new V(0,1,0),portal=new V(-62,PORTAL_Y,0)
// Surveyed on the city collision mesh. Elevated sites sit on destructible supports.
const sites=[
 [224,82,61,'Quay'],[-248,234,78,'Gardens'],[364,560,55,'Highrise',126.89],
 [-416,0,72,'West bridge',15],[-208,-612,86,'North avenue'],[248,-442,70,'Commons'],
 [-62,0,124,'Core']
]
const roster={
 spear:{hp:30,r:.74,h:2.65,range:4,delay:1.75,impact:8,wind:.84},
 blade:{hp:27,r:.72,h:2.5,range:3.3,delay:1.4,impact:7,wind:.68},
 archer:{hp:26,r:.74,h:2.55,range:106,delay:3.6,impact:5,wind:1.18},
 bike:{hp:92,r:2.09,h:2.98,range:121,delay:3.18,impact:6,wind:.78},
 fighter:{hp:218,r:5,h:3.7,range:168,delay:4.15,impact:8,wind:1.12},
 capital:{hp:CAPITAL_HP,r:24,h:18,range:350,delay:9.4,impact:14,wind:2.22}
}
const squad=['fighter','bike','archer','spear','blade','bike','archer','fighter','spear','blade']
const aux=new V(),aim=new V(),fwd=new V()
const distanceXZ=(a,b)=>hypot(a.x-b.x,a.z-b.z)

// Damage, targeting and the visual spline share the same world-space sockets.
// Oriented ellipsoids avoid the empty box between the tip of a wing and tail.
const ribs=[5.3,6.8,7.6,7.5,7.2,6.7,6.4,6,5.6,5.1,4.7,3.8]
const axes=new Euler(0,0,0,'YXZ'),local=new V(),velocity=new V()
function makeHull(big){
 const lobes=[]
 function lobe(x,y,z){lobes.push({p:new V(),size:new V(x,y,z)})}
 if(big){
    for(let i=0;i<12;i++)lobe(ribs[i],ribs[i]*.95,i?5:7.8)
    lobe(25.5,1.9,6.5)
    lobe(18,1.35,5)
 }else{
    lobe(1.95,1.41,6.5)
    lobe(5,.72,3.55)
 }
 return {lobes,q:new Quaternion(),reverse:new Quaternion(),radius:big?42:7}
}
function alignHull(u){
 const {q,reverse,lobes}=u.hull
 q.setFromEuler(axes.set(u.pitch,u.yaw,u.roll))
 reverse.copy(q).invert()
 if(u.kind==='capital'){
   for(let i=0;i<12;i++)fleetSpine33(u,i,lobes[i].p)
   lobes[12].p.set(0,0,2.1).applyQuaternion(q).add(lobes[2].p)
   lobes[13].p.set(0,0,-1).applyQuaternion(q).add(lobes[4].p)
 }else{
   lobes[0].p.copy(u.pos)
   lobes[1].p.set(0,0,2.4).applyQuaternion(q).add(u.pos)
 }
}
function hullHit(u,o,d,limit,r){
 const {q,reverse,lobes,radius}=u.hull
 local.subVectors(u.pos,o)
 const t=d?clamp(local.dot(d),0,limit):0
 if(local.lengthSq()-t*t>(radius+r)**2)return null
 if(d)velocity.copy(d).applyQuaternion(reverse)
 let hit=null
 for(const {p,size} of lobes){
    local.subVectors(o,p).applyQuaternion(reverse)
    const x=1/(size.x+r)**2,y=1/(size.y+r)**2,z=1/(size.z+r)**2
    const c=local.x**2*x+local.y**2*y+local.z**2*z-1
    if(!d){if(c<=0)return true;continue}
    const a=velocity.x**2*x+velocity.y**2*y+velocity.z**2*z
    const b=velocity.x*local.x*x+velocity.y*local.y*y+velocity.z*local.z*z
    const det=b*b-a*c
    if(det<0||b>0&&c>0)continue
    const distance=max(0,(-b-sqrt(det))/a)
    if(distance>limit)continue
    limit=distance
    local.addScaledVector(velocity,distance)
    const normal=new V(local.x*x,local.y*y,local.z*z).normalize().applyQuaternion(q)
    if(!normal.lengthSq())normal.copy(d).negate()
    hit={point:o.clone().addScaledVector(d,distance),distance,normal,invasion:true}
 }
 return hit
}

// Straight-sided volumes for the vertical structures, infantry and small craft.
// Solid caps also let the player land on top. Skip an outgoing ray on a boundary.
function cylinder(o,d,limit,t,r){
 const x=o.x-t.pos.x,z=o.z-t.pos.z
 const y=o.y-t.pos.y+(t.ground||t.maxHp?0:t.height*.5)
 const radius=t.radius+r,top=t.height+r
 const a=d.x*d.x+d.z*d.z,b=x*d.x+z*d.z,c=x*x+z*z-radius*radius
 let side=Infinity,cap=Infinity
 if(a>1e-8&&b<0&&b*b>=a*c){
   const f=max(0,(-b-sqrt(b*b-a*c))/a),h=y+d.y*f
   if(h>=-r&&h<=top)side=f
 }
 if(y>=top-.0001&&d.y<-.00001||y<=-r+.0001&&d.y>.00001){
    const f=max(0,((d.y<0?top:-r)-y)/d.y)
    if((x+f*d.x)**2+(z+f*d.z)**2<=radius*radius)cap=f
 }
 const distance=min(side,cap)
 if(!Number.isFinite(distance)||distance>limit)return null
 const point=o.clone().addScaledVector(d,distance)
 const normal=cap<=side?new V(0,d.y<0?1:-1,0):new V(point.x-t.pos.x,0,point.z-t.pos.z).normalize()
 if(normal.lengthSq()<.8)normal.copy(d).negate()
 return {point,normal,distance,invasion:true}
}

export function invasion33(scene,hooks={}){
 const towers=[],units=[],bolts=[],orbs=[],eye=new V(),origin=new V(),goal=new V()
 const ground=hooks.ground??(()=>0)
 const lock={eye:new V(),target:new V(),charge:0,cool:0}
 let age,links,phase='idle',wave,next,spawned,closing,kills,lastShield,grace,cityHits,damageTaken
 let art,fleet,hud,giants,drops,contacts,capacity,wrecks,launchAt,phone,armorHits
 const below=new V(0,-1,0),probe=new V()
 function support(x,z,y){
   if(!hooks.support)return y
   const h=hooks.support(probe.set(x,y+3,z),below,y+15)
   return h?.point.y??ground(x,z)
 }
 const live=()=>phase==='feed'||phase==='core'
 function reset(){
   phone=!!hooks.phone?.();capacity=phone?14:30;launchAt=6;armorHits=0;wrecks?.reset()
   art?.reset();fleet?.reset();hud?.reset()
   units.length=towers.length=bolts.length=orbs.length=0
   phase='idle'
   lock.charge=0;lock.cool=.87
   contacts=giants=drops=age=links=wave=next=spawned=closing=kills=grace=cityHits=damageTaken=0
   lastShield=-2
 }
 reset()
 function prepare(){
   if(phone||hooks.quality?.()==='low')return []
   art??=breachArt(scene,portal,hooks)
   fleet??=fleet33(scene)
   wrecks??=wreck34(scene,hooks)
   fleet.prime()
   return [art.root]
 }
 function start(){
   reset()
   art??=breachArt(scene,portal,hooks)
   fleet??=fleet33(scene)
   wrecks??=wreck34(scene,hooks)
   hud??=invasionHud(hooks.camera)
   art.start()
   phase='feed';links=6;wave=1;next=2.3;grace=4
   for(const [x,z,height,name,elevation] of sites){
     const id=towers.length,core=id===6,hp=core?1320:RELAY_HP
     const floor=elevation?support(x,z,elevation):ground(x,z)
     const pos=new V(x,core?-6:floor-.16,z)
     towers.push({id,pos,core,height,name,elevation,checkAt:0,vy:0,radius:core?14:4.6,maxHp:hp,hp,flash:0,fall:0})
   }
   if(['low','medium'].includes(hooks.quality?.())&&!phone)capacity=18
   spawn('capital')
   for(const t of towers)if(!t.core)watch(t,true)
   // The core always has a local wing. On unlock, the outlying
   // squadrons also return to the core from their current positions.
   airWatch(towers[6],capacity<30?2:3,true)
   if(capacity===30)spawn('fighter',.4)
   hooks.cue?.('field')
 }
 function ray(o,d,limit=Infinity,r=0,body=false){
   if(!live())return null
   let hit=null
   for(const t of towers){
     if(t.hp>0&&!t.flight){
       const h=cylinder(o,d,hit?.distance??limit,t,r+(body?0:t.core?3.5:1.15))
       if(h)hit={...h,unit:t}
     }
   }
   for(const u of units){
     if(u.hp<=0||body&&!u.ground||!body&&r===0&&u.visible34===false)continue
     const len=hit?.distance??limit
     // Aiming uses animated triangles. Keep body movement and area sweeps cheap.
     if(!body&&u.matrix34&&r<.2){
       const h=pick34(u,o,d,len)
       if(h){hit=h;continue}
       if(r===0)continue
     }
     const h=u.hull?hullHit(u,o,d,len,r):cylinder(o,d,len,u,r)
     if(h)hit={...h,unit:u}
   }
   return hit
 }
 function target(pos,dir,len,cone=.52){
   if(!live())return null
   let best=null,score=-Infinity
   const eye=pos
   for(const list of [units,towers]){
     for(const u of list){
       if(!u.hp||u.flight||u.core&&links>0)continue
       const to=aim.copy(u.pos)
       if(u.ground)to.y+=u.height*.53
       if(u.maxHp)to.y+=clamp(eye.y-u.pos.y,1,u.height-1)
       const dist=fwd.subVectors(to,eye).length()
       if(dist>len||dist<.01)continue
       const dot=fwd.multiplyScalar(1/dist).dot(dir)
       const s=dot*.7+.3*(1-dist/len)
       if(dot<cone||s<=score||hooks.wall?.(eye,fwd,dist-.1,.04))continue
       best=to.clone();score=s
     }
   }
   return best
 }
 function burst(point,size){
   hooks.boom?.(point,up,size)
 }
 function kill(u){
   u.hp=0;u.attack=0;u.death=.001
   kills++
   if(u.kind==='capital'){
     wrecks.kill(u)
     u.death=1
     launchAt=max(launchAt,age+(phone?10:7.5))
   }
   burst(u.pos,u.kind==='capital'?2.8:u.ground?.41:1.14)
 }
 // Assign live pilots first, including during a full wave. A patrol is
 // anchored to a tower, independent of global pursuit and carrier drops.
 function post(u,t,slot){
   u.post=t;u.guard=true;u.slot=slot
   u.cool=min(u.cool,.63+.19*slot)
 }
 function airWatch(t,n,stationed=false){
   let have=0,used=0
   for(const u of units)if(u.hp&&u.post===t&&!u.ground){have++;used|=1<<u.slot}
   while(have<n){
     let pilot=null,best=Infinity
     for(const u of units){
       if(!u.hp||u.ground||u.kind==='capital'||u.post)continue
       const d=u.pos.distanceToSquared(t.pos)
       if(d<best){best=d;pilot=u}
     }
     if(!pilot){
       const bikes=count('bike'),fighters=count('fighter')
       if(bikes>=6&&fighters>=5||units.length>=capacity-(2-count('capital')))break
       const kind=(t.id===1||t.id===5||t.elevation&&have===1||t.core&&fighters<bikes||bikes>=6)&&fighters<5?'fighter':'bike'
       pilot=spawn(kind,stationed?1:0)
       if(stationed){
         pilot.pos.copy(t.pos).addScaledVector(up,t.height*.8+12*have)
         if(t.core){
           pilot.pos.x+=44*cos(have*2.4)
           pilot.pos.z+=44*sin(have*2.4)
         }else pilot.pos.x+=have?-14:14
         if(pilot.hull)alignHull(pilot)
       }
     }
     let slot=0
     while(used&(1<<slot))slot++
     post(pilot,t,slot)
     have++;used|=1<<slot
   }
 }
 function watch(t,stationed=false){
   const lean=capacity<30
   const air=t.core?(phone?5:lean?7:11):t.elevation||t.id>=7?(phone?1:2):1
   airWatch(t,air,stationed)
   if(t.core||t.elevation||t.flight||phone)return
   for(const kind of lean||t.id>=7?['archer']:['archer',t.id%2?'blade':'spear']){
     if(units.some(u=>u.hp&&u.post===t&&u.kind===kind))continue
     if(units.length>=capacity-(2-count('capital'))||count(kind)>=8)break
     const u=spawn(kind,stationed?1:0)
     post(u,t,kind==='archer'?0:1)
     u.dest.copy(t.pos)
     const offset=u.slot?-8.8:8.8
     if(t.id===4)u.dest.z+=offset
     else u.dest.x+=offset
     u.dest.y=ground(u.dest.x,u.dest.z)
     descend(u,0)
   }
 }
 function restoreShield(core){
   core.restored=true
   phase='feed';links=3;lastShield=age
   lock.charge=0;lock.cool=.87
   for(const u of units)if(u.post===core){u.post=null;u.guard=false}
   const incoming=reinforcements(portal,ground,hooks.random)
   towers.push(...incoming)
   // Send at least one escort towards each site before filling pairs.
   for(const t of incoming)airWatch(t,1)
   for(const t of incoming)watch(t)
   airWatch(core,phone?1:3)
   next=min(next,1.05)
   hooks.cue?.('field')
   hooks.notify?.('Shield restored  /  Three relays inbound',3.3)
 }
 function sever(t){
   for(const u of units)if(u.post===t){u.post=null;u.guard=false}
   const top=t.pos.clone();top.y+=t.height*.78
   burst(top,t.core?3:1.8)
   hooks.cue?.(t.core?'chest':'unlink')
   if(t.core){
     phase='closing';closing=.001;lock.charge=0
     hooks.notify?.('Core offline',1.22)
     for(const u of units){u.attack=u.drop=0}
     bolts.length=orbs.length=0
   }else if(--links===0){
     phase='core'
     hooks.notify?.('Shield down  /  Destroy the core',2.4)
     hooks.cue?.('charge')
     watch(towers[6]);next=min(next,1.05)
   }else hooks.notify?.('Relay offline  /  '+links+' left',1.2)
 }
 function damage(point,radius=1,dir,contact=null){
   if(!live()||!Number.isFinite(radius)||radius<0)return 0
   let count=0
   const shielded=links>0
   const reach=max(.5,radius),force=4+radius*2.35+radius*radius*.076
   for(const list of [units,towers]){
     for(const t of list){
       if(t.hp<=0||t.flight)continue
       const y=point.y-t.pos.y+(t.ground||t.maxHp?0:t.height*.5)
       const direct=contact?.unit===t
       if(!direct&&t.hull&&!hullHit(t,point,null,0,reach))continue
       const gap=direct||t.hull?0:hypot(max(0,distanceXZ(t.pos,point)-t.radius),max(0,-y,y-t.height))
       if(gap>reach)continue
       t.flash=1
       if(t.maxHp){
         (t.hitPoint??=new V()).copy(point)
         const fallDir=t.impactDir??=new V()
         fallDir.copy(dir??aux.subVectors(t.pos,point));fallDir.y=0
         if(fallDir.lengthSq()<.001)fallDir.set(cos(t.id*2.39),0,sin(t.id*2.39))
         fallDir.normalize()
       }
       if(direct&&t.kind==='capital')armorHits++
       if(t.core&&shielded){
         if(age-lastShield>1.3){
           lastShield=age
           hooks.notify?.('Core shielded  /  Break the relays',1.25)
           hooks.cue?.('absorb')
         }
         continue
       }
       t.hp=max(0,t.hp-force*(direct?multiplier34(t,contact.zone):1)*(1-.64*gap/reach))
       if(t.maxHp&&!t.core)t.stage=t.hp<=t.maxHp/3?2:t.hp<=t.maxHp*2/3?1:0
       count++
       if(t.core&&!t.restored&&t.hp<=t.maxHp*.5){
         t.hp=t.maxHp*.5
         restoreShield(t)
       }
       if(t.kind==='capital')t.damage=1-t.hp/roster.capital.hp
       if(!t.hp)t.maxHp?sever(t):kill(t)
     }
   }
   return count
 }

 // New arrivals leave the aperture in a spreading fan before descending.
 // Patrol corridors are inside the two embankments. Large cruisers take
 // opposite sectors, outside the bridge and core exclusion volumes.
 function spawn(kind,progress=0,ship=null,bay=0){
   const n=spawned++,cfg=roster[kind],grounded=cfg.range<=106,big=kind==='capital'
   const side=big?(units.some(v=>v.kind==='capital'&&v.hp&&v.side<0)?1:-1):n%2?1:-1
   if(big)giants++
   const seed=n*2.39996323
   const pos=portal.clone(),dest=new V()
   if(ship){
     drops++
     // Bail out on the side of the hull physically facing each bank.
     const outward=-sin(ship.yaw)*bay
     const bank=abs(outward)<.12?bay:Math.sign(outward)
     dest.set(ship.pos.x+cos(ship.yaw)*bay*46,48,bank*(grounded?78:45))
     if(grounded){
       for(const t of towers)if(t.pos.z===dest.z&&abs(t.pos.x-dest.x)<9)dest.x=t.pos.x+9
       dest.y=ground(dest.x,dest.z)
     }
   }else if(grounded){
     const pad=towers.filter(t=>!t.core&&!t.flight&&!t.elevation&&t.hp).sort((a,b)=>a.pos.distanceToSquared(eye)-b.pos.distanceToSquared(eye))
     const t=pad.length?pad[(n%3===0?1:0)%pad.length]:towers[0]
     const sign=n%4<2?1:-1
     dest.copy(t.pos)
     if(t.id===4)dest.z+=sign*12
     else dest.x+=sign*(9+n%4*1.5)
     dest.y=ground(dest.x,dest.z)
   }else if(big)dest.set(side*292,131,0)
   else dest.set(-45+125*cos(seed),75+26*cos(seed),49*side)
   const start=ship?fleetBay33(ship,bay,ship.sortie%3):big?portal.clone():portal.clone().add(new V(cos(seed)*34,0,sin(seed)*43))
   if(big)start.y+=9
   const u={kind,pos,start,dest,ground:grounded,yaw:0,pitch:0,roll:0,speed:0,
      attack:0,flash:0,death:0,seed,side,hp:cfg.hp,radius:cfg.r,height:cfg.h,aim:new V(),
      drop:1-progress,cool:big?1.8:1+(n%6)*.52,age:0,guard:false,post:null,
      probe:0,sortie:0,deploy:5.1,source:ship?'bay':'portal',bay,damage:0,shots:0,turn:0,clear:0,city:false,key:n}
   descend(u,0)
   if(big||kind==='fighter'){
     u.hull=makeHull(big)
     alignHull(u)
   }
   units.push(u)
   return u
 }
 function descend(u,dt){
   u.drop=max(0,u.drop-dt/(u.ground?3.2:u.kind==='capital'?4.3:2.2))
   const t=1-u.drop
   u.pos.lerpVectors(u.start,u.dest,1-(1-t)**3)
   u.pos.y=u.dest.y+(u.start.y-u.dest.y)*(1-t**2)
   if(u.source==='bay')u.pos.y+=5*sin(Math.PI*t)
   u.yaw=atan2(u.start.x-u.dest.x,u.start.z-u.dest.z)
   if(u.kind==='capital'){
     // Drop nose first. Ease each turn into its own side of the river.
     const s=t*t*(3-2*t)
     u.pos.x=u.start.x+(u.dest.x-u.start.x)*s
     u.pos.z=34*sin(Math.PI*t)
     u.pos.y=u.dest.y+(u.start.y-u.dest.y)*(1-t)**2*(1+.82*t)
     u.yaw=-u.side*(Math.PI*.5+Math.PI*.5*(1-min(1,t*1.9))**2)
   }
   u.pitch=u.ground?0:(u.kind==='capital'?-1.1*u.drop**2:-.41*u.drop)
 }
 function count(k){
   let n=0
   for(const u of units)if(u.kind===k)n++
   return n
 }
 function reinforce(dt,low){
   capacity=phone?14:low?18:30
   const cap=capacity,batch=low?2:3
   // Two live carriers at a time. Reserve their slots even at saturation.
   const alive=units.reduce((n,u)=>n+Number(u.kind==='capital'&&!!u.hp),0)
   if(alive<2&&age>=launchAt-1e-8){
     if(units.length<cap){
       spawn('capital')
       launchAt=age+(phone?9:6)
     }else{
       const spare=units.find(u=>u.kind!=='capital'&&!u.guard&&u.hp&&!u.attack&&u.pos.distanceToSquared(eye)>100**2)
       if(spare){spare.death=.001;spare.hp=0}
     }
   }
   // Fill vacant guard posts before ordinary waves consume their slots.
   next-=dt
   if(next<=0){
     if(!links)watch(towers[6])
     else{
       for(const t of towers)if(!t.core&&t.hp)airWatch(t,1)
       for(const t of towers)if(!t.core&&t.hp)watch(t)
       airWatch(towers[6],capacity<30?2:3)
     }
   }
   for(const u of units){
     if(!u.hp||u.kind!=='capital'||(u.deploy-=dt)>0)continue
     if(units.length+2>cap-(2-count('capital')))continue
     u.deploy=phone?8.3:low?6.6:5.4
     for(const side of [-1,1]){
        const bike=side===(u.sortie%2?1:-1)&&count('bike')<7
        const crew=u.sortie%2?['spear','archer','blade']:['blade','archer','spear']
        const kind=bike?'bike':crew.find(k=>count(k)<8)
        if(kind)spawn(kind,0,u,side)
     }
     if(!low&&units.length<cap-2&&count('bike')<6)spawn('bike',0,u,u.sortie%2?-1:1)
     u.sortie++
   }
   if(next>0)return
   next=links===0?2.45:3.25
   wave++
   for(let b=0;b<batch;b++){
     if(units.length>=cap-2){
       // Retire remote troops at saturation. Leave close combat uninterrupted.
       const stale=units.find(u=>!u.guard&&u.age>16&&u.hp&&!u.attack&&u.kind!=='capital'&&u.pos.distanceToSquared(eye)>100**2)
       if(stale){stale.death=.001;stale.hp=0;continue}
       break
     }
     let kind=squad[spawned%squad.length]
     if(count(kind)>=(kind==='fighter'?5:kind==='bike'?6:8))kind=['archer','spear','blade','bike','fighter'].find(k=>count(k)<5)
     if(kind)spawn(kind)
   }
 }
 function beam(from,to,width,life){
   if(bolts.length<24)bolts.push({from:from.clone(),to:to.clone(),width,life,time:life})
 }
 function muzzle(u){
   if(u.kind==='capital'){
     return origin.set(0,-2.16,-5.7).applyQuaternion(u.hull.q).add(u.hull.lobes[0].p)
   }
   origin.copy(u.pos).y+=u.ground?1.6:0
   return origin
 }
 function obstacle(o,d,len){
   let h=hooks.wall?.(o,d,len,.075)
   for(const t of towers)if(t.hp&&!t.flight)h=cylinder(o,d,h?.distance??len,t,.075)??h
   return h
 }
 function startAttack(u,cfg){
   const big=u.kind==='capital'
   u.city=big&&(u.shots%3!==2||u.pos.distanceToSquared(eye)>240**2)
   if(u.city){
     const side=u.shots%2?-1:1
     const lot=clamp(Math.round((u.pos.x-52)/104)+(u.shots%3-1),-4,3)
     u.aim.set(52+104*lot,15+u.shots%4*4,side*176)
   }else{
     if(u.pos.distanceToSquared(eye)>cfg.range**2||grace>.78)return
     u.aim.copy(eye)
   }
   muzzle(u)
   const distance=aux.subVectors(u.aim,origin).length()
   aux.normalize()
   const hit=u.city?hooks.wall?.(origin,aux,distance,.09):obstacle(origin,aux,distance)
   if(hit){
     if(u.city)u.aim.copy(hit.point)
     else return
   }
   u.shots++
   u.attack=.001
 }
 function strike(u,cfg){
   const big=u.kind==='capital',close=cfg.range<5
   muzzle(u)
   const d=fwd.subVectors(u.aim,origin).length()
   if(d<.01)return
   fwd.multiplyScalar(1/d)
   const hit=u.city?hooks.wall?.(origin,fwd,d,.075):obstacle(origin,fwd,d)
   const end=hit?.point??u.aim
   if(u.kind==='archer'){
      const duration=clamp(d/127,.07,.87)
      orbs.push({from:origin.clone(),to:end.clone(),dir:fwd.clone(),duration,t:0,blocked:!!hit})
      hooks.cue?.('hostile')
      return
   }
   if(!close)beam(origin,end,big?1.27:.11,big?.44:.16)
   if(u.city){
     if(hooks.crater?.(end,12,fwd))cityHits++
     burst(end,1.3)
   }else if(!hit&&grace<=0&&eye.distanceToSquared(end)<(big?6:close?2.6:1.8)**2){
     const lost=hooks.hurt?.(cfg.impact,fwd)
     damageTaken+=Number(lost)||0
     grace=.46
   }
   if(origin.distanceToSquared(eye)<170**2)hooks.cue?.('hostile')
 }
 function volley(dt){
   for(let i=orbs.length-1;i>=0;i--){
      const orb=orbs[i]
      orb.t+=dt/orb.duration
      if(orb.t<1)continue
      if(grace<=0&&!orb.blocked&&eye.distanceToSquared(orb.to)<2.1**2){
        damageTaken+=Number(hooks.hurt?.(roster.archer.impact,orb.dir))||0
        grace=.46
      }
      orbs.splice(i,1)
   }
 }
 // Core defence: lock a position, not the player. A sidestep or a dash
 // beats the shot. Buildings and bridge piers block acquisition and impact.
 function defend(dt){
   const core=towers[6]
   if(!lock.charge){
      if((lock.cool-=dt)>0)return
      lock.eye.copy(core.pos).y+=core.height*.84
      if(lock.eye.distanceToSquared(eye)>420**2){lock.cool=.25;return}
      const span=aux.subVectors(eye,lock.eye).length()
      if(hooks.wall?.(lock.eye,aux.normalize(),span,.13)){lock.cool=.25;return}
      lock.target.copy(eye)
      lock.charge=.001
      hooks.cue?.('charge')
      return
   }
   lock.charge+=dt/1.26
   if(lock.charge<1)return
   const span=fwd.subVectors(lock.target,lock.eye).length()
   const hit=hooks.wall?.(lock.eye,fwd.normalize(),span,.13)
   beam(lock.eye,hit?.point??lock.target,.73,.27)
   if(!hit&&grace<=0&&eye.distanceToSquared(lock.target)<4.4**2){
      damageTaken+=Number(hooks.hurt?.(14,fwd))||0
      grace=.48
   }
   lock.charge=0;lock.cool=2.9
   hooks.cue?.('hostile')
 }
 function face(u,dx,dz,dt){
   if(dx*dx+dz*dz<.00001)return
   const angle=atan2(-dx,-dz)-u.yaw
   u.yaw+=atan2(sin(angle),cos(angle))*min(1,dt*(u.ground?10:4))
 }
 function march(u,dt,cfg){
   const p=u.pos,near=p.distanceToSquared(eye)<57**2&&abs(eye.y-p.y)<5&&(!u.post||distanceXZ(eye,u.post.pos)<38)
   const aiming=u.kind==='archer'&&(u.attack>0||p.distanceToSquared(eye)<cfg.range**2)
   goal.copy(near?eye:u.dest)
   if(!near)goal.x+=sin(u.age*.54)*4
   // Route around each vertical support and the edge of the river.
   if(abs(goal.z)<74)goal.z=74*Math.sign(u.dest.z)
   const dx=goal.x-p.x,dz=goal.z-p.z,dist=hypot(dx,dz)
   const melee=cfg.range<5
   let speed=near?(dist>(melee?2.15:20)?5.9:0):min(2.1,dist*3)
   if(u.attack>0||dist<.18)speed=0
   if(aiming){
     face(u,eye.x-p.x,eye.z-p.z,dt)
     u.pitch=atan2(eye.y-p.y-1.6,distanceXZ(eye,p))*.68
   }else{face(u,dx,dz,dt);u.pitch=0}
   let x=p.x+speed*dt*dx/max(.01,dist),z=p.z+speed*dt*dz/max(.01,dist)
   for(const t of towers){
     if(!t.hp||t.flight)continue
     const a=x-t.pos.x,b=z-t.pos.z,l=hypot(a,b)
     if(l<t.radius+.77){
       x=t.pos.x+a*(t.radius+.8)/max(.001,l)
       z=t.pos.z+b*(t.radius+.8)/max(.001,l)
       z+=Math.sign(p.z)*dt*speed
     }
   }
   u.clear-=dt
   if(speed>0&&u.clear<=0){
     origin.copy(p).y+=1
     aux.set(x-p.x,0,z-p.z).normalize()
     u.turn=hooks.wall?.(origin,aux,1.36,.41)?.distance<1.36 ? .32 : 0
     u.clear=.18
   }
   if(u.turn>0){
     u.turn-=dt
     x=p.x;z=p.z+Math.sign(p.z)*(abs(p.z)<85?1:-1)*dt*speed*.79
   }
   // Keep the melee ring clear and give soldiers space on crowded landings.
   for(const other of units){
      if(!other.ground||!other.hp||other===u||other.drop>0)continue
      const a=x-other.pos.x,b=z-other.pos.z,sq=a*a+b*b
      if(sq>=1.42**2)continue
      const r=sqrt(sq)
      if(r<.005){x+=dt*(u.key<other.key?-1:1);continue}
      const split=min(.5,dt*4)*(1.42-r)/r
      x+=a*split;z+=b*split
   }
   if(near){
      const a=x-eye.x,b=z-eye.z,r=hypot(a,b)
      if(r<1.26){
        const angle=r>.001?atan2(a,b):u.seed
        x=eye.x+1.26*sin(angle);z=eye.z+1.26*cos(angle)
      }
   }
   if(abs(z)<73)z=Math.sign(u.dest.z)*73
   const y=ground(x,z)
   if(abs(y-p.y)<1.9){
     if(speed>.01&&hooks.block&&age>=(u.walkCheck||0)){
       u.walkCheck=age+.16
       u.obstructed=hooks.block(probe.copy(p).addScaledVector(up,1.15),aux.set(x-p.x,0,z-p.z).normalize(),1.45,.31)
     }
     if(!u.obstructed)p.set(x,y,z)
     else{u.dest.x+=sin(u.seed)*.1;speed=0}
   }
   else speed=0
   u.speed=speed
 }
 function fly(u,dt){
   const big=u.kind==='capital',bike=u.kind==='bike',p=u.pos
   const a=u.seed+age*(big?.109:bike?.65:.39)
   if(big){
      const orbit=(u.age-4.3)*.17
      const x=u.side*(206+86*cos(orbit)),z=u.side*146*sin(orbit)
      goal.set(x,131-91*sin(orbit)**2,z)
   }else{
      const post=u.post,base=post?.flight?.landing??post?.pos
      const seeking=!post
      const cx=base?.x??eye.x,cz=base?.z??eye.z
      const orbit=seeking?(bike?36:68):post.core?(bike?37:58):13+u.slot*7
      const altitude=seeking?eye.y+13:post.core?51+u.slot*8:base.y+post.height*.79+u.slot*16
      const angle=post?.core?age*.32+u.slot*2.39996:a
      goal.set(clamp(cx+cos(angle)*orbit,-806,806),
        clamp(altitude+11*sin(a*.86),bike?12:32,360),clamp(cz+sin(angle)*orbit,-1200,793))
      if(post&&distanceXZ(p,base)>95)goal.y=max(goal.y,198)
      // Cruise over the skyline to follow the player out of the river district.
      if(distanceXZ(p,eye)>160&&seeking)goal.y=max(goal.y,196)
      if(hooks.block&&age>=(u.navAt||0)){
        u.navAt=age+.155
        const direct=aux.subVectors(goal,p),span=direct.length()
        const wall=span>.5&&hooks.block(p,direct.normalize(),min(span,32),bike?1.35:3.1)
        if(wall)u.liftTo=max(p.y+17,wall.point.y+25)
        else u.liftTo=0
      }
      if(u.liftTo){goal.y=max(u.liftTo,goal.y);goal.x=p.x;goal.z=p.z}
      if(abs(goal.x)<44||abs(p.x)<39)goal.y=max(90,goal.y)
   }
   const delta=aux.subVectors(goal,p),len=delta.length()
   u.speed=big?min(31,len*2.35):min(len>152?(bike?97:85):bike?52:47,len*.98)*(u.attack>0?.31:1)
   if(!big){
     face(u,eye.x-p.x,eye.z-p.z,dt)
     u.roll=.23*cos(a)
     u.pitch=.23*clamp((eye.y-p.y)/60,-1,1)
   }else{
     face(u,delta.x,delta.z,dt)
     const dip=clamp(delta.y/max(1,len),-.85,.85)
     u.pitch+=(dip-u.pitch)*min(1,dt*2.7)
     u.roll=sin(u.age*.17)*.085
   }
   p.addScaledVector(delta,dt*u.speed/max(.001,len))
   if(big)return
   // Avoid the core and the span of the bridge, including during dives.
   if(abs(p.z)<118&&abs(p.x)<30&&p.y<80)p.y=min(80,p.y+dt*56)
   if(abs(p.z)<118&&abs(p.x)<22&&p.y<74)p.x=(p.x<0?-1:1)*22
   if(towers[6].hp&&p.y<127&&distanceXZ(towers[6].pos,p)<24){
     const deltaX=p.x-portal.x
     const f=24/max(.01,hypot(deltaX,p.z))
     p.x=portal.x+deltaX*f;p.z*=f
   }
 }
 // Sweep the actual nose and wing joints, including during turns. The
 // fracture point is the world contact, never a preselected building.
 function scrape(u,dt){
   if(!hooks.wall||!hooks.crater||u.drop||abs(u.pos.z)<66||(u.probe-=dt)>0)return
   u.probe=.14
   fwd.set(0,0,-1).applyQuaternion(u.hull.q)
   for(const wing of [0,-1,1]){
     const joint=u.hull.lobes[wing?12:0].p
     origin.set(wing*17,0,2).applyQuaternion(u.hull.q).add(joint)
     const wall=hooks.wall(origin,fwd,wing?6.2:9.5,wing?1.6:3.3)
     if(!wall?.building||wall.moving)continue
     const impact=wall.point.clone().addScaledVector(fwd,wing?1.6:3.3)
     if(hooks.crater(impact,wing?7.2:10.1,fwd)){
       contacts++;cityHits++
       burst(impact,1.14)
       u.probe=.45
       return
     }
   }
 }
 function act(u,dt){
   u.age+=dt
   u.flash=max(0,u.flash-dt*6.4)
   if(u.drop>0){descend(u,dt);return}
   const cfg=roster[u.kind]
   if(u.ground)march(u,dt,cfg)
   else fly(u,dt)
   if(u.attack>0){
     const last=u.attack
     u.attack+=dt/cfg.wind
     if(last<.5&&u.attack>=.5)strike(u,cfg)
     if(u.attack>=1){u.attack=0;u.cool=cfg.delay*(u.guard?.69:1)}
   }else if((u.cool-=dt)<=0){
     u.cool=.27
     startAttack(u,cfg)
   }
 }
 function update(dt,pos){
   if(phase==='idle')return
   const quality=phone?'low':hooks.quality?.()??'high'
   if(phase==='won'){
      art.remains?.(dt)
      fleet.update(dt,units,pos,quality,wrecks.update(dt,units,pos,quality))
      return
   }
   age+=dt;grace=max(0,grace-dt)
   eye.copy(pos).y+=1.1
   for(const t of towers){
      if(t.flight){
        if(arrive(t,dt,portal,ground)){
          hooks.touchdown?.(t.pos,below)
          burst(t.pos,1.35)
          if(eye.distanceToSquared(t.pos)<270**2)hooks.cue?.('unlink')
          watch(t)
        }
        continue
      }
      if(t.elevation&&t.hp){
        if(age>=t.checkAt){
          t.checkAt=age+.24
          t.floor=support(t.pos.x,t.pos.z,t.elevation)-.16
        }
        if(t.pos.y>t.floor+.03){
           t.vy+=dt*20;t.pos.y=max(t.floor,t.pos.y-dt*t.vy)
           if(t.pos.y<=t.floor+.03){burst(t.pos,1);t.vy=0}
        }
      }
      t.flash=max(0,t.flash-dt*4.8)
      if(!t.hp)t.fall+=dt
   }
   for(let i=bolts.length-1;i>=0;i--)if((bolts[i].time-=dt)<=0)bolts.splice(i,1)
   if(live()){
      reinforce(dt,quality==='low'||quality==='medium')
      volley(dt)
      if(!links)defend(dt)
   }
   else{
     const since=closing
     closing+=dt
     if(since<1.86&&closing>=1.86){hooks.cue?.('field');burst(portal,2.4)}
   }
   for(let i=units.length-1;i>=0;i--){
      const u=units[i]
      if(closing>0&&u.hp>0&&closing>=1.86+min(1.34,u.pos.distanceTo(portal)/630)){
         if(u.kind==='capital'){wrecks.kill(u);u.death=1}else u.death=.001
         u.hp=0
         if(u.pos.distanceToSquared(eye)<120**2)burst(u.pos,u.ground?.24:.74)
      }
      if(u.death>0){
        u.death+=dt*1.49
        if(u.death>=1)units.splice(i,1)
      }else if(live())act(u,dt)
   }
   if(closing>=4.22){
      phase='won'
      units.length=0
      if(art.finish)art.finish();else art.reset()
      fleet.update(dt,units,pos,quality,wrecks.update(dt,units,pos,quality))
      hooks.cue?.('link')
   }else{
      fleet.update(dt,units,pos,quality,wrecks.update(dt,units,pos,quality))
      for(const u of units)if(u.hull){
        alignHull(u)
        if(u.kind==='capital'&&live()&&u.hp)scrape(u,dt)
      }
      art.paint(towers,age,closing,links>0,units,bolts,orbs,lock,quality)
   }
   hud?.paint(towers,phase,eye,links,kills,age,portal,units,lock.charge,closing)
 }
 function stats(){
   return {phase,age,wave,links,capacity,phone,armorHits,wrecks:wrecks?.stats(),charge:lock.charge,kills,spawned,giants,drops,contacts,cityHits,damageTaken,
    restored:!!towers[6]?.restored,inbound:towers.filter(t=>t.flight).length,
    guards:towers.map(t=>units.filter(u=>u.hp&&u.post===t).length),
    core:towers[6]?.hp??0,units:units.length,fleet:fleet?.stats(),
    towers:towers.map(t=>({x:t.pos.x,y:t.pos.y,z:t.pos.z,height:t.height,hp:t.hp,stage:t.stage||0,core:t.core}))}
 }
 function reject(p,v){
   if(phase==='idle'||phase==='won'||closing>=1.94)return false
   return deflect(p,v,portal,min(1,.75+age*.39)*(1-(closing/1.94)**3))
 }
 return {start,prepare,reset,update,ray,target,damage,stats,reject,
   get active(){return phase!=='idle'},get closing(){return phase==='closing'},
   get won(){return phase==='won'},get towers(){return towers},get units(){return units},
   dispose(){reset();wrecks?.dispose();wrecks=null;fleet?.dispose();art?.dispose();hud?.dispose();fleet=art=hud=null}}
}
