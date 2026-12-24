import {DECK_Y} from './altitude36.js'
import * as T from 'three'
import {carrier34} from './carrier34.js'
import {makeMeridian} from './carrier33model.js'
const V=T.Vector3,home=new V(-364,DECK_Y,-242),down=new V(0,-1,0)
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const axes=['x','y','z']

// Rays are in ship space. Return the centre of the swept sphere, as for
// the game's city contact solver. Ignore inside-out and tangential contacts.
function boxHit(o,d,b,r,max,n){
  let near=-Infinity,far=max,axis,side
  for(const key of axes){
    const lo=b.min[key]-r-o[key],hi=b.max[key]+r-o[key],v=d[key]
    if(Math.abs(v)<1e-8){
      if(lo>0||hi<0)return Infinity
      continue
    }
    const start=(v>0?lo:hi)/v
    if(start>near){near=start;axis=key;side=v>0?-1:1}
    far=Math.min(far,(v>0?hi:lo)/v)
    if(near>far)return Infinity
  }
  if(near<-.00001)return Infinity
  n.set(0,0,0)[axis]=side
  return Math.max(0,near)
}
// Separate volumes for the intake lip, rotating blade disk and hub.
function fanHit(o,d,f,r,max,n){
  const x=o.x-f.x,z=o.z-f.z,a=d.x*d.x+d.z*d.z,b=x*d.x+z*d.z,c=x*x+z*z
  let best=Infinity
  function cylinder(inner,outer,lo,hi){
    inner=Math.max(0,inner-r);outer+=r;lo-=r;hi+=r
    if(Math.abs(d.y)>1e-8){
      const t=((d.y>0?lo:hi)-o.y)/d.y
      if(t>=0&&t<=max&&t<best){
        const len=t*(a*t+2*b)+c
        if(len>=inner*inner&&len<=outer*outer){
          best=t;n.set(0,d.y>0?-1:1,0)
        }
      }
    }
    if(a<1e-8)return
    for(let i=0;i<(inner>0?2:1);i++){
      const radius=i?inner:outer,det=b*b-a*(c-radius*radius)
      if(det<0)continue
      const t=(-b+(i?1:-1)*Math.sqrt(det))/a
      if(t<0||t>max||t>=best)continue
      const y=o.y+t*d.y
      if(y<lo||y>hi)continue
      best=t
      n.set(x+t*d.x,0,z+t*d.z).multiplyScalar((i?-1:1)/radius)
    }
  }
  cylinder(24.6,33,-10,1.56)
  cylinder(0,24.6,-4,-1.7)
  cylinder(0,4.35,-7.8,1.6)
  return best
}
function volumeDistance(p,b){
  const x=Math.max(0,b.min.x-p.x,p.x-b.max.x)
  const y=Math.max(0,b.min.y-p.y,p.y-b.max.y)
  const z=Math.max(0,b.min.z-p.z,p.z-b.max.z)
  return Math.sqrt(x*x+y*y+z*z)
}
export function carrier33(scene,hooks={}){
  const root=new T.Group()
  root.name='Meridian'
  scene.add(root)
  const {fans,panels,colliders,refresh,lod,fragment,setRotors}=makeMeridian(root)
  const parts=[...panels,...fans]
  const inverse=new T.Quaternion(),origin=new V(),direction=new V(),candidate=new V(),normal=new V()
  const local=p=>p.clone().sub(root.position).applyQuaternion(inverse)
  const world=p=>p.clone().applyQuaternion(root.quaternion).add(root.position)
  const ground=(x,z)=>hooks.ground?.(x,z)??0
  let falling,wrecked,activeFans,remaining,clock,shake,fallSpeed,pitchVel,rollVel,pitchLoss,rollLoss
  let emergencyTime,nextSpark,nextRotor=0
  const broken=carrier34(scene,root,parts,colliders,home,hooks,fragment,ground,boxHit,fanHit)
  function overFan(x,z){
    for(const f of fans)if(f.hp&&(x-f.x)**2+(z-f.z)**2<33.45**2)return true
    return false
  }
  function hover(p,v){
    if(wrecked||falling||p.distanceToSquared(root.position)>165**2)return false
    const l=origin.subVectors(p,root.position).applyQuaternion(inverse)
    if(l.y< -2.35||l.y>3.25||!overFan(l.x,l.z))return false
    normal.set(0,1,0).applyQuaternion(root.quaternion)
    p.addScaledVector(normal,3.25-l.y)
    v.addScaledVector(normal,-Math.min(0,v.dot(normal)))
    return true
  }
  function deckAt(x,z){
    if(falling||wrecked||overFan(x,z))return false
    for(const p of panels)if(p.hp&&Math.abs(x-p.x)<=p.w/2&&Math.abs(z-p.z)<=p.d/2)return true
    return false
  }
  function ray(o,d,limit=Infinity,r=0){
    if(wrecked||d.lengthSq()<1e-14)return null
    const l=origin.subVectors(o,root.position)
    const t=clamp(-l.dot(d),0,limit)
    if(l.lengthSq()+t*(t+2*l.dot(d))>(165+r)**2)return null
    l.applyQuaternion(inverse)
    direction.copy(d).applyQuaternion(inverse)
    let best=limit,found=null
    for(const b of colliders){
      if(!b.part.hp)continue
      if(best<12&&(l.x<b.min.x-best-r||l.x>b.max.x+best+r||
        l.z<b.min.z-best-r||l.z>b.max.z+best+r||l.y<b.min.y-best-r||l.y>b.max.y+best+r))continue
      const hit=boxHit(l,direction,b,r,best,candidate)
      if(hit!==Infinity&&hit<=best){found=b.part;best=hit;normal.copy(candidate)}
    }
    for(const f of fans){
      if(!f.hp)continue
      if(Math.abs(l.x-f.x)>33+best+r||Math.abs(l.z-f.z)>33+best+r)continue
      const hit=fanHit(l,direction,f,r,best,candidate)
      if(hit!==Infinity&&hit<=best){found=f;best=hit;normal.copy(candidate)}
    }
    if(!found)return null
    return {carrier:true,distance:best,point:o.clone().addScaledVector(d,best),
      normal:normal.clone().applyQuaternion(root.quaternion),
      fan:found.duct?fans.indexOf(found):-1,panel:found.duct?-1:panels.indexOf(found)}
  }
  function drop(p,dir){
    broken.release([p],fallSpeed,dir)
  }
  // A fan has a secondary attachment to the forward/aft nacelle jaw.
  // When shots sever a whole arm, its disconnected pieces must fall too.
  const neighbors=new Map(parts.map(p=>[p,[]]))
  for(const a of panels)for(const b of parts){
    if(a===b)continue
    if(b.duct){
      if(a.x*b.x<=0||!(Math.abs(a.x)===92||Math.abs(a.x)===56&&a.z*b.z>0))continue
      neighbors.get(b).push(a)
    }else{
      const dx=Math.abs(a.x-b.x)-(a.w+b.w)/2,dz=Math.abs(a.z-b.z)-(a.d+b.d)/2
      if(dx>0||dz>0||dx===0&&dz===0)continue
    }
    neighbors.get(a).push(b)
  }
  function sever(dir){
    const unvisited=new Set(parts.filter(p=>p.hp))
    let body=[]
    for(const start of unvisited){
      const island=[start]
      unvisited.delete(start)
      for(const p of island)for(const n of neighbors.get(p))if(unvisited.delete(n))island.push(n)
      if(body.length<island.length)body=island
    }
    for(const p of parts)if(p.hp&&!body.includes(p)){
      p.hp=0;refresh(p);drop(p,dir)
    }
  }
  function rebalance(){
    const before=activeFans
    activeFans=remaining=rollLoss=pitchLoss=0
    for(const p of panels)if(p.hp)remaining++
    for(const f of fans){
      if(f.hp)activeFans++
      else {rollLoss-=Math.sign(f.x);pitchLoss+=Math.sign(f.z)}
    }
    if(falling)return
    const diagonal=activeFans===2&&!rollLoss&&!pitchLoss
    falling=activeFans<2||activeFans===2&&!diagonal||remaining<=6
    if(falling||activeFans!==before){
      shake=1
      emergencyTime=0
      rollVel+=rollLoss*.24
      pitchVel+=pitchLoss*.22
      hooks.notify?.(falling?'Meridian   /   Evacuate deck':diagonal?
        'Meridian   /   Emergency lift':'Meridian   /   Thrust redistributed',2.45)
    }
  }
  function damage(point,radius,dir){
    if(wrecked||!(radius>0)||point.distanceToSquared(root.position)>(165+radius)**2)return 0
    const v=local(point)
    for(const p of panels)p.dist=Infinity
    for(const b of colliders)if(b.part.hp)b.part.dist=Math.min(b.part.dist,volumeDistance(v,b))
    for(const f of fans){
      const h=Math.hypot(v.x-f.x,v.z-f.z)
      f.dist=Math.hypot(Math.max(0,h-33),Math.max(0,v.y-1.6,-10-v.y))
    }
    let count=0,lost=false
    for(const p of parts){
      if(!p.hp||p.dist>=radius)continue
      const proximity=1-p.dist/radius
      const amount=(radius*3.4+1)*proximity*proximity
      if(amount<.1)continue
      p.hp=Math.max(0,p.hp-amount)
      count++
      if(!p.hp){drop(p,dir);lost=true}
      refresh(p)
    }
    if(lost){if(!falling)sever(dir);rebalance()}
    if(count&&clock>=nextSpark){
      hooks.spark?.(point.clone(),lost?2.45:clamp(radius*.17,.5,1.48))
      nextSpark=clock+.17
    }
    return count
  }
  function crash(){
    wrecked=true;falling=false;root.visible=false
    broken.split(fallSpeed,neighbors)
    for(const part of parts)part.hp=0
    remaining=activeFans=0
    hooks.notify?.('Meridian   /   Lost',2.4)
  }
  function flight(dt){
    emergencyTime+=dt
    shake*=Math.exp(-dt*1.14)
    const diag=activeFans===2&&!falling
    const t=emergencyTime
    let pitch=0,roll=0
    if(falling){
      fallSpeed+=dt*14
      root.position.y-=fallSpeed*dt
      pitch=clamp(pitchLoss||.2,-1,1)*.52
      roll=clamp(rollLoss,-1,1)*.58
    }else if(diag){
      const sign=fans[0].hp?1:-1
      // Oscillate about the axis joining the two surviving motors.
      roll=.078*Math.sin(t*1.7)+.031*Math.sin(t*2.9)
      pitch=sign*roll*1.55
      root.position.y+=((home.y-11+2.6*Math.sin(t*1.53))-root.position.y)*(1-Math.exp(-dt*1.26))
    }else if(activeFans===3){
      roll=rollLoss*(.039+.11*shake)
      pitch=pitchLoss*(.04+.103*shake)
      root.position.y+=((home.y-2-5*shake)-root.position.y)*(1-Math.exp(-dt*2.5))
    }
    const e=root.rotation
    const stiffness=falling?2:13,damp=falling?2.4:5
    rollVel+=(stiffness*(roll-e.z)-damp*rollVel)*dt
    pitchVel+=(stiffness*(pitch-e.x)-damp*pitchVel)*dt
    e.set(e.x+pitchVel*dt,0,e.z+rollVel*dt)
    inverse.copy(root.quaternion).invert()
    if(!falling)return
    if(broken.shipContact(fallSpeed,dt)||root.position.y<=ground(root.position.x,root.position.z)+1)crash()
  }
  function update(dt,pos,standing=false){
    clock+=dt
    broken.update(dt)
    if(wrecked)return
    const nearby=!pos||root.position.distanceToSquared(pos)<430**2
    lod(nearby)
    // Keep the physics clock exact. Only distant visual transforms run at 24 Hz.
    const drawRotors=nearby||clock>=nextRotor
    if(drawRotors)nextRotor=clock+1/24
    if(activeFans!==4||falling){
      let boot=null
      if(standing&&pos&&pos.distanceToSquared(root.position)<160**2&&!falling){
        const foot=local(pos)
        if(Math.abs(foot.y)<.064&&deckAt(foot.x,foot.z))boot=foot
        else if(ray(pos.clone().addScaledVector(down,-.08),down,.16)?.normal.y>.7)boot=foot
      }
      for(let left=dt;left>0&&!wrecked;left-=1/60)flight(Math.min(left,1/60))
      if(boot)pos.copy(world(boot))
    }
    for(let i=0;i<4;i++){
      const f=fans[i]
      if(!f.hp)continue
      const rate=(falling?2.6:activeFans===4?4.1:activeFans===3?5.25:6.14)*(.5+.5*f.hp/f.maxHp)
      f.speed+=(rate-f.speed)*(1-Math.exp(-dt*3))
      f.spin.rotation.y+=(i===0||i===3?1:-1)*f.speed*dt
    }
    if(drawRotors)setRotors()
  }
  function reset(){
    broken.reset()
    falling=wrecked=false
    nextRotor=clock=shake=fallSpeed=pitchVel=rollVel=pitchLoss=rollLoss=emergencyTime=nextSpark=0
    activeFans=4;remaining=panels.length
    root.position.copy(home)
    root.rotation.set(0,0,0)
    root.visible=true
    inverse.identity()
    for(const p of parts){
      if(p.hp!==p.maxHp){p.hp=p.maxHp;refresh(p)}
      if(p.duct){p.spin.rotation.y=0;p.speed=4.1}
    }
    lod(true)
    root.updateMatrixWorld(true)
  }
  function stats(){
    const state=p=>({point:world(p.point).toArray(),hp:p.hp,maxHp:p.maxHp,active:p.hp>0,...(p.duct?{speed:p.speed}:{})})
    return {position:root.position.toArray(),pitch:root.rotation.x,roll:root.rotation.z,falling,wrecked,
      activeFans,sections:panels.length,remaining,...broken.stats(),fans:fans.map(state),panels:panels.map(state)}
  }
  reset()
  return {root,ray,rubbleRay:broken.rubbleRay,damage,update,reset,stats,hover,deckAt,world,local,get falling(){return falling},get wrecked(){return wrecked}}
}
