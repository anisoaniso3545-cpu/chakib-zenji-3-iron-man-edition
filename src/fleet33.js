import * as T from 'three'
import {polish} from './titanSurface.js'
const inspection={capital:171,bike:36,fighter:84,spear:21,blade:21,archer:21}
import {readUnit} from './fleet33-loader.js'
import {poseUnit,channelCount} from './fleet33-models.js'

const capacity={spear:10,blade:10,archer:10,bike:8,fighter:7,capital:14}
const visibility={spear:430,blade:430,archer:430,bike:820,fighter:1400,capital:2400}
const highDetail={spear:67,blade:67,archer:67,bike:95,fighter:210,capital:580}
const density={ultra:1,high:.83,medium:.59,low:.36}
const identity=new T.Matrix4()
export {fleetSpine33,fleetBay33} from './fleet33-craft.js'

// One floating-point palette per species. The same row drives every
// independently posed rigid plate on one character (including its rider).
// Texture fetches take place in the vertex shader, never per fragment.
function alloy(bones,kind,fine){
 const Material=fine?T.MeshPhysicalMaterial:T.MeshStandardMaterial
 const m=new Material({name:'Meridian / rift alloy',vertexColors:true,
   roughness:.49,metalness:.47})
 if(fine){m.clearcoat=.38;m.clearcoatRoughness=.165}
 m.onBeforeCompile=shader=>{
   shader.uniforms.riftBones={value:bones}
   shader.vertexShader=`
     uniform highp sampler2D riftBones;
     attribute vec3 riftPart;
     attribute vec3 riftState;
     varying vec4 riftLight;
   `+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`
      int idx=3*int(riftPart.x);
      vec4 r0=texelFetch(riftBones,ivec2(idx,gl_InstanceID),0);
      vec4 r1=texelFetch(riftBones,ivec2(idx+1,gl_InstanceID),0);
      vec4 r2=texelFetch(riftBones,ivec2(idx+2,gl_InstanceID),0);
      vec3 objectNormal=vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal));
      riftLight=vec4(riftPart.y*riftState.y,riftPart.z,riftState.x,riftState.z);
    `)
    .replace('#include <begin_vertex>',`
      vec4 bp=vec4(position,1.);
      vec3 transformed=vec3(dot(r0,bp),dot(r1,bp),dot(r2,bp));
    `)
   shader.fragmentShader='varying vec4 riftLight;\n'+shader.fragmentShader
    .replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=mix(.06,.97,riftLight.y);
      roughnessFactor=mix(.62,.165,riftLight.y);
    `)
    .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*riftLight.x+vec3(1.,.51,.23)*riftLight.z;
      if(riftLight.w<0.){
        // Screen-door dissolve of cooled wreckage. Never scale the physical hull.
        float screenNoise=fract(52.982*.999*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(screenNoise < -riftLight.w-1.)discard;
        diffuseColor.rgb*=.57;
        roughnessFactor=min(.82,roughnessFactor+.21);
      }else totalEmissiveRadiance+=vec3(.16,.88,1.)*riftLight.w;
    `)
 }
 m.customProgramCacheKey=()=>fine?'rift33Metal':'rift33Distance'
 return fine?polish(m,{scale:kind==='capital'?.51:kind==='fighter'?1.5:6.8,strength:1}):m
}

function geometry(model,limit){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(model.pos,3))
 g.setAttribute('normal',new T.BufferAttribute(model.norm,3,true))
 g.setAttribute('color',new T.BufferAttribute(model.tint,3,true))
 g.setAttribute('riftPart',new T.BufferAttribute(model.part,3))
 g.setAttribute('riftState',new T.InstancedBufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage))
 g.setIndex(new T.BufferAttribute(model.idx,1))
 g.computeBoundingSphere()
 return g
}

