import * as T from 'three'
import {wreckDust} from './wreck34-dust.js'
const V=T.Vector3, Q=T.Quaternion
const {min,max,sin,cos,abs,sqrt}=Math
const cuts=[0,7.85,18.34,26.01,37.57,49.96,55.5]
const count=cuts.length-1
const radii=[5.32,5.25,5.58,5.88,5.63,4.52]
const ups=new V(0,1,0),down=new V(0,-1,0)
const center=k=>(cuts[k]+cuts[k+1])*.5
const seed=k=>sin(k*28.531+.24)

// Reuse actual Blender triangles. Only geometry crossing a fracture needs
// intersection points. Shared indexed buffers for all six relays, independent
// rigid poses per tower. A rotating collar must always belong to one piece.
export function segmentTower(source){
 const a=source.attributes,raw=source.index.array,idx=[],v=[],n=[],c=[],d=[]
 const lookup=new Int32Array(a.position.count*count).fill(-1)
 function emit(k,p){
   const id=p[10]<0?-1:p[10]+k*a.position.count
   if(id>=0&&lookup[id]>=0)return lookup[id]
   const j=v.length/3
   v.push(p[0],p[1]-center(k),p[2])
   n.push(p[3],p[4],p[5]);c.push(p[6],p[7],p[8]);d.push(k,p[9])
   if(id>=0)lookup[id]=j
   return j
 }
 function row(i){
   return [a.position.getX(i),a.position.getY(i),a.position.getZ(i),
    a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i),
    a.color.getX(i),a.color.getY(i),a.color.getZ(i),a.drive33.getX(i),i]
 }
 function clip(poly,y,side){
   const r=[]
   let q=poly[poly.length-1]
   if(!q)return r
   for(const p of poly){
     const x=(p[1]-y)*side,w=(q[1]-y)*side
     if(x*w<0){
       const f=x/(x-w)
       const t=p.map((v,i)=>v+(q[i]-v)*f)
       t[10]=-1;t[1]=y;r.push(t)
     }
     if(x>=0)r.push(p)
     q=p
   }
   return r
 }
 function fan(k,poly){
   if(poly.length<3)return
   const first=emit(k,poly[0])
   let prev=emit(k,poly[1])
   for(let j=2;j<poly.length;j++){
     const next=emit(k,poly[j])
     idx.push(first,prev,next);prev=next
   }
 }
 // The silhouette LOD retains the armature, windings and all rotors.
 for(let i=0;i<source.userData.main;i+=3){
   const p=row(raw[i]),q=row(raw[i+1]),r=row(raw[i+2])
   const y0=min(p[1],q[1],r[1]),y1=max(p[1],q[1],r[1])
   let k=0
   while(k<count-1&&y0>=cuts[k+1])k++
   if(p[9]<0)k=4
   if(y1<=cuts[k+1]||p[9]<0){fan(k,[p,q,r]);continue}
   for(;k<count&&cuts[k]<y1;k++)fan(k,clip(clip([p,q,r],cuts[k],1),cuts[k+1],-1))
 }
 // Dark fractured diaphragms close the exposed core at each separated seam.
 for(let k=0;k<count;k++)for(const sign of [-1,1]){
   const y=cuts[k+(sign>0?1:0)],top=[0,y,0,0,sign,0,.026,.023,.024,0,-1]
   const rim=[]
   for(let j=0;j<20;j++){
     const t=Math.PI*.1*j,r=(k===5?1.12:k===0?2.91:2.41)*(.97+.08*seed(j+k))
     rim.push([r*cos(t),y+.08*seed(j),r*sin(t),0,sign,0,.065,.046,.039,0,-1])
   }
   if(sign===1)rim.reverse()
   fan(k,[top,...rim,rim[0]])
 }
 const g=new T.BufferGeometry()
 for(const [name,array,size] of [['position',v,3],['normal',n,3],['color',c,3],['slice34',d,2]])
   g.setAttribute(name,new T.Float32BufferAttribute(array,size))
 g.setIndex(idx)
 return g
}

