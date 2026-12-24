import {Vector3 as V, Matrix4, Box3, Ray} from 'three'

// Position is at the soles. Project the same boot-to-shoulder segment as
// the flight sweep onto each moving box's axes. No broad box over the track.
const center=new V(),extent=new V(),local=new V(),normal=new V()
const ray=new Ray(),bounds=new Box3(),hit=new V(),zero=new V()
function push(p,v,n,depth){
  p.addScaledVector(n,depth+.003)
  v.addScaledVector(n,-Math.min(0,n.dot(v)))
  return true
}
export function pushSphere(p,v,s){
  local.copy(p)
  local.y+=Math.max(.39,Math.min(1.56,s.center.y-p.y))
  const length=local.sub(s.center).length()
  if(length>=s.radius+.38)return false
  if(!length)local.set(0,1,0)
  return push(p,v,local.normalize(),s.radius+.38-length)
}
export function pushBox(p,v,m,inv,box){
  box.getCenter(center)
  box.getSize(extent).multiplyScalar(.5)
  local.copy(p);local.y+=.975
  local.applyMatrix4(inv).sub(center)
  const e=m.elements
  const x=extent.x+.38+.585*Math.abs(e[1])-Math.abs(local.x)
  if(x<=0)return false
  const y=extent.y+.38+.585*Math.abs(e[5])-Math.abs(local.y)
  if(y<=0)return false
  const z=extent.z+.38+.585*Math.abs(e[9])-Math.abs(local.z)
  if(z<=0)return false
  const min=Math.min(x,y,z),axis=min===y?1:min===x?0:2
  normal.setFromMatrixColumn(m,axis).multiplyScalar(local.getComponent(axis)<0?-1:1)
  return push(p,v,normal,min)
}

export function rideContacts(coaster,origin,rides,cabs,disabled){
  const items=[],pose={position:new V(),forward:new V(),right:new V(),up:new V()}
  function add(key,i,x,y,z,w,h,d){
    const box=new Box3().setFromCenterAndSize(new V(x,y,z),new V(w,h,d))
    items.push({key,i,box,m:new Matrix4(),inv:new Matrix4(),at:new V(),range:Math.hypot(w,h,d)*.5+Math.hypot(x,y,z)})
  }
  for(let i=0;i<12;i++)add('coaster',i,0,1.04,0,2.24,2.04,2.95)
  for(let i=0;i<24;i++){
    add('orbit',i,0,-.04,0,1.82,1.89,3.98)
    add('orbit',i,0,-.4,.58,2.93,.26,.84)
    add('swings',i*2,-.49,.12,0,2.17,1.62,1.16)
  }
  const identity=new Matrix4()
  function update(){
    for(const a of items){
      if(disabled.has(a.key))continue
      if(a.key==='coaster'){
        coaster.matrixAt(a.i,a.m)
        a.at.setFromMatrixPosition(a.m).add(origin)
        a.m.setPosition(a.at)
      }else{
        rides[a.key].seat(a.i,pose)
        a.at.copy(pose.position)
        a.m.makeBasis(pose.right,pose.up,pose.forward.negate()).setPosition(a.at)
      }
      a.inv.copy(a.m).invert()
    }
  }
  function separate(p,v){
    let moved=false
    for(let i=0;i<4;i++){
      let overlap=false
      for(const a of items){
        if(p.distanceToSquared(a.at)>(a.range+2)**2||disabled.has(a.key))continue
        if(pushBox(p,v,a.m,a.inv,a.box))overlap=true
      }
      if(!disabled.has('wheel'))for(const c of cabs){
        if(pushBox(p,v,identity,identity,c.box))overlap=true
      }
      if(!overlap)break
      moved=true
    }
    return moved
  }
  function cast(o,d,max,r){
    let best=null
    for(const a of items){
      if(o.distanceToSquared(a.at)>(max+a.range+r)**2||disabled.has(a.key))continue
      ray.origin.copy(o).applyMatrix4(a.inv)
      ray.direction.copy(d).transformDirection(a.inv)
      bounds.copy(a.box).expandByScalar(r)
      if(!ray.intersectBox(bounds,hit))continue
      const length=ray.origin.distanceTo(hit)
      if(length>max)continue
      normal.copy(zero)
      for(const k of ['y','x','z']){
        if(Math.abs(hit[k]-bounds.min[k])<1e-5){normal[k]=-1;break}
        if(Math.abs(hit[k]-bounds.max[k])<1e-5){normal[k]=1;break}
      }
      if(normal.dot(ray.direction)>=-1e-6)continue
      max=length
      best={pier:a.key,id:-905,distance:length,point:o.clone().addScaledVector(d,length),normal:normal.clone().transformDirection(a.m)}
    }
    return best
  }
  return {update,separate,cast}
}