// Detached masks and vanes share the live hull's vertex buffers. Their
// index buffer skips the entire spine, head and all undamaged plates.
function shells(source,limit){
 const g=new T.BufferGeometry(),idx=source.index.array,subset=[]
 for(const key of ['position','normal','color','riftPart'])g.setAttribute(key,source.attributes[key])
 const part=source.attributes.riftPart.array
 for(let j=0;j<idx.length;j+=3){
   const b=part[3*idx[j]]
   if(b===13||b===14||b===17||b===18)subset.push(idx[j],idx[j+1],idx[j+2])
 }
 g.setIndex(subset)
 g.setAttribute('riftState',new T.InstancedBufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage))
 g.boundingSphere=source.boundingSphere.clone()
 return g
}
function createBatch(root,kind,fine,source){
 const limit=capacity[kind]
 const data=new Float32Array(limit*channelCount*12)
 const bones=new T.DataTexture(data,3*channelCount,limit,T.RGBAFormat,T.FloatType)
 bones.name='Rift / '+kind
 const g=source?shells(source,limit):geometry(readUnit(kind,fine),limit)
 const material=alloy(bones,kind,fine)
 const mesh=new T.InstancedMesh(g,material,limit)
 mesh.name=(source?'Rift armor':kind)+(fine==='hero'?' • inspection':fine?' • detail':' • horizon')
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.count=0;mesh.visible=false
 mesh.receiveShadow=true
 mesh.boundingSphere=new T.Sphere()
 root.add(mesh)
 return {mesh,bones,g,state:g.attributes.riftState,data,limit,material,kind,fine,extra:0}
}

function commit(b){
 const {mesh,bones,state}=b
 mesh.visible=mesh.count>0
 if(mesh.visible){
   mesh.instanceMatrix.needsUpdate=state.needsUpdate=bones.needsUpdate=true
   mesh.computeBoundingSphere()
   mesh.boundingSphere.radius+=b.kind==='capital'?b.extra+14:b.kind==='fighter'?4:2.5
 }
}
function disposeBatch(b){
 b.mesh.removeFromParent()
 b.bones.dispose();b.g.dispose();b.material.dispose();b.mesh.dispose()
}

function shadowPool(root){
 const geo=new T.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
   vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;void main(){float a=1.-smoothstep(.0,1.,dot(v,v));gl_FragColor=vec4(.018,.012,.034,.56*a*a);}'
 })
 const mesh=new T.InstancedMesh(geo,mat,capacity.blade+capacity.archer+capacity.spear)
 mesh.name='Contact / Rift';mesh.count=0;mesh.visible=false;mesh.frustumCulled=false
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 root.add(mesh)
 return mesh
}