function fractureMaterial(phase,scale,matrices){
 const m=new T.MeshStandardMaterial({vertexColors:true,metalness:.63,roughness:.43,color:0xbbc5d0,side:T.DoubleSide})
 m.customProgramCacheKey=()=> 'spire-fall34'
 m.onBeforeCompile=shader=>{
   shader.uniforms.slicePose={value:matrices}
   shader.uniforms.sliceScale={value:scale}
   shader.uniforms.phase34={value:phase}
   shader.vertexShader=`
     attribute vec2 slice34;
     uniform mat4 slicePose[${count}];
     uniform vec3 sliceScale,phase34;
   `+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`
     mat4 pose34=slicePose[int(slice34.x)];
     float angle34=slice34.y*phase34.x;
     float c34=cos(angle34),s34=sin(angle34);
     mat2 rot34=mat2(c34,s34,-s34,c34);
     vec3 objectNormal=normal;
     objectNormal.zx=rot34*objectNormal.zx;
     objectNormal=mat3(pose34)*(objectNormal/sliceScale);
   `)
   .replace('#include <begin_vertex>',`
     vec3 p34=position;
     p34.zx=rot34*p34.zx;
     if(slice34.y<0.)p34.y-=7.*phase34.z;
     if(slice34.y>.7)p34.y+=.36*sin(1.7*phase34.x);
     vec3 transformed=(pose34*vec4(p34*sliceScale,1.)).xyz;
   `)
 }
 return m
}

