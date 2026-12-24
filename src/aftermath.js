import {instance} from './instances31.js'
import * as T from 'three'
import {rubbleScale} from './ruins.js'
const V=T.Vector3,rand=Math.random,spin=()=>rand()*2-1,PI=Math.PI
const clamp=T.MathUtils.clamp
function noiseMap(){
 const n=256,field=new Float32Array(256*256),data=new Uint8Array(n*n)
 for(let i=0;i<field.length;i++)field[i]=rand()
 function val(x,y,m){return field[(y&m)*256+(x&m)]}
 for(let i=0;i<n*n;i++){
   let f=0,weight=.53
   for(let j=4;j<=128;j*=2){
    let x=(i%n)*j/n,y=Math.floor(i/n)*j/n,k=Math.floor(x),l=Math.floor(y),m=j-1
    x-=k;y-=l;x*=x*(3-2*x);y*=y*(3-2*y)
    f+=weight*((val(k,l,m)*(1-x)+val(k+1,l,m)*x)*(1-y)+(val(k,l+1,m)*(1-x)+val(k+1,l+1,m)*x)*y)
    weight*=.49
   }
   data[i]=clamp((f-.5)*380+128,0,255)
 }
 const map=new T.DataTexture(data,n,n,T.RedFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
function haze(scene,land){
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const N=350,a=new T.InstancedBufferAttribute(new Float32Array(N*4),4),b=new T.InstancedBufferAttribute(new Float32Array(N*4),4)
 // The projection of a world-space axis shortens jets seen end on.
 // Jets and dust fronts still use the same draw as smoke and fire.
 const axis=new T.InstancedBufferAttribute(new Float32Array(N*2),2)
 geo.setAttribute('cloud',a);geo.setAttribute('params',b);geo.setAttribute('dustAxis',axis);geo.instanceCount=0
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{field:{value:noiseMap()},time:{value:0}},
 vertexShader:`attribute vec4 cloud,params;attribute vec2 dustAxis;
 varying vec2 uv0;varying vec4 par;varying float dist,visibility;
 void main(){
   vec4 center=modelViewMatrix*vec4(cloud.xyz,1.);
   float c=cos(params.x),s=sin(params.x);uv0=position.xy;par=params;dist=-center.z;
   // Limit screen coverage as we pass through a puff. A larger puff
   // needs to thin out further from the eye than a small one does.
   visibility=smoothstep(.57,1.92,dist/max(1.,cloud.w));
   vec2 offset=mat2(c,s,-s,c)*position.xy;
   vec2 stretch=(modelViewMatrix*vec4(dustAxis.x,0.,dustAxis.y,0.)).xy;
   center.xy+=(offset+stretch*dot(offset,stretch))*cloud.w;
   gl_Position=projectionMatrix*center;
 }`,
 fragmentShader:`varying vec2 uv0;varying vec4 par;varying float dist,visibility;
 uniform sampler2D field;uniform float time;
 void main(){
   vec2 uv=uv0;float fire=step(1.5,par.z);
   vec2 p=uv*vec2(1.18,1.)+vec2(par.w,par.w*.75)-vec2(.044,mix(.07,.88,fire))*time;
   float n=texture2D(field,p*.75).r;
   float fine=texture2D(field,p*2.+n*.18+vec2(0.,-.13*time)).r;
   float d=length(uv)*2.+.47*(n-.5)+.22*(fine-.5);
   float density=(1.-smoothstep(.31,1.,d))*(.32+.54*n+.25*fine);
   vec3 tint=mix(vec3(.32,.276,.239),vec3(.034,.031,.03),max(0.,par.z));
   vec3 rgb=tint*max(.35,(.67+.88*n+.4*uv.y+.2*fine));
   if(fire>.5){
     float fy=uv.y+.23;
     float fx=uv.x+.23*(n-.5)+.1*(fine-.5);
     float f=1.-length(vec2(fx*(3.25+3.35*fy),fy*1.54))+1.01*(n-.5)+.87*(fine-.5);
     density=smoothstep(.11,.42,f)*(1.-smoothstep(.37,.5,length(uv)))*smoothstep(-.44,-.13,fy);
     rgb=mix(vec3(1.12,.042,.007),vec3(5.,1.42,.09),smoothstep(.33,.86,f));
     rgb+=vec3(3.,2.,.7)*smoothstep(.93,1.25,f);
   }
   float fade=smoothstep(.27,2.,dist)*(1.-smoothstep(300.,670.,dist));
   if(fire<.5 && par.z>=0.){
     // Erode and shear the drifting column. Keep the two noise octaves
     // independent so the rotating quads never read as expanding discs.
     vec2 eddy=vec2(n-.5,fine-.5);
     vec2 q=uv+eddy*vec2(.34,.26);
     float shape=dot(q,q)*4.;
     float fray=smoothstep(.19,.71,n*.55+fine*.45);
     float border=1.-smoothstep(.32,.5,max(abs(uv.x),abs(uv.y)));
     density=(1.-smoothstep(.016,.86,shape))*border*(.14+.7*fray);
     fade*=visibility;
     // Suspended soot picks up skylight. Keep the denser centres at the
     // base of the fire, open up the ragged edges as they disperse.
     float soot=smoothstep(.66,.97,par.z);
     rgb=mix(rgb,vec3(.105,.114,.125)*(.74+.58*fine),soot*.82);
     density*=1.-.24*soot;
   }
   if(par.z<-.5){
     // Pale concrete in the jet, warmer dust further down the street.
     rgb=mix(vec3(.57,.54,.5),vec3(.46,.425,.39),step(par.z,-1.5))*(.53+.67*n+.45*fine);
     density*=smoothstep(.01,.19,.5-max(abs(uv.x),abs(uv.y)));
     fade*=smoothstep(1.7,7.,dist);
   }
   gl_FragColor=vec4(rgb,density*par.y*fade);
 }`})
 const obj=new T.Mesh(geo,mat)
 obj.name='Airborne dust';obj.frustumCulled=false;obj.renderOrder=3;scene.add(obj)
 const list=[]
 let movingDust=0
 function add(p,v,size,life,dark=0,alpha=.72){
   if(list.length>=N&&list.shift().dark<0)movingDust--
   const e={p,v,size,life,dark,alpha,age:0,turn:spin()*.35,rot:spin()*PI,seed:rand()*8}
   list.push(e)
   return e
 }
 function jet(p,x,z,speed,delay,low){
   if(movingDust>=64||list.length>=N-42)return
   const size=low?5.8+rand()*1.23:5.4+rand()*1.4
   const life=low?1.38+rand()*.63:.63+rand()*.29
   const e=add(p.clone(),new V(x,0,z),size,life,low?-2:-1,low?.52:.76)
   e.origin=p;e.speed=speed;e.age=-delay
   movingDust++
 }
 function update(dt,t,camera,flames){
   mat.uniforms.time.value=t
   let count=0
   function put(p,s,angle,alpha,type,seed,x=0,z=0){
     if(count>=N)return
     axis.setXY(count,x,z)
     a.setXYZW(count,p.x,p.y,p.z,s);b.setXYZW(count++,angle,alpha,type,seed)
   }
   list.sort((u,v)=>v.p.distanceToSquared(camera.position)-u.p.distanceToSquared(camera.position))
   for(let i=0;i<list.length;i++){
    let e=list[i];e.age+=dt
    const f=e.age/e.life
    if(f>=1){
      if(e.dark<0)movingDust--
      list.splice(i--,1);continue
    }
    if(f<=0)continue
    if(e.dark<0){
      // Integrate drag from launch, so the first frame after a long step
      // does not shoot the front past the wall. The two layers separate.
      const low=e.dark===-2,d=low?1.6:3.2
      const travel=e.speed*(1-Math.exp(-e.age*d))/d
      const r=e.size*(.16+.84*Math.sqrt(f))
      // The rear half of a fresh jet trails back to its opening. By
      // mid-flight the jet has detached and slows into a round puff.
      const tail=Math.max(0,1-f*f*1.6)
      const stretch=low?1.78-f*.67:Math.sqrt(Math.min(6,1.92*travel/r))*tail
      const opacity=e.alpha*Math.min(1,f*(low?10:17))*(1-f*f)*(1-f*.41)
      const {x,z}=e.v
      e.p.copy(e.origin).addScaledVector(e.v,low?travel:travel*(1-tail*.45))
      if(low){
        const y=land.ground(e.p.x,e.p.z)
        if(y<=-4.9&&(land.ground.isWater?.(e.p.x,e.p.z)??true))continue
        e.p.y=y+r*(.21+.19*f+.05*Math.sin(e.seed+f*10))
      }else e.p.y+=f*f*.56
      put(e.p,r,e.rot+f*(low?1.54:.71),opacity,e.dark,e.seed,(low?z:x)*stretch,(low?-x:z)*stretch)
      continue
    }
    e.p.addScaledVector(e.v,dt);e.v.multiplyScalar(Math.exp(-dt*1.7));e.v.y+=dt*(e.dark?3.9:1.55)
    e.v.x+=dt*1.6
    put(e.p,e.size*(.26+Math.sqrt(f)*.96),e.rot+e.turn*e.age,e.alpha*Math.min(1,f*28)*(1-f*f),e.dark,e.seed)
   }
   for(const e of flames){
     for(let i=0;i<3;i++){
       let size=e.scale*(1.9+.5*Math.sin(t*14.1+i*3.1))*(i?1:1.45)
       put(e.p.clone().add(new V(Math.sin(e.seed+i*2.1)*.39,size*.24,Math.cos(e.seed+i*2.1)*.39)),size,.1*Math.sin(t*5+i),Math.min(1,e.life*2),2,e.seed+i)
     }
   }
   geo.instanceCount=count;a.needsUpdate=b.needsUpdate=axis.needsUpdate=true
 }
 return {add,jet,update,clear(){list.length=movingDust=geo.instanceCount=0}}
}
export function aftermath(scene,land,blocks,audio,city){
 const N=3300
 // The empty pool participates in the hangar preflight shader compilation.
 let mesh=null,index=0,t=0,last=-1,waterAt=-1,landAt=-1,live=[],flames=[]
 const temp=new T.Object3D(),colors=[0x756760,0x645451,0x968879,0xafa591,0x443d3c,0x484441,0x946454,0x6a6b69,0xbfae98].map(c=>new T.Color(c))
 const cloud=haze(scene,land)
 const lights=Array.from({length:3},()=>{const l=new T.PointLight(0xff7629,0,10,1.65);scene.add(l);return l})
 function allocate(){
  const geo=new T.DodecahedronGeometry(1,0),v=geo.attributes.position
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i),k=.98+.22*Math.sin(3*x+15*y+92*z)
    v.setXYZ(i,Math.sign(x)*Math.pow(Math.abs(x),.65)*k,Math.sign(y)*Math.pow(Math.abs(y),.6)*k,z*k)
  }
  geo.computeVertexNormals()
  const mat=new T.MeshLambertMaterial()
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 fragLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfragLocal=position;')
   shader.fragmentShader='varying vec3 fragLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float rg=fract(sin(dot(floor(fragLocal*20.),vec3(7.7,288.7,38.3)))*1531.6);
    diffuseColor.rgb*=(.36+rg*.8)*(.8+.24*fragLocal.y);`)
  }
  mesh=new T.InstancedMesh(geo,mat,N);mesh.frustumCulled=false;mesh.receiveShadow=true
  mesh.setColorAt(0,colors[0])
  mesh.name='Impact chips'
  mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh)
 }
 allocate()
 function scatter(p,n,size,count,heavy){
  for(let i=0;i<count;i++){
   const k=live.length<N?live.length:index++%N
   const item=live[k]??(live[k]={p:new V(),v:new V(),s:new V(),order:new V(),spin:new V()})
   const vel=item.v.set(spin(),spin()*.66+.44,spin()).multiplyScalar(5+11*rand())
   vel.addScaledVector(n,4+10*rand())
   const r=(.044+.52*rand()**4)*size
   item.p.set(spin(),spin(),spin()).multiplyScalar(heavy?size*4:1.8*size).add(p)
   item.spin.set(spin(),spin(),spin()).multiplyScalar(9/(.6+r))
   item.s.set(r,r*(.27+rand()*.45),r*(.58+rand()*.44))
   item.order.set(rand(),rand(),rand())
   item.rest=false
   mesh.setColorAt(k,colors[Math.floor(rand()*colors.length)])
  }
  mesh.count=live.length;mesh.instanceColor.needsUpdate=true
 }
 const down=new V(0,-1,0)
 function ember(p,scale,vehicle=null){
   if(flames.some(f=>f.p.distanceToSquared(p)<1.9))return
   if(flames.length>=14)flames.splice(3,1)
   flames.push({p,vehicle,scale,life:6+rand()*8,seed:rand()*4,next:0})
 }
 // A fast pass through a facade blows the dust away from the pilot.
 // Keep the line of sight clear, and leave broken glass rather than fire.
 function breach(p,d){
   const side=new V(d.z,0,-d.x)
   if(side.lengthSq()<.05)side.set(1,0,0)
   side.normalize()
   const top=new V().crossVectors(d,side)
   for(let j=0;j<8;j++){
     const a=j*.785398+spin()*.35
     const edge=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(top,Math.sin(a))
     const start=p.clone().addScaledVector(edge,2.1+rand()*.84)
     const v=edge.clone().multiplyScalar(5+rand()*5).addScaledVector(d,7+rand()*15)
     cloud.add(start,v,1.7+rand()*2.2,.43+rand()*.42,.16,.43)
     scatter(start,edge,.49,4,false)
   }
 }
 function hit(p,n,intensity=1,force=false){
   if(t-last<.068&&!force)return
   last=t
   const size=clamp(intensity,.62,2.4)
   scatter(p,n,size,Math.ceil(43*size),false)
   const low=p.y<1
   for(let k=0;k<8*size;k++){
    const v=new V(spin()*7,rand()*8,spin()*7).addScaledVector(n,rand()*10)
    const start=p.clone().addScaledVector(v,.13)
    cloud.add(start,v, (4+rand()*8)*size,1.17+rand()*1.7,k%4===0?.85:rand()*.32,.75)
   }
   for(let j=0;j<3;j++){
    const start=p.clone().addScaledVector(n,-1.36).add(new V(spin()*2,.4,spin()*2).multiplyScalar(size))
    const floor=blocks.ray(start,down,16*size)
    if(floor&&floor.distance>.1)ember(floor.point.clone().addScaledVector(floor.normal,.12),1.25+rand()*.92)
    else if((low||p.y<11)&&j===0&&!(land.ground.isWater?.(start.x,start.z)??(land.ground(start.x,start.z)<=-5)))ember(start.setY(land.ground(start.x,start.z)+.1),1.4)
   }
 }
 scene.userData.onWreck=(first,live)=>{
   ember(first.clone(),1.1,live||first)
   scene.userData.alarm?.(first,34)
   audio.impact(false)
 }
 scene.userData.onPostImpact=p=>{
   scene.userData.alarm?.(p,13)
   for(let i=0;i<4;i++){
     cloud.add(p.clone(),new V(spin()*2,rand()*1.7,spin()*2),1.1+rand()*1.5,.51+rand()*.32,.26,.38)
   }
 }
 // Eject a second, low fan from each independent point of contact.
 // The far side stays readable while the street-facing wave rolls outward.
 scene.userData.onBridgeImpact=(p,w,water)=>{
   if(water){
     if(t<waterAt)return
     waterAt=t+.18
     audio.impact(w>5,'water')
   }else if(t>=landAt){
     landAt=t+.15
     audio.impact(w>5)
   }
 }
 // Nearby contacts share one vent for a moment. A falling tower can
 // report dozens of contacts at once. Keep the next storey visible.
 const recent=[]
 let vents=6,shears=7
 scene.userData.onFloorPressure=(p,w,{dir,speed,width=w,ground})=>{
   if(vents<1)return
   const length=Math.hypot(dir.x,dir.z)
   if(!(length>.001&&speed>0))return
   const x=dir.x/length,z=dir.z/length
   const span=clamp(width,2,27),spacing=Math.min(8,span*.58)
   if(recent.some(q=>t-q.at<.11&&Math.abs(q.p.y-p.y)<2&&q.x*x+q.z*z>.55&&q.p.distanceToSquared(p)<spacing*spacing))return
   if(recent.length>=8)recent.shift()
   recent.push({at:t,p:p.clone(),x,z});vents--
   const count=span<5?1:span<12?2:3
   const launch=10+clamp(speed,3,44)*.46
   for(let j=0;j<count;j++){
     const lane=(j-(count-1)*.5)*Math.min(5,span/count)+spin()*.21
     const mouth=p.clone().addScaledVector(new V(z,0,-x),lane)
     mouth.y+=.53+rand()*.49
     const delay=j*.021+rand()*.013
     cloud.jet(mouth,x,z,launch*(.88+.24*rand()),delay,false)
     if(ground)cloud.jet(mouth,x,z,launch*(.68+.21*rand()),delay+.044,true)
   }
 }
 scene.userData.onFloorShear=(p,d,frame)=>{
   if(shears<1)return
   shears--
   const velocity=new V(spin()*3,1+rand()*2,spin()*3).addScaledVector(d,2.4)
   cloud.add(p.clone(),velocity,frame?4:6,.41+rand()*.49,.1,.36)
 }
 scene.userData.onFloorImpact=(p,w,heading,equipment,bridge=false)=>{
   city.strikeLamps?.(p,equipment?3.5:clamp(w*.42,4,20),heading)
   if(bridge)scatter(p,heading,clamp(w/9,.4,1.3),Math.ceil(clamp(w*1.6,4,16)),false)
   const scale=clamp(w/38,.48,1.26)
   const theta=Math.atan2(heading.x,heading.z)
   for(let j=0;j<(bridge?3:2);j++){
     const a=theta+spin()*(j%3===0?PI:1.55)
     const dir=new V(Math.sin(a),0,Math.cos(a))
     const start=p.clone().addScaledVector(dir,scale*(2+rand()*5))
     start.y+=.4+rand()*1.5
     const v=dir.multiplyScalar(scale*(18+rand()*21)).setY(2+rand()*7)
     if(bridge)cloud.add(start,v,(7+rand()*12)*scale,1.7+rand()*1.7,j%3===0?.58:rand()*.23,.55)
     else cloud.add(start,v.multiplyScalar(.57),(3+rand()*5)*scale,.84+rand()*.62,.23,.33)
   }
 }
 scene.userData.onCollapse=(p,w,phase)=>{
   scene.userData.alarm?.(p,40+Math.min(w*.64,90))
   const size=clamp(w/12,1.3,3.8)
   const opening=phase==='release'
   if(p.y<24)city.gust(p,Math.min(58,w*.81))
   scatter(p,new V(0,.5,0),size*.67,Math.ceil(size*(opening?36:20)),true)
   const n=opening?9:10
   const street=!opening&&p.y<land.ground(p.x,p.z)+1.6
   for(let i=0;i<n;i++){
    const a=2*PI*i/n+spin()*.15
    const v=new V(Math.sin(a),0,Math.cos(a))
    const point=p.clone().addScaledVector(v,size*(.82+rand()))
    if(street){
      cloud.jet(point,v.x,v.z,size*(3.25+rand()*2),rand()*.075,true)
    }else{
      point.y+=.36+rand()*1.38
      v.multiplyScalar(size*(2.5+rand()*4)).setY(1+rand()*3)
      cloud.add(point,v,(1.2+rand()*1.6)*size,.85+rand()*.7,rand()*.25,.35)
    }
   }
   audio.collapse(size)
 }
 function update(dt,camera){
  t+=dt
  vents=Math.min(6,vents+dt*12);shears=Math.min(7,shears+dt*18)
  let dirty=false
  for(let i=live.length-1;i>=0;i--){
   const e=live[i]
   if(e.rest){
     const k=rubbleScale(t-e.rest,e.seed)
     if(k===1)continue
     if(!k){
       const tail=live.pop()
       if(i<live.length){
         live[i]=tail
         mesh.instanceMatrix.copyAt(i,mesh.instanceMatrix,live.length)
         mesh.instanceColor.copyAt(i,mesh.instanceColor,live.length)
         mesh.instanceColor.needsUpdate=dirty=true
       }
       mesh.count=live.length
       continue
     }
     temp.position.copy(e.p);temp.rotation.set(e.order.x,e.order.y,e.order.z)
     temp.scale.copy(e.s).multiplyScalar(k);temp.position.y-=(1-k)*e.s.y*.73
     temp.updateMatrix();instance(mesh,i,temp.matrix);dirty=true
     continue
   }
   e.v.y-=24*dt;e.p.addScaledVector(e.v,dt);e.order.addScaledVector(e.spin,dt)
   const ground=land.ground(e.p.x,e.p.z)
   if(e.p.y<ground+e.s.y*.7){
     e.p.y=ground+e.s.y*.73
     e.v.multiplyScalar(.48);e.v.y*=-.52;e.spin.multiplyScalar(.58)
     if(e.v.y<1.6){
       e.rest=t;e.seed=i;e.order.x=spin()*.35;e.order.z=spin()*.39
       if(ground<=-4.9&&(land.ground.isWater?.(e.p.x,e.p.z)??true)){e.s.setScalar(0);e.rest=t-28}
     }
   }
   temp.position.copy(e.p);temp.rotation.set(e.order.x,e.order.y,e.order.z);temp.scale.copy(e.s)
   temp.updateMatrix();instance(mesh,i,temp.matrix);dirty=true
  }
  if(dirty)mesh.instanceMatrix.needsUpdate=true
  for(let j=flames.length-1;j>=0;j--){
   const f=flames[j]
   if(f.vehicle?.extinguished){flames.splice(j,1);continue}
   if(f.vehicle)f.p.copy(f.vehicle)
   f.life-=dt;f.next-=dt
   if(f.life<=0){flames.splice(j,1);continue}
   if(f.next<=0){
    if(!f.vehicle&&f.p.y>.4&&!blocks.ray(f.p,down,.48)){flames.splice(j,1);continue}
    cloud.add(f.p.clone().add(new V(spin()*.43,1.1,spin()*.43)),new V(.55+spin()*.5,4.7+rand()*3,spin()),f.scale*(2.9+rand()*2),2.3+rand()*1.3,.97,.48)
    f.next=.22+rand()*.19
   }
  }
  lights.forEach((l,i)=>{
    const a=flames[flames.length-i-1]
    if(!a){l.intensity=0;return}
    l.position.copy(a.p);l.position.y+=1.2;l.intensity=(36+Math.sin(t*9.5+3*i)*8)*a.scale*Math.min(1,a.life)
  })
  cloud.update(dt,t,camera,flames)
 }
 function reset(){
   index=mesh.count=recent.length=0;waterAt=landAt=last=-1;vents=6;shears=7
   live.length=flames.length=0;cloud.clear();lights.forEach(l=>l.intensity=0)
 }
 return {hit,breach,update,reset}
}
