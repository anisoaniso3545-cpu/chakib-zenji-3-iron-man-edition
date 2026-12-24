// Coordinates are in metres. The road atlas repeats around x=0, z=±92.
const {abs,min,max,sign,round,floor,sin,cos,PI}=Math
const cell=(x,z)=>floor(x/32)+128*floor(z/32)
const live=c=>!c.dead&&!c.wreck&&!c.toss
const phase=(t,x,z)=>(t+abs(round(x/104)+round((abs(z)-300)/104))%5*1.6)%46
// Amber, then a clearance interval before the next approach opens.
export function aspect(t,horizontal){
  return horizontal?(t<12?2:t<14?1:0):(t>=16&&t<26?2:t>=26&&t<28?1:0)
}
export function streets(cars,signals,world={}){
  const traffic=cars.filter(c=>c.moving),bins=new Map(),cuts=[],walkers=[]
  let time=0,turns=0,changes=0,stops=0
  function lights(){
    for(const s of signals){
      const t=phase(time,s.x,s.z),a=s.walk?+(t>=30&&t<43):aspect(t,s.horizontal)
      if(s.last===a)continue
      s.last=a
      for(const {type,i,lens} of s.parts){
        const tint=s.walk?(a?0x56ffae:0xff4821):lens!==a&&lens!==-1?0x291e1a:[0xff2112,0xffbb29,0x3cff97][a]
        type.mesh.setColorAt(i,s.color.setHex(tint))
        type.mesh.instanceColor.needsUpdate=true
      }
    }
  }
  function reset(){
    time=turns=changes=stops=0
    for(const c of traffic){
      c.dx=sign(c.speed);c.dz=0;c.drive=c.speed;c.heading=c.dx*PI/2;c.w=4.6;c.d=1.94
      c.arc=null;c.offset=0;c.setup=false;c.bypass=false;c.brake='';c.route=0
      c.node=(floor((c.x0*c.dx+12)/104)+1)*104*c.dx
      c.base=c.z0-2*c.dx
    }
    lights()
  }
  function insert(o){
    const k=cell(o.x,o.z)
    let list=bins.get(k)
    if(!list)bins.set(k,list=[])
    list.push(o)
  }
  function roadCut(p,r){
    // Coalesce overlapping blasts without growing the query set for a held beam.
    for(let i=cuts.length-1;i>=0;i--){
      const q=cuts[i],d=Math.hypot(p.x-q.x,p.z-q.z)
      if(d+r<=q.r)return
      if(d+q.r<=r)cuts.splice(i,1)
    }
    cuts.push({x:p.x,z:p.z,r})
  }
  const pNear=(p,x,z)=>p&&p.y<2&&abs(x-p.x)<34&&abs(z-p.z)<34
  function turnRight(c){
    const {dx,dz,base,node}=c,nextZ=base+dx*104,out=node+dz*104
    if(dz&&(abs(out)<196||out>716||out< -1028))return true
    if(dx&&(abs(node)>728||abs(nextZ)<196||nextZ>716||nextZ< -1028))return false
    return (-c.id*17+13*c.route)%7<3
  }
  function plan(c,dt,p){
    const {x,z,dx,dz,base,node,offset}=c,h=!!dx,s=dx||dz
    const dist=(node-(h?x:z))*s
    const nx=h?node:base,nz=h?base:node
    let gap=Infinity,reason='',outer=false,merge=false
    const brake=(d,why)=>{if(d<gap){gap=d;reason=why}}
    const f=world.flood
    if(f?.level>.25&&f.front>0){
      const clearance=Math.hypot(x-858,z+1116)-f.front
      if(clearance<14)brake(max(0,clearance-4),'flood')
    }
    if(!c.arc&&dist>=17.54){
      const a=aspect(phase(time,nx,nz),h)
      if(a===0||a===1&&dist-17.55>c.drive*c.drive/14)brake(dist-17.55,'signal')
    }
    let obstacle=Infinity,passed=true
    function inspect(o){
      const a=o.x-x,b=o.z-z,u=a*dx+b*dz,v=b*dx-a*dz+offset
      const rx=o.r??(h?o.w:o.d)*.5,rz=o.r??(h?o.d:o.w)*.5
      if(u< -rx-10||u>26+rx)return
      if(abs(v-4)<rz+1.23&&u> -rx-9&&u<rx+25)outer=true
      if(abs(v)<rz+1.23&&u> -rx-8&&u<rx+12)merge=true
      if(abs(v)<rz+1.12&&u> -rx-5&&u<rx+24){
        passed=false
        if(o.r||o.wreck||o.toss||!o.moving)obstacle=min(obstacle,u-rx)
      }
      // Two right turns must never merge into the same outgoing lane.
      // Keep entry order even if the front car reached a different lane.
      if(dist<45&&o.moving&&o.dx===dx&&o.dz===dz&&base===o.base&&
        (u>.001||abs(u)<=.001&&o.id<c.id)&&(c.setup||o.setup||c.arc||o.arc))
        brake(u-8.1,'merge')
      if(u<=0||abs(v-offset)>=rz+1.05)return
      if(o.r&&u<rx&&a*a+b*b<rx*rx)return
      if(o.r){
        const side=max(0,abs(v-offset)-1.04)
        brake(u-Math.sqrt(max(0,rx*rx-side*side))-3.2,'crater')
      }else brake(u-rx-3.39,o.crosswalk?'walk':'traffic')
    }
    const k=cell(x,z)
    for(let i=-128;i<=128;i+=128)for(let j=-1;j<=1;j++){
      const list=bins.get(k+i+j)
      if(list)for(const o of list)if(o!==c)inspect(o)
    }
    for(const q of cuts)if(abs(q.x-x)<q.r+28&&abs(q.z-z)<q.r+28)inspect(q)
    if(p&&p.y<c.y+c.h*.5+.03&&p.y+1.94>c.y-c.h*.5){
      const a=p.x-x,b=p.z-z,u=a*dx+b*dz
      if(u>=0&&abs(b*dx-a*dz)<1.65)brake(u-3.22,'player')
    }
    // Signal a turn by moving to the curb lane while there is still
    // enough room to merge. Never surprise a parked or following car.
    if(!c.arc&&!c.bypass&&!outer&&dist>32&&dist<36&&turnRight(c)&&!pNear(p,x,z)){
      c.setup=true;c.bypass=true;changes++
    }
    if(!c.arc&&dist>29&&dist<86&&!c.bypass&&!outer&&obstacle>5&&obstacle<24){
      c.bypass=true;changes++
    }
    if(c.setup&&outer&&dist>19&&!merge)c.setup=false
    if(c.bypass&&!merge&&!c.setup&&(passed||outer||dist<26))c.bypass=false
    // On the bend, probe the swept front instead of the incoming axis.
    // The approach is straight until twelve metres from the junction.
    if(c.arc){
      const arc=c.arc,scale=5+arc.r*.5
      const check=(q,r,why)=>{
        if(abs(q.x-x)>15+r||abs(q.z-z)>15+r)return
        for(let ahead=0;ahead<10;ahead+=.5){
          const angle=(arc.u+ahead)/scale,over=max(0,angle-PI/2)*scale
          const u=10*sin(min(angle,PI/2))-12,v=12-arc.r*cos(min(angle,PI/2))+over
          const tx=nx+dx*u-dz*v,tz=nz+dz*u+dx*v
          if((tx-q.x)**2+(tz-q.z)**2<(r+1.23)**2){brake(ahead-2.45,why);break}
        }
      }
      if(pNear(p,x,z)&&p.y> -1.94)check(p,.52,'player')
      for(const q of cuts)check(q,q.r,'crater')
    }
    const speed=abs(c.drive),limit=gap<.00001?0:gap
    const target=min(c.arc?6.6:c.bypass||offset>.01?7:10,speed+4*dt,Math.sqrt(12*limit),limit/max(dt,.00001))
    if(target<.001&&reason==='signal'&&c.brake!=='signal')stops++
    c.brake=target<.001?reason:''
    c.drive=s*target
    // A lateral move is allowed only after checking both the lead and rear gaps.
    c.shift=c.arc?0:c.bypass?outer?0:min(4-offset,dt*2.9):merge&&offset>2?0:-min(offset,dt*2.9)
    if(c.shift&&pNear(p,x,z)&&p.y> -1.94){
      const right=(p.z-z)*dx-(p.x-x)*dz,front=(p.x-x)*dx+(p.z-z)*dz
      if(abs(front)<3.3&&right*c.shift>0&&abs(right)<1.86)c.shift=0
    }
  }
  function move(c,dt){
    const {dx,dz,base,node}=c,s=dx||dz,ds=abs(c.drive)*dt
    const d=(node-(dx?c.x:c.z))*s
    if(!c.arc&&d-ds<=12){
      const take=turnRight(c)
      c.route++
      if(take)c.arc={u:12-d,r:10-c.offset}
      else c.node+=s*104
    }
    let fx=dx,fz=dz
    if(c.arc){
      const a=c.arc
      a.u+=ds
      const theta=min(PI/2,a.u/(5+a.r*.5)),u=10*sin(theta)-12,v=12-a.r*cos(theta)
      fx=dx*cos(theta)-dz*sin(theta);fz=dz*cos(theta)+dx*sin(theta)
      c.x=(dx?node:base)+dx*u-dz*v
      c.z=(dx?base:node)+dz*u+dx*v
      if(theta>=PI/2){
        c.dx=-dz;c.dz=dx;c.base=node;c.node=base+(dx||-dz)*104
        c.arc=null;c.setup=c.bypass=false;c.offset=0;turns++
      }
    }else{
      c.offset+=c.shift
      c.x+=dx*ds-dz*c.shift;c.z+=dz*ds+dx*c.shift
      const tilt=c.shift/max(.001,dt*13)
      fx-=dz*tilt;fz+=dx*tilt
      if(abs(c.x)>828&&dx){c.x-=dx*1656;c.node=-728*dx}
    }
    c.heading=Math.atan2(fx,fz)
    c.w=4.6*abs(fx)+1.94*abs(fz);c.d=4.6*abs(fz)+1.94*abs(fx)
  }
  function advance(dt,p){
    time+=dt;lights()
    for(const list of bins.values())list.length=0
    for(const c of cars)if(!c.dead&&!c.wet&&c.y-c.h/2<1.8)insert(c)
    for(const w of walkers)if(w.crossing)insert(w)
    for(const c of traffic)if(live(c))plan(c,dt,p)
    for(const c of traffic)if(live(c))move(c,dt)
  }
  reset()
  return {advance,reset,roadCut,clearRoadCuts:()=>{cuts.length=0},walkers,
    cycle:(x,z)=>phase(time,x,z),stats:()=>({time,turns,changes,stops,cuts:cuts.length})}
}