export function fallingTowers(scene,pylons,clock,hooks,bare){
 const ground=hooks.ground||(()=>0)
 const root=new T.Group();root.name='Breach / wreckage'
 root.userData.flood=scene.userData.flood
 const dust=wreckDust(root,ground)
 const models=[segmentTower(bare??pylons[0].geometry),segmentTower(pylons[6].geometry)]
 const gList=[],origin=new V(),velocity=new V(),axis=new V(),offset=new V(),foot=new V(),turn=new Q()
 const preflight=new T.Mesh(models[0],fractureMaterial(new V(),new V(1,1,1),Array.from({length:count},()=>new T.Matrix4())))
 preflight.visible=false
 const strikes=[]
 let budget=0,time=0,nextSound=0
 function drop(t,quality){
   if(!root.parent)scene.add(root)
   dust.light=quality==='low'||quality==='medium'
   const matrices=Array.from({length:count},()=>new T.Matrix4())
   const phase=clock.value.clone()
   const scale=new V(t.radius/5,t.height/55.5,t.radius/5)
   const m=fractureMaterial(phase,scale,matrices)
   const mesh=new T.Mesh(models[t.core?1:0],m)
   mesh.name='Spire debris '+t.id
   mesh.position.copy(t.pos)
   mesh.boundingSphere=new T.Sphere(new V(),t.height*2+165)
   root.add(mesh)
   const dir=new V(t.impactDir?.x||0,0,t.impactDir?.z||0)
   if(dir.lengthSq()<.001&&t.hitPoint)dir.subVectors(t.pos,t.hitPoint).setY(0)
   if(dir.lengthSq()<.001)dir.set(Math.sin(t.id*2.39),0,Math.cos(t.id*2.39))
   dir.normalize()
   const hinge=new V().crossVectors(ups,dir)
   const g={mesh,dir,hinge,scale,phase,core:t.core,base:t.pos.clone(),age:0,parts:[],matrices,places:[]}
   for(let k=0;k<count;k++){
     const y=center(k)*scale.y,l=(cuts[k+1]-cuts[k])*.5*scale.y,r=scale.x*radii[k]
     g.parts.push({k,y,l,r,release:.42+k*.115+.073*seed(k+t.id),p:g.base.clone().addScaledVector(ups,y),
       v:new V(),q:new Q(),w:new V(),probe:0,check:0,wall:0,age:0,trail:0,n:0,stop:false,wet:false,retired:false})
   }
   gList.push(g)
   dust.flare(t.hitPoint||origin.copy(g.base).addScaledVector(ups,t.height*.82),t.core?7:4)
 }
 function strike(g,p,r,d,n,land){
   if(g.places.length>=11||g.places.some(u=>u.distanceToSquared(p)<r*r*.52))return
   g.places.push(p.clone())
   strikes.push({p:p.clone(),r,d:d.clone(),n:n.clone(),land})
 }
 function damage(){
   while(budget>0&&strikes.length){
     const {p,r,d,n,land}=strikes.shift()
     hooks.crater?.(p,r,d,'tower')
     hooks.boom?.(p,n,r*.16)
     if(time>nextSound){hooks.impact?.(p,r);nextSound=time+.25}
     if(land)dust.scar(p,r*.84)
     else dust.flare(p,r*.57)
     budget--
   }
 }
 // On the last bounce, switch from cheap cylindrical collision to a true
 // support point on the frozen Blender mesh. Accumulate orientation once,
 // only scanning that part when it reaches rest, never for flight or idle.
 function seat(g,b){
   const {position,slice34}=g.mesh.geometry.attributes
   const {scale,phase}=g
   const local=axis.copy(ups).applyQuaternion(turn.copy(b.q).invert()).multiply(scale)
   let low=Infinity,previous=NaN,rx=0,rz=0,y=0
   for(let i=0;i<position.count;i++){
     if(slice34.getX(i)!==b.k)continue
     const speed=slice34.getY(i)
     if(speed!==previous){
       const c=cos(speed*phase.x),s=sin(speed*phase.x)
       rx=c*local.x-s*local.z
       rz=s*local.x+c*local.z
       y=speed<0?-7*phase.z:speed>.7?.36*sin(1.7*phase.x):0
       previous=speed
     }
     low=min(low,position.getX(i)*rx+(position.getY(i)+y)*local.y+position.getZ(i)*rz)
   }
   b.rest=b.floor-low-.04
 }
 function advance(g,b,dt){
   if(b.retired)return
   const {p,v,q,w,k}=b
   if(b.stop){
     if(abs(ground(p.x,p.z)-b.floor)<.55){
       const d=b.rest-p.y
       if(abs(d)<.005)p.y=b.rest
       else p.y+=d*(1-Math.exp(-11*dt))
       return
     }
     b.stop=false;b.n=1
   }
   b.age+=dt
   origin.copy(p)
   const attached=b.age<b.release&&!b.loose
   if(attached){
     // The leg buckles first. Faster-moving upper stages inherit the linear
     // velocity at the instant their joints part from the falling structure.
     const t=b.age,a=.055*t+.48*t*t,rate=.055+.96*t
     q.setFromAxisAngle(g.hinge,a)
     p.copy(g.base).addScaledVector(ups,cos(a)*b.y).addScaledVector(g.dir,sin(a)*b.y)
     v.copy(g.dir).multiplyScalar(min(42,rate*b.y*cos(a)))
     v.y=-sin(a)*rate*b.y
   }else{
     if(!b.loose){
       b.loose=true
       v.addScaledVector(g.hinge,seed(k)*5.5)
       v.y+=3.1+2*seed(k+1)
       w.copy(g.hinge).multiplyScalar(.64+.37*seed(k+6)).addScaledVector(g.dir,seed(k)*.41)
       w.y=seed(k+4)*.68
       dust.flare(origin.copy(p).addScaledVector(axis.copy(ups).applyQuaternion(q),-b.l),b.r*.72)
       origin.copy(p)
     }
     v.y-=(b.wet?5:21)*dt
     v.multiplyScalar(Math.exp(-(b.wet?.65:.16)*dt))
     p.addScaledVector(v,dt)
     const speed=w.length()
     if(speed>.0001)q.premultiply(turn.setFromAxisAngle(axis.copy(w).multiplyScalar(1/speed),dt*speed)).normalize()
   }
   if(b.wet){
     if(p.y<b.surface-b.r-b.l-6||b.age>21)b.retired=true
     return
   }
   if(b.age>7.5&&p.y<-55){b.retired=true;return}
   b.trail-=dt
   if(b.trail<=0&&k%2&&b.age<4){
     dust.smoke(p,b.r*.43);b.trail=dust.light?.24:.123
   }
   if(hooks.wall&&!b.n&&b.wall<2&&b.age>=b.probe){
     b.probe=b.age+.065
     velocity.subVectors(p,origin)
     const step=velocity.length()
     if(step>.002){
       velocity.multiplyScalar(1/step)
       const hit=hooks.wall(origin,velocity,step+min(b.l,b.r)*.88,.55)
       if(hit?.point&&!hit.ground&&!hit.moving&&hit.point.y>ground(hit.point.x,hit.point.z)+.6){
         b.wall++
         strike(g,hit.point,g.core?13.5:9.1,velocity,hit.normal||ups,false)
         if(!b.loose)b.release=0
         v.multiplyScalar(.79)
         if(hit.normal)v.addScaledVector(hit.normal,2)
       }
     }
   }
   if(attached)return
   // Project the leading face of a tilted cylinder onto the actual road.
   axis.copy(ups).applyQuaternion(q)
   const h=sqrt(max(0,1-axis.y*axis.y))
   offset.copy(axis).multiplyScalar(axis.y<0?b.l:-b.l)
   if(h>.025)offset.addScaledVector(velocity.copy(axis).multiplyScalar(axis.y).sub(ups),b.r/h)
   foot.copy(p).add(offset)
   const x=foot.x,z=foot.z,floor=ground(x,z),water=ground.isWater?.(x,z)??(floor<=-5)
   const surface=water?(scene.userData.flood?.level??floor):floor
   if(hooks.support&&foot.y>surface+.1&&v.y<0&&b.wall<2&&!b.n&&b.age>=b.check){
     b.check=b.age+.084
     const roof=hooks.support(origin.copy(foot).addScaledVector(ups,3),down,3.2)
     if(roof?.point&&roof.point.y>surface+.5){
       b.wall++;v.y*=.67
       strike(g,roof.point,g.core?13.5:9.1,down,roof.normal||ups,false)
     }
   }
   if(foot.y>surface+.002)return
   foot.y=surface
   if(water){
     b.wet=true;b.surface=surface;v.multiplyScalar(.42);v.y=min(v.y,-7);w.multiplyScalar(.46)
     dust.splash(foot,b.r*1.41)
     if(time>=nextSound){scene.userData.onBridgeImpact?.(foot,b.r,true);nextSound=time+.34}
     return
   }
   if(!b.n)strike(g,foot,g.core?14.1:9.45,down,ups,true)
   b.n++
   p.y=surface-offset.y+.01
   const speed=abs(v.y)
   v.y=speed*.21
   v.x*=.48;v.z*=.48
   w.multiplyScalar(.46)
   if(b.n>=4||speed<2.8){
     b.stop=true;b.floor=ground(p.x,p.z);w.setScalar(0);v.setScalar(0)
     seat(g,b)
   }
 }

 const one=new V(1,1,1),seen=new Set()
 let previous=null
 function remains(dt){
   if(!root.parent)return
   budget=2
   dt=min(.25,max(0,dt||0))
   time+=dt
   const steps=max(1,Math.ceil(dt*45))
   for(let i=gList.length-1;i>=0;i--){
      const g=gList[i]
      g.age+=dt
      for(const b of g.parts){
        for(let n=0;n<steps;n++)advance(g,b,dt/steps)
        if(b.retired)g.matrices[b.k].makeTranslation(0,-10000,0)
        else g.matrices[b.k].compose(origin.copy(b.p).sub(g.base),b.q,one)
      }
      g.mesh.material.emissive.setRGB(.63,.19,.04).multiplyScalar(Math.exp(-g.age*3))
      if(g.age>45||g.parts.every(b=>b.retired)){
        g.mesh.removeFromParent()
        g.mesh.material.dispose()
        gList.splice(i,1)
      }
   }
   damage()
   dust.update(dt)
   if(!gList.length&&!strikes.length&&!dust.count())root.removeFromParent()
 }
 function update(towers,age,quality){
   const dt=previous===null?0:age-previous
   previous=age
   for(const t of towers)if(t.hp<=0&&!seen.has(t.id)){
     seen.add(t.id)
     drop(t,quality)
   }
   remains(dt)
 }
 function reset(){
   previous=null;seen.clear();time=nextSound=0
   for(const g of gList){
     g.mesh.removeFromParent()
     g.mesh.material.dispose()
   }
   strikes.length=gList.length=0
   dust.reset()
   root.removeFromParent()
 }
 return {update,remains,reset,preflight,dispose(){reset();dust.dispose();for(const m of models)m.dispose()}}
}
