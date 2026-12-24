import {rideContacts} from './contacts27.js'
import * as T from 'three'
import {parkVisitors} from './parkline26.js'
import {makeCoaster} from './coaster25.js'
import {makeWheel} from './wheel25.js'
import {midway,boardwalk} from './midway25.js'

const V=T.Vector3,origin=new V(-317,0,-1137),hub=new V(-151,0,-1178)
const bounds=new T.Box3(new V(-410,-5,-1237),new V(-7,119,-1035))
const rideNames={coaster:'Riptide',swings:'Skyspin',orbit:'Orbit',wheel:'Sundial'}
const options=Object.keys(rideNames)
const gates={coaster:[-317,-1066],wheel:[-151,-1151],swings:[-149,-1067.3],orbit:[-64,-1066.4]}
export function makePier(scene){
  const root=new T.Group(),fun=new T.Group()
  root.name='Northstar Pier';scene.add(root);root.add(fun)
  let coaster,wheel,mid,guests,t=0,riding='',elapsed=0,pod=0,train=0,length=0,choice=''
  let lookX=0,lookY=0
  const pose={position:new V(),forward:new V(),up:new V(),right:new V()}
  const fixtures=[],cabs=[],closed=new Set(),wear=new Map(),disabled=new Set()
  const raycaster=new T.Ray(),hit=new V(),end=new V(),q=new V(),h=new V(),dir=new V(),nearest=new V(),temp=new T.Box3()
  function fixture(x,y,z,w,height,d,key){
    const box=new T.Box3().setFromCenterAndSize(new V(x,y,z),new V(w,height,d))
    const f={key,box};fixtures.push(f);return f
  }
  function strut(a,b,r,key){
    const box=new T.Box3().setFromPoints([a,b]).expandByScalar(r)
    fixtures.push({key,box,a,b,r})
  }
  function addRide(pos){
    const group=new T.Group()
    group.position.copy(pos);root.add(group);return group
  }
  function build(){
    coaster=makeCoaster(addRide(origin));wheel=makeWheel(addRide(hub))
    mid=midway(fun,fixture)
    guests=parkVisitors(root,coaster,wheel,mid.rides,{fixture,strut},scene.userData.walks)
    const p=coaster.points.map(point=>point.clone().add(origin))
    p.forEach((v,i)=>strut(v,p[(i+1)%p.length],.98,'coaster'))
    for(const {a,b,r} of coaster.supports)strut(a.clone().add(origin),b.clone().add(origin),r,'coaster')
    fixture(-317,2.345,-1080,39,4.69,10.6,'coaster')
    fixture(-317,8.77,-1080,40,1.34,11,'coaster')
    fixture(-317,10.15,-1074.6,24,4.3,.8,'coaster')
    for(const s of [-1,1]){
      for(let j=0;j<12;j++)fixture(-317+11*s,(j+1)*.195,-1067.08-j*.662,4.2,(j+1)*.39,.67,'coaster')
      for(const k of [-1,1])strut(new V(26*k,0,12*s).add(hub),new V(0,58,5.4*s).add(hub),1.14,'wheel')
      const radius=s>0?50.75:52
      const at=a=>new V(radius*Math.cos(a),58+radius*Math.sin(a),s>0?2.37:-2.75).add(hub)
      for(let j=0;j<64;j++)strut(at(j*Math.PI/32),at((j+1)*Math.PI/32),.58,'wheel')
    }
    fixture(-151,58,-1178,9,9,15,'wheel')
    fixture(-151,2.1,-1178,28,4.2,8,'wheel')
    for(let i=0;i<6;i++)fixture(-151,4.2+.04*(i+1),-1174.2-i*.4,8.8,.08*(i+1),.403,'wheel')
    for(let i=0;i<16;i++)fixture(-151,(i+1)*.131,-1161.4-i*.811,10,(i+1)*.262,.82,'wheel')
    for(const c of wheel.cabins)cabs.push(fixture(0,0,0,4.1,2.45,3.12,'wheel'))
    cabins()
  }
  function cabins(){
    if(wheel.state==='down')return
    for(let i=0;i<cabs.length;i++){
      q.copy(wheel.cabins[i]).add(hub)
      cabs[i].box.min.set(q.x-2.05,q.y-1.225,q.z-1.56)
      cabs[i].box.max.set(q.x+2.05,q.y+1.225,q.z+1.56)
    }
  }
  function update(dt,p,night){
    const dist=bounds.distanceToPoint(p)
    root.visible=dist<1090
    t+=dt
    if(!root.visible&&t<.24)return
    const near=dist<360
    fun.visible=dist<620
    coaster.update(t,night,near);wheel.update(t,night,near)
    mid.update(t,night,dist<178);cabins()
    if(near)contacts.update()
    guests.update(t,p,closed,scene.userData.ground,riding)
    t=0
  }
  function absent(f){
    if(f.gone||disabled.has(f.key))return true
    if(f.key!=='wheel'||!f.a||wheel.state!=='partial'||f.r>1)return false
    f.box.getCenter(q).sub(hub)
    return wheel.missing.has(wheel.sector(q.x,q.y))
  }
  function ray(o,d,max,r=0){
    if(!(max>0)||Math.min(o.z,o.z+d.z*max)>-1035-r)return null
    raycaster.set(o,d)
    if(!raycaster.intersectsBox(temp.copy(bounds).expandByScalar(r)))return null
    end.copy(o).addScaledVector(d,max)
    const xmin=Math.min(o.x,end.x)-r,xmax=Math.max(o.x,end.x)+r
    const ymin=Math.min(o.y,end.y)-r,ymax=Math.max(o.y,end.y)+r
    const zmin=Math.min(o.z,end.z)-r,zmax=Math.max(o.z,end.z)+r
    let best=contacts.cast(o,d,max,r)
    if(best)max=best.distance
    for(const f of fixtures){
      const {min,max:high}=f.box
      if(min.z>zmax||high.z<zmin||min.x>xmax||high.x<xmin||min.y>ymax||high.y<ymin||absent(f))continue
      let length
      if(f.a){
        const radius=f.r+r,dist=raycaster.distanceSqToSegment(f.a,f.b,h,q)
        if(dist>radius*radius)continue
        const axis=dir.subVectors(f.b,f.a),l=axis.lengthSq(),s=h.distanceTo(o)
        // The closest point may move from a shaft onto its round end.
        const sphere=q.distanceToSquared(f.a)<1e-8||q.distanceToSquared(f.b)<1e-8
        const scale=sphere?1:Math.max(.00001,1-d.dot(axis)**2/l)
        length=Math.max(0,s-Math.sqrt(Math.max(0,(radius*radius-dist)/scale)))
        if(length>max)continue
        hit.copy(o).addScaledVector(d,length)
        nearest.copy(f.a).addScaledVector(axis,T.MathUtils.clamp(q.subVectors(hit,f.a).dot(axis)/l,0,1))
        dir.subVectors(hit,nearest).normalize()
      }else{
        const box=temp.copy(f.box).expandByScalar(r)
        if(!raycaster.intersectBox(box,hit))continue
        length=hit.distanceTo(o)
        if(length>max)continue
        dir.set(0,0,0)
        if(Math.abs(hit.y-box.max.y)<1e-5)dir.y=1
        else if(Math.abs(hit.y-box.min.y)<1e-5)dir.y=-1
        else if(Math.abs(hit.x-box.max.x)<1e-5)dir.x=1
        else if(Math.abs(hit.x-box.min.x)<1e-5)dir.x=-1
        else dir.z=hit.z>box.max.z-.00001?1:-1
      }
      if(dir.dot(d)>=-1e-6)continue
      max=length;best={distance:length,point:hit.clone(),normal:dir.clone(),pier:f.key,id:-905}
    }
    return best
  }
  function damage(p,r){
    if(bounds.distanceToPoint(p)>r)return 0
    guests.alarm(p,r+24)
    const touched=new Map()
    for(const f of fixtures){
      if(absent(f)||f.box.distanceToPoint(p)>r+.15)continue
      if(f.a){
        const axis=dir.subVectors(f.b,f.a)
        const u=T.MathUtils.clamp(q.subVectors(p,f.a).dot(axis)/axis.lengthSq(),0,1)
        if(nearest.copy(f.a).addScaledVector(axis,u).distanceTo(p)>f.r+r+.15)continue
      }
      if(!touched.has(f.key))touched.set(f.key,[])
      touched.get(f.key).push(f)
    }
    for(const [key,hits] of touched){
      if(key==='wheel'){
        if(!wheel.damage(q.copy(p).sub(hub),r))continue
        closed.add(key)
        if(wheel.state==='falling')disabled.add(key)
        continue
      }
      if(key==='market'||key==='gate'||key==='tower'){
        for(const f of hits){
          f.load=(f.load||0)+r*r
          const mass=key==='tower'?165:key==='gate'?98:90
          const stage=f.load>=mass?3:f.load>=mass*.688?2:f.load>=mass*.322?1:0
          if(stage<=(f.phase||0))continue
          f.phase=stage
          f.fullTop??=f.box.max.y
          f.gone=stage===3
          const cut=f.gone?-Infinity:f.box.min.y+(f.fullTop-f.box.min.y)*(stage===1?.83:.55)
          mid.collapse(key,f.box,cut)
          if(!f.gone)f.box.max.y=cut
        }
        continue
      }
      const strength=key==='coaster'?215:126
      const before=wear.get(key)||0,after=before+r*r
      wear.set(key,after)
      if(after<strength){
        const phase=x=>x>=strength*.57?2:x>=strength*.19?1:0
        if(phase(after)>phase(before)){
          closed.add(key)
          const point=hits[0].box.clampPoint(p,new V())
          mid.chip(key,point,phase(after),key==='coaster'?coaster.trim:null)
        }
        continue
      }
      if(key==='coaster')coaster.collapse()
      else mid.collapse(key)
      disabled.add(key);closed.add(key)
    }
    return touched.size
  }
  function reset(){
    for(const f of fixtures){f.gone=false;f.load=f.phase=0;if(f.fullTop!=null)f.box.max.y=f.fullTop}
    stop();t=0;closed.clear();disabled.clear();wear.clear();coaster.reset();wheel.reset();mid.reset();guests.reset();cabins();contacts.update()
  }
  function atGate(p){
    return p.y<30&&p.z>=-1051&&p.z<=-972&&Math.abs(p.x+208)<32
  }
  function cycle(p){
    if(!atGate(p))return false
    const i=options.indexOf(offer(p))
    for(let j=1;j<=options.length;j++){
      const key=options[(i+j)%options.length]
      if(!closed.has(key)){choice=key;return true}
    }
    return false
  }
  function offer(p){
    if(p.y>29||p.z> -972||p.z< -1239||p.x>0||p.x< -418)return ''
    if(atGate(p))return choice&&!closed.has(choice)?choice:(options.find(k=>!closed.has(k))||'')
    choice=''
    let which='',score=Infinity
    for(const key of options){
      if(closed.has(key))continue
      const x=gates[key][0],z=key==='wheel'?-1162:key==='coaster'?-1070:-1087
      const dx=p.x-x,dz=p.z-z
      const d=dx*dx+dz*dz
      if(d<score&&d<(key==='wheel'?43: key==='coaster'?54:37)**2){score=d;which=key}
    }
    return which
  }
  function start(what){
    if(!options.includes(what)||closed.has(what)||riding)return false
    riding=what;elapsed=lookX=lookY=0
    if(what==='coaster'){
      // Join the most recent departure. Never rewind a moving train or
      // detach the passengers on the other side of the circuit.
      train=+(coaster.time>=coaster.duration*.5)
      length=coaster.run-coaster.time%(.5*coaster.duration)
    }else if(what==='wheel'){
      pod=wheel.cabins.reduce((i,c,k)=>c.y<wheel.cabins[i].y?k:i,0);length=112
    }else{
      const ride=mid.rides[what]
      // Stay through a complete moving part of the cycle when boarding at
      // the station, or at least one full turn if joining during motion.
      length=ride.period-ride.phaseTime
      if(length<ride.period*.46)length+=ride.period
    }
    return true
  }
  function seat(dt,camera){
    elapsed+=dt
    if(riding==='coaster'){
      const {position,up,forward}=coaster.pose(train)
      camera.position.copy(position).add(origin)
      camera.up.copy(up)
      camera.lookAt(q.copy(camera.position).add(forward))
      camera.fov=81
    }else if(riding==='wheel'){
      camera.position.copy(wheel.cabins[pod]).add(hub)
      camera.position.y+=.36;camera.position.z+=4.24
      camera.up.set(0,1,0)
      camera.lookAt(q.set(-216,4,-991))
      camera.fov=70
    }else if(riding){
      const orbit=riding==='orbit'
      const {position,up,forward,right}=mid.rides[riding].seat(0,pose)
      camera.position.copy(position).addScaledVector(up,.86).addScaledVector(forward,.23)
      camera.up.copy(up).lerp(UP,orbit?0:.58).normalize()
      q.copy(camera.position).add(forward).addScaledVector(right,orbit?.38:.31)
      q.y-=orbit?.084:.196
      camera.lookAt(q)
      camera.fov=orbit?75:79
    }
    if(lookX)camera.rotateY(lookX)
    if(lookY)camera.rotateX(lookY)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    return elapsed>=length||closed.has(riding)
  }
  const UP=new V(0,1,0)
  function stop(){riding=choice='';elapsed=lookX=lookY=0}
  function look(dx,dy){
    lookX=T.MathUtils.clamp(lookX-dx*.0024,-1.47,1.47)
    lookY=T.MathUtils.clamp(lookY-dy*.0024,-.83,.93)
  }
  build()
  scene.userData.walks?.park(fixtures.filter(f=>!cabs.includes(f)),disabled)
  const contacts=rideContacts(coaster,origin,mid.rides,cabs,disabled)
  contacts.update()
  return {root,separate:contacts.separate,near:p=>bounds.distanceToPoint(p)<32,paint:boardwalk,update,reset,ray,damage,offer,start,seat,stop,atGate,cycle,look,
    fragments:mid.fragments,drawGuests:guests.draw,alarm:guests.alarm,stats:guests.stats,guests,round:mid.rides,gate:key=>gates[key],
    title:key=>rideNames[key],get name(){return rideNames[riding]},get riding(){return riding},
    get wheel(){return wheel},get coaster(){return coaster}}
}
