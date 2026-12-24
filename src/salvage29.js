import * as T from 'three'
const V=T.Vector3
// Separate the original triangles into rigid sectors at impact. Unselected
// triangles retain their material, UVs and index buffer for future damage.
export function salvage29(parent,ground){
  const bodies=[],edits=new Map(),tmp=new V(),a=new V(),b=new V(),c=new V()
  let serial=0
  function split(mesh,origin,select,bed,size=5,keep=true){
    const g=mesh.geometry,idx=g.index,position=g.attributes.position
    if(!idx||!position)return
    const bins=new Map(),end=Math.min(idx.count,g.drawRange.start+g.drawRange.count)
    mesh.updateWorldMatrix(true,false)
    const matrix=mesh.matrixWorld
    for(let i=g.drawRange.start;i<end;i+=3){
      const j=idx.getX(i),k=idx.getX(i+1),l=idx.getX(i+2)
      if(j===k||k===l||j===l)continue
      a.fromBufferAttribute(position,j);b.fromBufferAttribute(position,k);c.fromBufferAttribute(position,l)
      tmp.copy(a).add(b).add(c).multiplyScalar(1/3).applyMatrix4(matrix)
      if(!select(tmp))continue
      if(keep&&!edits.has(idx))edits.set(idx,idx.array.slice())
      const s=tmp.clone().sub(origin)
      const key=(s.x>0?1:0)+(s.z>0?2:0)+4*Math.max(-2,Math.min(2,Math.floor(s.y/size)))
      let bin=bins.get(key)
      if(!bin)bins.set(key,bin=[])
      bin.push(j,k,l)
      if(keep)idx.array.fill(0,i,i+3)
    }
    if(!bins.size)return
    if(keep)idx.needsUpdate=true
    for(const indices of bins.values()){
      const geo=new T.BufferGeometry()
      for(const [name,attr] of Object.entries(g.attributes)){
        const n=attr.itemSize,arr=new attr.array.constructor(indices.length*n)
        for(let i=0;i<indices.length;i++)for(let j=0;j<n;j++)arr[i*n+j]=attr.array[indices[i]*n+j]
        geo.setAttribute(name,new T.BufferAttribute(arr,n,attr.normalized))
      }
      geo.applyMatrix4(matrix)
      geo.computeBoundingBox()
      const center=geo.boundingBox.getCenter(new V()),span=geo.boundingBox.getSize(new V())
      geo.translate(-center.x,-center.y,-center.z)
      geo.computeBoundingSphere()
      const chunk=new T.Mesh(geo,mesh.material)
      chunk.name='Detached / '+(mesh.name||'structure')
      chunk.position.copy(center);chunk.receiveShadow=true
      parent.add(chunk)
      const n=++serial,f=Math.sin(n*127.3),t=Math.sin(n*3.93)
      const v=center.clone().sub(origin).setY(0).normalize().multiplyScalar(2.4+Math.min(7,span.length()*.34))
      v.x+=f*2;v.z+=t*2;v.y=1.3+2*t
      const axis=new V(t,.32*f,.6+f).normalize()
      bodies.push({chunk,v,axis,spin:(1+f*.65)*2.1,age:-.12*(1+t),bed,bounce:0,rest:false})
      if(bodies.length>160)remove(bodies.shift())
    }
  }
  function remove(o){parent.remove(o.chunk);o.chunk.geometry.dispose()}
  function update(dt){
    let active=false
    for(const o of bodies){
      if(o.sunk)continue
      const {chunk:m,v}=o,p=m.position
      const floor=o.bed?.(p)??ground?.(p.x,p.z)??0
      const wet=parent.userData.ground?.isWater?.(p.x,p.z)
      if(wet&&floor<=(parent.userData.flood?.level??-4.9)+.1&&p.y<=floor+m.geometry.boundingSphere.radius){
        p.y-=dt*6;v.multiplyScalar(Math.exp(-dt*3));m.rotateOnAxis(o.axis,o.spin*dt*.19)
        o.rest=false;active=true
        if(p.y+m.geometry.boundingSphere.radius<floor-1){m.visible=false;o.rest=true;o.sunk=true}
        continue
      }
      if(o.rest&&Math.abs(floor-o.floor)<.08)continue
      active=true;o.age+=dt
      if(o.age<0)continue
      o.rest=false;o.floor=floor
      v.y-=21*dt;p.addScaledVector(v,dt)
      m.rotateOnAxis(o.axis,o.spin*dt)
      // Far above the contact plane, even the lowest corner cannot collide.
      if(p.y-floor>m.geometry.boundingSphere?.radius)continue
      const pos=m.geometry.attributes.position
      m.updateMatrix()
      const e=m.matrix.elements
      let low=Infinity
      for(let i=0;i<pos.count;i++)low=Math.min(low,e[1]*pos.getX(i)+e[5]*pos.getY(i)+e[9]*pos.getZ(i))
      if(p.y+low<floor){
        p.y=floor-low
        v.x*=.57;v.z*=.57;v.y=Math.abs(v.y)*.19;o.spin*=.48
        if(++o.bounce>=4||v.y<.34)o.rest=true
      }
    }
    return active
  }
  function reset(){
    for(const o of bodies)remove(o)
    for(const [idx,original] of edits){idx.array.set(original);idx.needsUpdate=true}
    bodies.length=serial=0;edits.clear()
  }
  return {split,reset,update,stats:()=>({released:serial,retained:bodies.length,moving:bodies.filter(o=>!o.rest).length})}
}
