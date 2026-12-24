// 8 m neighbourhoods include the look-ahead margin. Walking needs ground
// footprints, not per-triangle scene casts for thousands of actors.
const {abs,min,max,hypot,floor}=Math
const cell=(x,z)=>floor(x/8)+4096*floor(z/8)
const clamp=(x,a,b)=>max(a,min(x,b))
export function walkMap(props=[],cars=[]){
  const grid=new Map(),vehicles=[]
  function insert(o){
    const x0=floor((o.x-o.rx-4)/8),x1=floor((o.x+o.rx+4)/8)
    const z0=floor((o.z-o.rz-4)/8),z1=floor((o.z+o.rz+4)/8)
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const id=i+4096*j
      let list=grid.get(id)
      if(!list)grid.set(id,list=[])
      list.push(o)
      if(o.bins)o.bins.push(list)
    }
  }
  for(const a of props){
    if(a.kind==='bridge'||a.kind==='access'||a.kind==='curb')continue
    for(const f of a.hulls||[a]){
      if(f.h<.24||f.y+f.h/2<.24||f.y-f.h/2>1.82)continue
      const r=a.kind==='tree'?.24:a.kind==='light'?.19:0
      insert({x:f.x,z:f.z,rx:r||f.w/2,rz:r||f.d/2,owner:a})
    }
  }
  for(const c of cars)vehicles.push({owner:c,x:c.x,z:c.z,rx:c.w/2,rz:c.d/2,bins:[],bx:Infinity,bz:Infinity})
  function refresh(){
    for(const a of vehicles){
      const o=a.owner
      a.x=o.x;a.z=o.z;a.rx=o.w/2;a.rz=o.d/2
      if(abs(a.x-a.bx)<.95&&abs(a.z-a.bz)<.95)continue
      for(const list of a.bins){
        const i=list.indexOf(a)
        list[i]=list[list.length-1];list.pop()
      }
      a.bins.length=0
      a.bx=a.x;a.bz=a.z
      insert(a)
    }
  }
  refresh()
  function park(fixtures,disabled){
    for(const f of fixtures){
      const {box,key,a}=f
      if(a||box.min.y>1.84||box.max.y<.24||box.min.z> -900)continue
      const {min:l,max:h}=box
      insert({x:(l.x+h.x)/2,z:(l.z+h.z)/2,rx:(h.x-l.x)/2,rz:(h.z-l.z)/2,
        owner:{get dead(){return f.gone||disabled.has(key)}}})
    }
  }
  return {park,refresh,near:(x,z)=>grid.get(cell(x,z))}
}

const empty=[]
function solid(o){
  const a=o.owner
  return !a.dead&&(!o.bins||(!a.wet&&a.y-a.h/2<1.86&&a.y+a.h/2>.18))
}
function open(list,x,z,ground){
  for(const a of list)if(abs(a.x-x)<a.rx+.31&&abs(a.z-z)<a.rz+.31&&solid(a))return false
  return !ground.revision||ground(x,z)>-.45
}

// Project into free space even if an object moved onto a stationary walker.
export function separate(q,list,player,base=0){
  const sx=q.x,sz=q.z
  for(let n=0;n<4;n++){
    let hit=false
    for(const a of list||empty){
      const x=q.x-a.x,z=q.z-a.z,u=a.rx+.306-abs(x),w=a.rz+.306-abs(z)
      if(u<=0||w<=0||!solid(a))continue
      if(u<w)q.x+=(x<0?-1:1)*(u+.002)
      else q.z+=(z<0?-1:1)*(w+.002)
      hit=true
    }
    if(player&&player.y<base+1.91&&player.y+1.94>base+.04){
      const x=q.x-player.x,z=q.z-player.z,d=x*x+z*z
      if(d<.74*.74){
        const r=.743/Math.sqrt(d||1)
        q.x=player.x+(d?x*r:.743);q.z=player.z+z*r
        hit=true
      }
    }
    if(!hit)break
  }
  // Against a bumper or a wall the two projections can oppose each other.
  // Search around the pilot for the nearest point outside both shapes.
  if(player&&list&&abs(player.y-base)<1.9&&abs(q.x-player.x)<.75&&abs(q.z-player.z)<.75){
    let best=Infinity
    for(const a of list)if(abs(q.x-a.x)<a.rx+.304&&abs(q.z-a.z)<a.rz+.304&&solid(a)){
      for(let j=0;j<16;j++){
        const x=player.x+.78*Math.cos(j*Math.PI/8),z=player.z+.78*Math.sin(j*Math.PI/8)
        const d=(x-sx)**2+(z-sz)**2
        if(d<best&&!list.some(b=>abs(x-b.x)<b.rx+.31&&abs(z-b.z)<b.rz+.31&&solid(b))){
          best=d;q.x=x;q.z=z
        }
      }
      break
    }
  }
  return sx!==q.x||sz!==q.z
}

