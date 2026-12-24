import * as T from 'three'
import {gone34,poseCraft} from './fleet33-craft.js'
import {contact34} from './wreck34-shape.js'
import {wreckDust} from './wreck34-dust.js'
const {min,max,sin,cos,abs,exp}=Math
const V=T.Vector3,M=T.Matrix4,Q=T.Quaternion
const up=new V(0,1,0),one=new V(1,1,1)
const skins=[14,13,17,18]
const centers=contact34.map(samples=>new T.Box3().setFromArray(samples).getCenter(new V()).multiplyScalar(.01))
const maxGroups=8

// Each group uses one row of the fleet bone texture. The live model and
// debris draw disjoint sections of the same Blender hull. A body carries
// its exact world pose at release, even if the source actor is recycled.
export function wreck34(scene,hooks={}){
 const ground=hooks.ground||(()=>0)
 const effects=wreckDust(scene,ground)
 const groups=[],render=[]
 let owners=new WeakMap(),clock=0,light=false,eye=null
 const metrics={dropped:0,kills:0,crashes:0,water:0,land:0,wall:0,craters:0}
 const joints=Array.from({length:20},()=>new M())
 const matrix=new M(),pose=new M(),turn=new T.Euler(0,0,0,'YXZ'),spin=new Q()
 const offset=new V(),temp=new V(),start=new V(),n=new V(),where=new V(),dir=new V()
 let impacts=0,lastSound=-10
 function reset(){
   groups.length=render.length=0;owners=new WeakMap()
   for(const k of Object.keys(metrics))metrics[k]=0
   clock=0;lastSound=-10;effects.reset()
 }
 function snapshot(u){
   if(u.matrix34)pose.copy(u.matrix34)
   else pose.makeRotationFromEuler(turn.set(u.pitch||0,u.yaw||0,u.roll||0)).setPosition(u.pos)
   // A single lethal volley may arrive before the first rendered frame.
   if(!u.joints34)poseCraft(joints,{...u,damage:0},clock,0)
 }
 function velocity(u){
   return new V(0,0,-1).transformDirection(pose).multiplyScalar(min(39,u.speed??21))
 }
 function create(u){
   if(groups.length===maxGroups){
     // Old grounded fragments have the lowest priority, never live units.
     let at=groups.findIndex(g=>g.split&&g.bodies.every(b=>b.rest||b.wet))
     if(at<0)at=groups.findIndex(g=>!g.dead)
     groups.splice(max(0,at),1)
   }
   const g={kind:'capital',pos:u.pos.clone(),bodies:[],age:0,fade34:0,heat34:.4,extent34:0,
     matrices34:Array.from({length:20},()=>new M().makeScale(0,0,0)),
     dead:false,split:false,contacts:[],cool:0,trails:0}
   groups.push(g)
   return g
 }
 function piece(g,u,k,loose){
   const bone=(u.joints34||joints)[k]
   if(bone.elements[0]===0&&bone.elements[4]===0&&bone.elements[8]===0)return
   matrix.multiplyMatrices(pose,bone)
   const p=centers[k].clone().applyMatrix4(matrix),q=new Q().setFromRotationMatrix(matrix)
   const sign=k===13||k===15||k===17?-1:1
   const v=velocity(u),omega=new V()
   if(loose){
     v.multiplyScalar(.81)
     v.add(temp.set(sign*(8+k%3),8+k%5,4).applyQuaternion(q))
     omega.set(.64+sin(k),sign*.91,sign*1.73)
     metrics.dropped++
     effects.flare(p,1.8)
   }
   g.bodies.push({k,p,v,q,omega,loose,age:0,rest:false,wet:false,hits:0,probe:0,collisions:0,
     off:p.clone().sub(g.pos),orientation:q.clone(),radius:k>=15?3:k>=12?2.45:5.7})
 }
 function check(u,dead){
   if(!dead&&!gone34(u,14))return
   let state=owners.get(u)
   if(!state){state={mask:0};owners.set(u,state)}
   if(state.dead)return
   let armor
   for(const k of skins)if((dead||gone34(u,k))&&!(state.mask&(1<<k))){
     if(!armor){
       snapshot(u)
       armor=state.armor
       if(!armor||!groups.includes(armor)||armor.fade34>0)state.armor=armor=create(u)
       armor.cool=0;armor.age=0
     }
     piece(armor,u,k,true)
     state.mask|=1<<k
   }
   if(!dead)return
   state.dead=true;metrics.kills++
   snapshot(u)
   const g=create(u)
   g.dead=true
   g.v=velocity(u);g.v.y=min(g.v.y,-.5)
   g.base=g.pos.clone()
   g.sign=(u.side||1)<0?-1:1
   g.tumble=new Q()
   g.heading=new Q().setFromRotationMatrix(pose)
   for(let k=0;k<=16;k++)if(!(state.mask&(1<<k)))piece(g,u,k,false)
 }
 function kill(u){if(u.kind==='capital')check(u,true)}
 function allowed(g,p,r){
   if(g.contacts.length>=6||impacts>=2)return false
   for(const v of g.contacts)if(v.distanceToSquared(p)<r*r)return false
   g.contacts.push(p.clone());impacts++;return true
 }
 function noise(p,size,water){
   if(clock-lastSound<.23||eye?.distanceToSquared(p)>390*390)return
   lastSound=clock
   if(water)scene.userData.onBridgeImpact?.(p,size,true)
   else hooks.impact?.(p,size)
 }
 function split(g){
   if(g.split)return
   g.split=true;metrics.crashes++
   for(const part of g.bodies){
     const {k,p,v,omega}=part
     v.copy(g.v).multiplyScalar(.43)
     v.x+=sin(k*5.79)*5.7;v.z+=cos(k*3.84)*4.6
     v.y+=6+sin(k*2)*4
     if(k>=15)v.x+=(k===15?-1:1)*9
     omega.set(sin(k*3)*1.34+.42,cos(k*2.4)*.69,(k%2?1:-1)*1.26)
     effects.flare(p,k<12?2.4:1.75)
   }
 }
 // Minimum support point in the current orientation, not a bounding
 // sphere. This keeps the wing tips and curved helmet flush with the road.
 function support(b){
   const a=contact34[b.k],center=centers[b.k]
   n.set(0,1,0).applyQuaternion(spin.copy(b.q).conjugate())
   let index=0,low=Infinity
   for(let i=0;i<a.length;i+=3){
     const y=a[i]*n.x+a[i+1]*n.y+a[i+2]*n.z
     if(y<low){low=y;index=i}
   }
   offset.fromArray(a,index).multiplyScalar(.01).sub(center).applyQuaternion(b.q)
   return where.copy(b.p).add(offset)
 }
 function crash(g,b,contact,wet){
   if(!g.split&&g.dead)split(g)
   if(wet){
     metrics.water++;b.wet=true;b.v.multiplyScalar(.36)
     b.v.y=min(-8,b.v.y);b.omega.multiplyScalar(.38)
     effects.splash(contact,b.loose?4.7:8.8)
     noise(contact,b.loose?4:9,true)
     return
   }
   metrics.land++
   const size=b.loose?3.5:8.3
   if(allowed(g,contact,size)){
     if(hooks.crater?.(contact,size,dir.set(0,-1,0),'wreck'))metrics.craters++
     hooks.boom?.(contact,up,b.loose?.7:1.5)
     noise(contact,size,false)
   }
   effects.scar(contact,size)
 }
 function rotate(b,dt){
   const speed=b.omega.length()
   if(speed>.0001)b.q.premultiply(spin.setFromAxisAngle(temp.copy(b.omega).multiplyScalar(1/speed),dt*speed)).normalize()
 }
 function advance(g,b,dt,attached){
   b.age+=dt
   if(b.rest){
     const floor=ground(b.p.x,b.p.z)
     if(abs(floor-b.floor)>.7){b.rest=false;b.hits=0}
     else return
   }
   if(!attached){
     b.v.y-=dt*(b.wet?5:21)
     b.v.multiplyScalar(exp(-(b.wet?.65:.115)*dt))
     b.p.addScaledVector(b.v,dt)
     rotate(b,dt)
   }
   if(b.wet){
     if(b.p.y<b.surface-16||b.age>21)b.finished=true
     return
   }
   const {k,p,v}=b
   // Budget one swept hull contact each for the nose, keel and stern.
   // Hit locations are reported to the same destruction pipeline as flight.
   if(hooks.wall&&b.collisions<2&&(b.loose||k===0||k===5||k===10)&&
      (b.probe-=dt)<=0&&p.y>2&&g.contacts.length<6){
     const interval=light?.19:.115;b.probe=interval
     dir.copy(attached?g.v:v)
     const distance=dir.length()*interval+b.radius
     if(dir.y< -1){
       dir.normalize();start.copy(p)
       const h=hooks.wall(start,dir,distance,.38)
       if(h?.point&&!h.ground&&!h.moving&&h.point.y>ground(h.point.x,h.point.z)+.75&&allowed(g,h.point,b.radius*1.9)){
         metrics.wall++;b.collisions++
         if(hooks.crater?.(h.point,b.loose?4.1:10,dir,'wreck'))metrics.craters++
         hooks.boom?.(h.point,h.normal||up,b.loose?.7:1.7)
         noise(h.point,b.loose?4:10,false)
         if(attached)split(g)
         if(h.normal)v.addScaledVector(h.normal,4.2)
       }
     }
   }
   const foot=support(b),x=foot.x,z=foot.z
   const floor=ground(x,z),wet=ground.isWater?.(x,z)??(floor<=-5)
   const y=wet?(scene.userData.flood?.level??floor):floor
   if(foot.y>y+.001)return
   foot.y=y;b.surface=y
   if(wet||!b.hits)crash(g,b,foot,wet)
   if(wet)return
   b.hits++
   p.y=ground(x,z)-offset.y+.006
   const speed=abs(v.y)
   v.x*=.57;v.z*=.57;v.y=speed*.22
   b.omega.multiplyScalar(.46)
   if(speed<2.8||b.hits>3){
     b.rest=true;b.floor=ground(p.x,p.z);b.settled=clock
     v.setScalar(0)
   }
 }
 function updateGroup(g,dt){
   g.age+=dt;g.trails-=dt
   const attached=g.dead&&!g.split
   if(attached){
     // Retain forward momentum. The broken craft banks and dives as a
     // single full-size hull until its first external contact.
     g.v.y-=18.8*dt;g.v.multiplyScalar(exp(-.079*dt));g.base.addScaledVector(g.v,dt)
     const t=g.age,bank=g.sign*(.44*t+.19*sin(2.4*t))
     g.tumble.copy(g.heading).multiply(spin.setFromEuler(turn.set(-.68*(1-exp(-t*.64)),0,bank)))
       .multiply(spin.copy(g.heading).invert())
     for(const b of g.bodies){
       b.p.copy(b.off).applyQuaternion(g.tumble).add(g.base)
       b.q.copy(g.tumble).multiply(b.orientation)
     }
     if(g.trails<=0){
       g.trails=light?.16:.072
       for(const k of (light?[5]:[2,6,9]))effects.smoke(g.bodies[k].p,3.8)
     }
   }
   let active=0,finished=0
   for(const b of g.bodies){
     if(!b.finished)advance(g,b,dt,attached)
     if(b.finished)finished++
     else if(!b.rest)active++
   }
   if(finished===g.bodies.length)return false
   if(!active)g.cool+=dt
   else g.cool=0
   if(g.cool>0&&g.dead){
     if(g.trails<=0&&g.cool<5){
       g.trails=light?.35:.17
       const b=g.bodies[Math.floor(clock*7)%g.bodies.length]
       if(b.rest)effects.smoke(b.p,2.1)
     }
   }
   const lifetime=g.dead?(light?6:11):(light?4:7)
   g.fade34=T.MathUtils.smoothstep(g.cool,lifetime-1.6,lifetime)
   g.heat34=.25*exp(-g.age*.91)
   return g.fade34<1&&g.age<38
 }
 function stage(g){
   g.pos.setScalar(0)
   let count=0
   for(const b of g.bodies)if(!b.finished){g.pos.add(b.p);count++}
   g.pos.multiplyScalar(1/max(1,count));g.extent34=0
   for(const b of g.bodies){
     const m=g.matrices34[b.k]
     if(b.finished){m.makeScale(0,0,0);continue}
     offset.copy(centers[b.k]).applyQuaternion(b.q)
     m.compose(temp.copy(b.p).sub(offset).sub(g.pos),b.q,one)
     g.extent34=max(g.extent34,b.p.distanceTo(g.pos))
   }
   render.push(g)
 }
 function update(dt,units,viewer,quality='ultra'){
   light=quality==='low'||quality==='medium'
   eye=viewer;impacts=0;render.length=0
   effects.light=light
   for(const u of units)if(u.kind==='capital'&&u.hp!==0&&!(u.death>0))check(u,false)
   let time=dt
   while(time>0){
     const h=min(time,1/48);time-=h;clock+=h
     for(let i=groups.length-1;i>=0;i--)if(!updateGroup(groups[i],h))groups.splice(i,1)
   }
   for(const g of groups)stage(g)
   effects.update(dt)
   return render
 }
 function stats(){
   let falling=0,resting=0,sinking=0
   for(const g of groups)for(const b of g.bodies){
     if(b.finished)continue
     if(b.rest)resting++
     else if(b.wet)sinking++
     else falling++
   }
   return {...metrics,groups:groups.length,falling,resting,sinking,effects:effects.count()}
 }
 return {update,reset,kill,stats,dispose(){reset();effects.dispose()}}
}