export function fleet33(scene){
 const root=new T.Group()
 root.name='Rift / Host'
 scene.add(root)
 const groups=new Map(),shade=shadowPool(root)
 const pose=new T.Matrix4(),euler=new T.Euler(0,0,0,'YXZ')
 const joints=Array.from({length:channelCount},()=>new T.Matrix4())
 let phases=new WeakMap()
 let clock=0,visible=0,triangles=0,draws=0
 function get(kind,fine,plates=false){
   const key=(fine==='hero'?kind+'-hero':fine?kind:kind+'-lod')+(plates?'-plates':'')
   let batch=groups.get(key)
   if(!batch){batch=createBatch(root,kind,fine,plates?get(kind,fine).g:null);groups.set(key,batch)}
   return batch
 }
 function reset(){
   for(const {mesh} of groups.values()){mesh.count=0;mesh.visible=false}
   phases=new WeakMap();shade.visible=false;shade.count=0;clock=visible=triangles=draws=0
 }
 function update(dt,units,playerPos,quality='ultra',wrecks=[]){
   clock+=dt;visible=triangles=draws=shade.count=0
   for(const b of groups.values()){b.mesh.count=0;b.extra=0}
   const detail=density[quality]??1
   // No third tier in a pile-up. Fall back together so there is no
   // order-dependent flicker when a fresh wave joins the same brawl.
   let close=0
   if(detail>.4)for(const u of units){
     if(!u.pos||u.death>=1)continue
     const range=inspection[u.kind]*detail
     if(!playerPos||(u.pos.x-playerPos.x)**2+(u.pos.y-playerPos.y)**2+(u.pos.z-playerPos.z)**2<range*range)close++
   }
   const inspect=detail>.4&&close<=Math.ceil(10*detail)
   for(let slot=0;slot<units.length+wrecks.length;slot++){
     const wreck=slot>=units.length
     const u=wreck?wrecks[slot-units.length]:units[slot]
     if(!wreck)u.visible34=false
     const {kind,pos}=u
     if(!pos||!Object.hasOwn(capacity,kind)||u.death>=1)continue
     const d=playerPos?Math.hypot(pos.x-playerPos.x,pos.y-playerPos.y,pos.z-playerPos.z):0
     if(d>visibility[kind])continue
     const fine=!wreck&&inspect&&d<inspection[kind]*detail?'hero':d<highDetail[kind]*detail
     const b=get(kind,fine,wreck&&!u.dead),i=b.mesh.count
     if(wreck)b.extra=Math.max(b.extra||0,u.extent34||0)
     if(i>=b.limit)continue
     const death=T.MathUtils.clamp(u.death||0,0,1)
     const scale=kind==='capital'?1:Math.max(.001,1-T.MathUtils.smoothstep(death,.47,1))
     const air=kind==='capital'||kind==='fighter'||kind==='bike'
     // The wreck palette already contains the world rotation of each
     // fragment. Its instance supplies only the common floating origin.
     const fall=death*death
     if(wreck)pose.identity()
     else{
       pose.makeRotationFromEuler(euler.set((air?u.pitch||0:0)+fall*.46,u.yaw||0,(u.roll||0)+fall*(air?1.1:0),'YXZ'))
       pose.scale(tmpScale.setScalar(scale))
     }
     pose.setPosition(pos.x,pos.y-(air?fall*(kind==='capital'?6:1.75):0),pos.z)
     if(!wreck){
       u.visible34=true
       u.matrix34??=new T.Matrix4()
       u.matrix34.copy(pose);u.lod34=fine
     }
     b.mesh.setMatrixAt(i,pose)
     b.mesh.count++;if(!wreck)visible++
     if(!air&&d<93*detail&&shade.count<shade.instanceMatrix.count){
       pose.makeScale(scale*1.82,1,scale*1.22).setPosition(pos.x,pos.y+.032,pos.z)
       shade.setMatrixAt(shade.count++,pose)
     }
     const peak=Math.max(0,1-Math.abs(.5-(u.attack||0))*4)
     b.state.setXYZ(i,Math.min(1,u.flash||0)*(kind==='capital'?.36:1),(.86+.14*Math.sin(clock*4+(u.seed||0))+peak*1.28)*(1-death),Math.sin(death*Math.PI)*1.6)
     for(const j of joints)j.copy(identity)
     let step=0
     if(!air){
       step=(phases.get(u)??(u.seed||0))+dt*Math.min(15,Math.abs(u.speed||0)*2.85)
       phases.set(u,step)
     }
     if(wreck){
       b.state.setXYZ(i,0,u.heat34||0,-1-u.fade34)
     }else{
       poseUnit(joints,u,clock,death,step)
       u.joints34??=joints.map(()=>new T.Matrix4())
       for(let j=0;j<channelCount;j++)u.joints34[j].copy(joints[j])
     }
     let off=i*channelCount*12
     for(const j of (wreck?u.matrices34:joints)){
       const e=j.elements
       for(let r=0;r<3;r++) {
         b.data[off++]=e[r];b.data[off++]=e[4+r];b.data[off++]=e[8+r];b.data[off++]=e[12+r]
       }
     }
   }
   for(const b of groups.values()){
     commit(b)
     if(b.mesh.visible){triangles+=b.mesh.count*b.g.index.count/3;draws++}
   }
   shade.visible=shade.count>0
   if(shade.visible){shade.instanceMatrix.needsUpdate=true;draws++;triangles+=2*shade.count}
 }
 const tmpScale=new T.Vector3()
 function dispose(){
   reset();root.removeFromParent()
   for(const b of groups.values())disposeBatch(b)
   groups.clear();shade.geometry.dispose();shade.material.dispose();shade.dispose()
 }
 function prime(){
   // Represent each unique shader permutation once. Higher resolution
   // inspection geometry is still decoded only when actually approached.
   get('bike',false);get('capital',true);get('fighter',true);get('bike',true)
 }
 return {root,prime,update,reset,dispose,stats:()=>({visible,triangles,draws})}
}