// Routes retain ownership of longitudinal progress. Choose a free shoulder
// before reaching a hazard. Yield or turn around if both sides are blocked.
export function steer(b,p,dt,player,ground,map){
  const x=p.x,z=p.z,list=map?.near(x,z)||empty
  const ux=Math.sin(p.tangent)*p.dir,uz=Math.cos(p.tangent)*p.dir
  const nx=uz*p.dir,nz=-ux*p.dir
  let nearest=Infinity,left=0,right=0,target=0
  for(const a of list){
    const dx=a.x-x,dz=a.z-z
    if(abs(dx)>a.rx+3.1||abs(dz)>a.rz+3.1||!solid(a))continue
    const front=dx*ux+dz*uz,side=dx*nx+dz*nz
    const across=abs(nx)*a.rx+abs(nz)*a.rz+.345,along=abs(ux)*a.rx+abs(uz)*a.rz+.32
    if(front+along<-.18||front-along>2.5||front-along>=nearest||abs(side)>across)continue
    nearest=front-along;left=side-across;right=side+across
  }
  if(player.y<1.91&&player.y> -1.9){
    const dx=player.x-x,dz=player.z-z
    const front=dx*ux+dz*uz,side=dx*nx+dz*nz
    if(front>-.88&&front<3.12&&abs(side)<.84&&front-.75<nearest){
      nearest=front-.75;left=side-.84;right=side+.84
    }
  }
  let blocked=false
  if(nearest!==Infinity){
    const maxLane=b.park?1.36:2.86
    const clear=d=>{
      if(p.lane+d>maxLane||p.lane+d<(b.park?-1.36:-.74)||abs(d)>3.2)return false
      const tx=x+nx*d,tz=z+nz*d
      for(let j=0;j<=max(.6,nearest+.8);j+=.45)if(!open(list,tx+ux*j,tz+uz*j,ground))return false
      return true
    }
    const first=p.shift? p.shift<0 : -left<right
    // A second object can close the gap beside a car. Widen the arc
    // on the same side before attempting to cross to the other shoulder.
    for(const dir of first?[-1,1]:[1,-1]){
      const edge=dir<0?left:right
      for(let d=edge;abs(d)<=3.21;d+=dir*.25){
        if(clear(d)){target=d;break}
      }
      if(target)break
    }
    if(!target)blocked=nearest<.32
  }
  // The centreline is clear before the far shoulder is. Do not cut
  // diagonally through a second trunk on the way back to the route.
  if(abs(p.shift)>.05&&abs(target)<abs(p.shift)){
    const side=Math.sign(p.shift)
    for(const a of list){
      if(!solid(a))continue
      const dx=a.x-x,dz=a.z-z
      if(abs(dx*ux+dz*uz)>abs(ux)*a.rx+abs(uz)*a.rz+.41)continue
      const lateral=(dx*nx+dz*nz)*side
      const half=abs(nx)*a.rx+abs(nz)*a.rz+.35
      if(lateral+half<=abs(p.shift)+.12&&lateral+half>target*side)
        target=side*(lateral+half)
    }
  }
  if(blocked){
    p.wait+=dt
    if(p.wait>.66&&!p.turn){p.dir=-p.dir;p.turn=.32;p.wait=0}
  }else p.wait=0
  const rate=dt*(p.panic?6.7:2.9)
  if(blocked)p.shift=(p.lastX-x)*nx+(p.lastZ-z)*nz
  else p.shift+=clamp(target-p.shift,-rate,rate)
  if(abs(p.shift)<.00001)p.shift=0
  p.x+=nx*p.shift;p.z+=nz*p.shift
  if(ground.revision&&ground(p.x,p.z)<-.56&&ground(p.lastX,p.lastZ)>-.56)blocked=true
  if(blocked){
    p.x=p.lastX;p.z=p.lastZ
    p.s=p.lastS;p.speed=0;p.run=0
    if(p.spectator)p.offset=p.lastOffset
  }
  const touched=separate(p,list,player)
  p.detour=!!(blocked||touched||p.shift)
  if(p.detour&&dt>0){
    const dx=p.x-p.lastX,dz=p.z-p.lastZ
    if(dx*dx+dz*dz>1e-6&&dx*dx+dz*dz<4){
      const a=Math.atan2(dx,dz)-p.yaw
      p.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*min(1,dt*9)
    }
  }
}
