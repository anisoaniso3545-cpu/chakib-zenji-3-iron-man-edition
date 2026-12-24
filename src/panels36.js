import {BufferGeometry,BufferAttribute,Vector3 as V,Mesh,Group} from 'three'

// Index-only variants keep one draw per live relay and share all vertex data.
// Detached sections use the very same triangles, including the near LOD trim.
export function relayPanels(scene,pylons,armor,hooks){
 const source=pylons[0].geometry,raw=source.index.array
 const ids=[0,3,1,4],stages=[source],loose=[],root=new Group()
 const down=new V(0,-1,0),probe=new V(),offset=new V()
 function subset(indices,main){
   const g=new BufferGeometry()
   for(const [key,a] of Object.entries(source.attributes))g.setAttribute(key,a)
   g.setIndex(new BufferAttribute(new raw.constructor(indices),1))
   g.userData.main=main;g.boundingSphere=source.boundingSphere.clone()
   return g
 }
 const pieces=ids.map(side=>{
   const index=[]
   for(const r of armor)if(r.side===side)for(let k=r.first;k<r.end;k++)index.push(raw[k])
   return subset(index,index.length)
 })
 for(let stage=1;stage<=2;stage++){
   const indices=[],omit=armor.filter(r=>ids.indexOf(r.side)>=0&&ids.indexOf(r.side)<stage*2)
   let main=0,next=0
   for(let j=0;j<raw.length;){
     if(j===source.userData.main)main=indices.length
     if(j===omit[next]?.first){j=omit[next++].end;continue}
     indices.push(raw[j++])
   }
   stages.push(subset(indices,main))
 }
 function drop(t,k){
   if(!root.parent)scene.add(root)
   const theta=ids[k]*Math.PI/3,n=new V(Math.cos(theta),0,-Math.sin(theta))
   const axis=new V(n.z,0,-n.x),mesh=new Mesh(pieces[k],pylons[t.id].material)
   mesh.name='Relay plate '+t.id+'/'+ids[k]
   mesh.scale.set(t.radius/5,t.height/55.5,t.radius/5)
   const pivot=n.clone().multiplyScalar(3.35);pivot.y=15
   pivot.multiply(mesh.scale)
   const center=t.pos.clone().add(pivot),velocity=n.clone().multiplyScalar(7+k*.65)
   velocity.y=7+k*.65
   mesh.position.copy(t.pos);root.add(mesh)
   loose.push({mesh,axis,pivot,center,velocity,n,age:0,rest:0,wet:false,angle:0})
   hooks.boom?.(center.clone(),n,.56)
 }
 function advance(dt){
   for(let i=loose.length-1;i>=0;i--){
     const b=loose[i],{center:p,mesh,velocity:v}=b
     b.age+=dt
     if(b.rest){
       b.rest+=dt
       if(b.wet)p.y-=dt*4.8
       if(b.rest>(b.wet?3:12)){
         mesh.removeFromParent();loose.splice(i,1);continue
       }
     }else{
       const old=p.y,prevAngle=b.angle
       v.y-=dt*22
       p.addScaledVector(v,dt)
       b.angle=Math.min(Math.PI*.5,b.angle+dt*1.52)
       // The foot swings out with the plate rather than pivoting through
       // the reactor. Ground clearance follows the changing projected span.
       p.addScaledVector(b.n,b.pivot.y*(Math.sin(b.angle)-Math.sin(prevAngle)))
       const height=1.28*Math.sin(b.angle)+Math.cos(b.angle)*b.pivot.y
       let level=hooks.ground?.(p.x,p.z)??0
       if(v.y<0&&p.y>level+height&&hooks.support){
         probe.copy(p);probe.y=old-height+1
         const roof=hooks.support(probe,down,old-p.y+1.05)
         if(roof?.normal?.y>.55)level=Math.max(level,roof.point.y)
       }
       if(v.y<0&&p.y<=level+height+.05){
         b.wet=hooks.ground?.isWater?.(p.x,p.z)&&level<0||level<=-4.9;b.rest=.001
         b.angle=Math.PI*.5;p.y=level+1.28
         if(b.wet)scene.userData.onChipSplash?.(new V(p.x,level,p.z),.9)
         else hooks.boom?.(new V(p.x,level,p.z),new V(0,1,0),.78)
       }
     }
     mesh.quaternion.setFromAxisAngle(b.axis,b.angle)
     mesh.position.copy(p).sub(offset.copy(b.pivot).applyQuaternion(mesh.quaternion))
   }
   if(!loose.length)root.removeFromParent()
 }
 let previous=null
 function update(towers,age){
   advance(previous===null?0:Math.min(.25,age-previous))
   previous=age
   for(const t of towers){
     if(t.core)continue
     const m=pylons[t.id],stage=t.hp?t.stage||0:2
     if(m.geometry===stages[stage])continue
     for(let k=2*stages.indexOf(m.geometry);k<2*stage;k++)drop(t,k)
     m.geometry=stages[stage]
   }
 }
 function reset(){
   previous=null;loose.length=0;root.clear();root.removeFromParent()
   for(let i=0;i<pylons.length;i++)if(i!==6)pylons[i].geometry=source
 }
 return {stripped:stages[2],reset,update,advance,dispose(){
   reset();for(const g of [...pieces,...stages.slice(1)])g.dispose()
 }}
}
