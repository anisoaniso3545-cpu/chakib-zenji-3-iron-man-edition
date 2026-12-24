import * as T from 'three'
import { deckActor, pose } from './deck33-actors.js'

const V=T.Vector3, {abs, sin, cos, min, max, hypot, atan2}=Math
const clip=(x,r)=>min(r,max(-r,x))
// All waypoints are on the clear central apron. Include both flanks so
// that destroying one or two entire sections doesn't prevent a visit.
const crewSpots=[[-9,6],[12,-6],[-24,-15],[27,14],[1,28],[-4,-31]]
const entries=[[-10,-9],[11,-12],[4,21],[-24,14],[24,-22]]
const roster=[...entries.map((_,i)=>i<3?'raider':'robot'),...crewSpots.map(()=>'crew')]

export function deck33(scene,carrier,hooks={}) {
  const people=new T.Group()
  people.name='Meridian · flight deck'
  people.visible=false
  carrier.root.add(people)
  const actors=[],foes=[]
  const matrix=new T.Object3D(), tint=new T.Color(), target=new V(), delta=new V()
  let shadows, markers, bars, shots
  let fresh=true, visited=false, cleared=false, lost=false, active=false, time=0, cheer=0

  function batch(g,n,opacity=1) {
    const b=new T.InstancedMesh(g,new T.MeshBasicMaterial({
      transparent:opacity!==1, opacity, depthWrite:opacity===1, toneMapped:false
    }),n)
    b.setColorAt(0,tint)
    b.count=0
    b.frustumCulled=false
    b.instanceMatrix.setUsage(T.DynamicDrawUsage)
    people.add(b)
    return b
  }
  function batches() {
    shadows=batch(new T.CircleGeometry(1,14).rotateX(-Math.PI/2),roster.length,.36)
    markers=batch(new T.ConeGeometry(.19,.27,4).rotateX(Math.PI),entries.length)
    bars=batch(new T.BoxGeometry(1,1,1),entries.length*2)
    shots=batch(new T.BoxGeometry(1,1,1),entries.length,.89)
  }
  function prepare(n) {
    if(!actors.length){people.removeFromParent();batches()}
    while(actors.length<n) {
      const id=actors.length, type=roster[id]
      const a=deckActor(type,id)
      people.add(a.root)
      a.home=new V()
      a.lock=new V()
      a.beam=new V()
      a.origin=new V()
      a.shove=new V()
      a.maxHp=a.robot?132:65
      actors.push(a)
      if(!a.crew)foes.push(a)
    }

  }
  function resetActors() {
    for(const a of actors) {
      a.root.visible=a.crew
      a.hp=0
      a.collapse=a.stun=a.charge=a.strike=a.brace=a.speed=a.gait=a.crouch=a.flash=0
      a.shove.set(0,0,0)
      a.phase=a.id*1.72
      a.root.rotation.set(0,0,0)
      a.body.rotation.set(0,0,0)
      a.body.position.y=0
      a.body.material.emissive.set(0)
      if(a.crew)spawn(a,crewSpots[a.id-entries.length])
    }
  }
  function spawn(a,[x,z]) {
    // Prefer the nominated point. Redirect arrivals to other intact
    // sections when a deck tile was already missing on approach.
    for(let i=0;i<16;i++) {
      const u=i?((i-1)%5-2)*22+sin(a.phase)*5:x
      const v=i?(Math.floor((i-1)/5)-1)*33+cos(a.phase)*6:z
      if(!carrier.deckAt(u,v))continue
      a.home.set(u,0,v)
      a.p.copy(a.home)
      if(!a.crew)a.p.y=9+a.id*2.7
      a.root.rotation.y=atan2(-u,-v)
      a.hp=a.maxHp
      a.cooldown=.64+.32*a.id
      a.root.visible=true
      return
    }
    a.root.visible=false
  }
  function reset() {
    hide()
    visited=cleared=lost=false
    time=cheer=0
    fresh=true
    for(const a of actors)a.hp=0
  }
  function hide() {
    active=people.visible=false
    people.removeFromParent()
    for(const a of foes)a.charge=a.flash=0
  }
  function finish() {
    if(!visited||cleared||lost||foes.some(a=>a.hp>0))return
    cleared=true
    active=false
    cheer=4
    hooks.notify?.('Meridian secure · deck cleared',3)
  }
  function drop(a) {
    a.hp=a.charge=a.flash=0
    a.collapse=.001
  }
  function free(x,z) {
    return abs(x)<=48&&abs(z)<=45&&carrier.deckAt(x,z)
  }

  // Local avoidance and a short support check on each attempted step.
  // Never extrapolate across a hole, even on a tilted or moving deck.
  function move(a,x,z,speed,dt,player) {
    const p=a.p
    let dx=x-p.x,dz=z-p.z
    const dist=hypot(dx,dz), advance=min(dist,speed*dt)
    if(dist>.03) {
      dx*=advance/dist
      dz*=advance/dist
    } else dx=dz=0
    function avoid(q,reach) {
      const u=p.x-q.x,v=p.z-q.z,d2=u*u+v*v
      if(d2>=reach*reach)return
      const d=Math.sqrt(d2)
      const push=min(6*dt,reach-d)
      dx+=push*(d>.001?u/d:1)
      dz+=push*(d>.001?v/d:0)
    }
    if(abs(player.y)<2.2)avoid(player,1.15)
    for(const b of actors)if(b!==a&&b.hp&&b.p.y===0)avoid(b.p,1.42)
    if(!free(p.x+dx,p.z+dz)) {
      if(free(p.x+dx,p.z))dz=0
      else if(free(p.x,p.z+dz))dx=0
      else dx=dz=0
    }
    p.x+=dx
    p.z+=dz
    a.speed=hypot(dx,dz)/max(.001,dt)
    if(a.crew&&a.speed>.15)turn(a,dx,dz,dt)
  }
  function turn(a,x,z,dt) {
    const diff=atan2(x,z)-a.root.rotation.y
    a.root.rotation.y+=atan2(sin(diff),cos(diff))*(1-Math.exp(-11*dt))
  }
  function crew(a,dt,player) {
    const {x,z}=a.home
    if(active) {
      move(a,x<0?-44:44,z<0?-38:38,5.9,dt,player)
    } else if(cheer>0) {
      turn(a,player.x-a.p.x,player.z-a.p.z,dt)
    } else {
      move(a,x+sin(time*.36+a.id)*4,z+cos(time*.36+a.id)*3,1.26,dt,player)
    }
  }
  function attack(a,player) {
    const start=a.origin.copy(a.p)
    start.y+=1.36*a.height
    const facing=a.root.rotation.y
    start.x+=sin(facing)*.63*a.height
    start.z+=cos(facing)*.63*a.height
    const origin=carrier.world(start)
    const dir=carrier.world(a.lock).sub(origin)
    const range=dir.length()
    dir.normalize()
    a.cooldown=a.robot?2.16:1.75+a.id*.15
    a.strike=.25
    if(hooks.dead?.()||carrier.ray?.(origin,dir,range))return
    const dodged=target.distanceTo(a.lock)>1.65
    if(a.melee) {
      if(dodged||a.p.distanceTo(player)>2.58)return
    } else {
      a.flash=.115
      a.beam.copy(a.lock)
      hooks.spark?.(origin,0xff9632)
      hooks.sound?.('hostile')
      // Aim is locked before the strike, so dodging during the wind-up works.
      if(dodged)return
    }
    hooks.hurt?.(a.robot?7:a.melee?5:3,origin,dir)
  }
  function guard(a,dt,player) {
    const dx=player.x-a.p.x, dz=player.z-a.p.z
    const dist=hypot(dx,dz)
    turn(a,dx,dz,dt)
    if(a.stun>0)return
    if(a.charge>0) {
      a.charge=max(0,a.charge-dt)
      if(!a.charge)attack(a,player)
      return
    }
    a.cooldown-=dt
    const held=a.robot?13:1.53
    if(dist>held) {
      const offset=a.robot?sin(time*1.7+a.id)*5:0
      move(a,clip(player.x+offset,47),clip(player.z,44),a.robot?3.9:6.25,dt,player)
    } else move(a,a.p.x,a.p.z,0,dt,player)
    const close=dist<2.1&&abs(player.y)<1.9
    if(a.cooldown>0||dist>89)return
    if(!a.robot&&!close&&player.y<2&&a.speed>2&&a.cooldown>-4)return
    a.melee=!a.robot&&close
    a.charge=.58
    a.lock.copy(target)
  }
  function instance(batch,color,x,y,z,w,h,d,yaw=0) {
    matrix.position.set(x,y,z)
    matrix.scale.set(w,h,d)
    matrix.rotation.set(0,yaw,0)
    matrix.updateMatrix()
    batch.setMatrixAt(batch.count,matrix.matrix)
    batch.setColorAt(batch.count++,tint.setHex(color))
  }
  function indicators(a,player) {
    const {x,y,z}=a.p
    if(y<.3)instance(shadows,0x101825,x,.026,z,.45*a.height,1,.34*a.height)
    if(a.crew||!active)return
    const top=y+1.86*a.height+.51
    const color=a.charge>0?0xffbe40:0xff4631
    instance(markers,color,x,top+.06*sin(time*6+a.id),z,1,1,1,time*2)
    const yaw=atan2(player.x-x,player.z-z)
    const w=a.hp/a.maxHp
    instance(bars,0x190f1a,x,top+.24,z,1.02,.087,.033,yaw)
    instance(bars,color,x,top+.24,z,w,.049,.05,yaw)
    if(a.flash<=0)return
    matrix.position.lerpVectors(a.beam,a.origin,.5)
    delta.subVectors(a.beam,a.origin)
    matrix.scale.set(.073,.073,delta.length())
    matrix.quaternion.setFromUnitVectors(Z,delta.normalize())
    matrix.updateMatrix()
    shots.setMatrixAt(shots.count,matrix.matrix)
    shots.setColorAt(shots.count++,tint.setRGB(6,1.56,.36))
  }
  const Z=new V(0,0,1)
  function update(dt,pos) {
    if(lost)return
    if(carrier.falling||carrier.wrecked) {
      lost=true
      hide()
      for(const a of actors)a.hp=0
      return
    }
    const dist2=pos.distanceToSquared(carrier.root.position)
    // Spread first-use skin binding over approach frames. No deck
    // skeletons are attached to the city scene graph while out of range.
    if(dist2>185*185) {
      if(dist2<229*229&&actors.length<roster.length)prepare(actors.length+1)
      if(people.visible)hide()
      return
    }
    const player=carrier.local(pos)
    if(player.y<-.9||player.y>110) {
      if(people.visible)hide()
      return
    }
    if(actors.length<roster.length)prepare(roster.length)
    if(fresh){resetActors();fresh=false}
    if(!people.parent)carrier.root.add(people)
    people.visible=true
    time+=dt
    cheer=max(0,cheer-dt)
    target.copy(player)
    target.y+=1
    const ready=!hooks.dead?.()
    if(ready&&!visited&&player.y>=-.36&&player.y<10&&carrier.deckAt(player.x,player.z)) {
      visited=true
      for(let i=0;i<foes.length;i++)spawn(foes[i],entries[i])
      if(!foes.some(a=>a.hp)){lost=true;hide();return}
      hooks.notify?.('Meridian under attack · repel boarders',3)
    }
    active=visited&&!cleared&&ready&&player.y>=-.36&&player.y<55&&abs(player.x)<122&&abs(player.z)<93
    markers.count=shadows.count=bars.count=shots.count=0
    for(const a of actors) {
      if(!a.root.visible)continue
      a.stun=max(0,a.stun-dt)
      a.strike=max(0,a.strike-dt)
      a.brace=max(0,a.brace-dt)
      a.flash=max(0,a.flash-dt)
      a.speed=0
      const p=a.p
      if(a.shove.lengthSq()>.01) {
        const f=Math.exp(-9*dt)
        p.addScaledVector(a.shove,(1-f)/9)
        p.x=clip(p.x,48)
        p.z=clip(p.z,45)
        a.shove.multiplyScalar(f)
      }
      const supported=carrier.deckAt(p.x,p.z)
      if(a.hp&&!supported)drop(a)
      if(!a.hp) {
        a.collapse+=dt
        if(!supported)p.y-=dt*26*a.collapse
        if(a.collapse>1.16)a.root.visible=false
      } else {
        if(p.y>0) {
          p.y=max(0,p.y-dt*18)
          if(!p.y) {
            a.brace=.28
            hooks.spark?.(carrier.world(p),0xffbd63)
          }
        } else if(a.crew)crew(a,dt,player)
        else if(active)guard(a,dt,player)
        else a.charge=a.flash=0
        indicators(a,player)
      }
      const d2=p.distanceToSquared(player)
      if(d2>74*74)a.body.geometry=a.far
      else if(d2<66*66)a.body.geometry=a.near
      pose(a,dt,time,active,cheer>0)
    }
    for(const b of [markers,shadows,bars,shots]) {
      b.visible=b.count>0
      if(!b.visible)continue
      b.instanceMatrix.needsUpdate=b.instanceColor.needsUpdate=true
    }
    finish()
  }

  // Three overlapping spheres follow the platform orientation. Work in
  // deck space until the winning hit, then return world point and normal.
  const sphere=new T.Sphere(), trace=new T.Ray(), hit=new V(), best=new V(), center=new V()
  function ray(origin,dir,limit=Infinity,radius=0) {
    if(!active||carrier.falling||carrier.wrecked)return null
    trace.origin.copy(carrier.local(origin))
    trace.direction.copy(carrier.local(delta.copy(origin).add(dir))).sub(trace.origin).normalize()
    let found=false
    for(const a of foes) {
      if(!a.hp)continue
      sphere.radius=.427*a.height+radius
      for(const h of [.46,1.04,1.52]) {
        sphere.center.copy(a.p)
        sphere.center.y+=h*a.height
        if(!trace.intersectSphere(sphere,hit))continue
        const d=trace.origin.distanceTo(hit)
        if(d>limit)continue
        limit=d
        found=true
        best.copy(hit)
        center.copy(sphere.center)
      }
    }
    if(!found)return null
    const point=carrier.world(best)
    const normal=carrier.world(center).sub(point).normalize().negate()
    return {point,normal,distance:limit,deckEnemy:true}
  }
  function damage(point,radius=0,dir) {
    if(!active||carrier.falling||carrier.wrecked)return 0
    const p=carrier.local(point)
    if(p.y<-.35)return 0
    let count=0
    for(const a of foes) {
      if(!a.hp)continue
      const d=delta.copy(p).sub(a.p)
      d.y-=max(.46*a.height,min(1.52*a.height,d.y))
      const dist=max(0,d.length()-.46*a.height)
      if(dist>radius)continue
      count++
      a.hp=max(0,a.hp-Math.ceil((20+radius*5.6)*(1-.57*dist/max(.01,radius))))
      if(dir) {
        a.shove.copy(carrier.local(delta.copy(point).add(dir))).sub(p)
        a.shove.y=0
        a.shove.multiplyScalar(a.robot?1.6:4.7)
      }
      a.stun=.21
      a.charge=0
      if(!a.hp)drop(a)
      const aim=delta.copy(a.p)
      aim.y+=1.13*a.height
      hooks.spark?.(carrier.world(aim),a.robot?0xff9432:0xffe491)
    }
    finish()
    return count
  }
  function stats() {
    return {
      active,visited,cleared,lost,visible:people.visible,
      crew:actors.filter(a=>a.crew&&a.hp).length,
      enemies:foes.filter(a=>a.hp).map(a=>({
        type:a.type,hp:a.hp,charging:a.charge>0,aim:carrier.world(a.p.clone().addScaledVector(T.Object3D.DEFAULT_UP,1.07*a.height)).toArray()
      }))
    }
  }
  function preflight(){
    // The first four include both skinned shader families. The crew
    // remains detached until the pilot actually lands on the ship.
    prepare(4)
    return people
  }
  return {preflight,update,ray,damage,reset,get active(){return active},stats}
}
