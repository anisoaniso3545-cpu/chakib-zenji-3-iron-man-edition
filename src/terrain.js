import {bankGeometry} from './paving29.js'
import * as T from 'three'
import {paintGardens} from './parks.js'
// Keep each pristine bank in one draw. Only a block that took a hit gets
// a metre grid. Its heights drive the surface, the pilot and ground queries.
export function terrain(scene,city){
 const cap=768,stones=[],pose=new T.Object3D(),tint=new T.Color()
 const rubble=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.94,flatShading:true}),cap)
 rubble.name='Broken roadbed';rubble.receiveShadow=true;rubble.frustumCulled=false
 rubble.count=0;rubble.setColorAt(0,tint);scene.add(rubble)
 let cursor=0
 function spoil(point,size){
   let seed=(point.x*319+point.z*175+ground.revision*829)|0
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   const stamp=(a,i)=>{
     const {x,z,r,yaw,pitch,aspect}=a,h=ground(x,z)
     pose.position.set(x,h+.013,z)
     pose.rotation.set(pitch,yaw,(i%7-3)*.14)
     pose.scale.set(r*(1.15+aspect),r*(h<-.8?.68:.33),r*.79)
     pose.updateMatrix()
     rubble.setMatrixAt(i,pose.matrix)
     tint.setHex(h< -4.1?0x655e5b:h<-.6?0x875739:i%6?0x414043:0x938e84)
     rubble.setColorAt(i,tint.multiplyScalar(.72+.13*(i%5)))
   }
   for(let i=0;i<stones.length;i++){
     const a=stones[i]
     if((a.x-point.x)**2+(a.z-point.z)**2<(size+1.6)**2)stamp(a,i)
   }
   const n=Math.min(135,Math.ceil(size*8))
   for(let j=0;j<n;j++){
     const yaw=rand()*6.2832,d=size*(j%3?.83+.24*rand():.74*Math.sqrt(rand()))
     const x=point.x+d*Math.cos(yaw),z=point.z+d*Math.sin(yaw)
     if(!find(x,z))continue
     const i=cursor++%cap
     const a=stones[i]={x,z,yaw,pitch:rand()*.77-.39,aspect:rand(),r:.068+Math.min(.48,size*.048)*rand()**2}
     stamp(a,i)
   }
   rubble.count=stones.length;rubble.instanceMatrix.needsUpdate=rubble.instanceColor.needsUpdate=true
 }
 const material=city.pavement, original=city.ground
 const banks=[],tiles=new Map(),n=104,stride=n+1
 if(!material)throw Error('Missing ground material')
 scene.traverse(m=>{if(m.material===material&&m.geometry.parameters?.width===1664)banks.push(m)})
 const soil=material.clone()
 soil.name='divot';city.divot=soil
 // Reuse the aggregate from the fallen slabs. Sample in world space so that
 // cuts crossing district boundaries and repeated strikes keep the same seams.
 const gardenTest=city.parks?.length?'all(lessThan(abs(vGarden-.5),vec2(.5)))':'false'
 soil.onBeforeCompile=shader=>{
   shader.uniforms.cutStone={value:scene.userData.concreteMap??material.map}
   shader.vertexShader='varying vec3 vRoad;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoad=(modelMatrix*vec4(position,1.)).xyz;')
   shader.fragmentShader='varying vec3 vRoad; uniform sampler2D cutStone;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec2 rockUV=vRoad.xz;
     vec2 dxRock=dFdx(rockUV),dzRock=dFdy(rockUV);
     float gouge=-vRoad.y;
     if (${gardenTest}) {
       float grit=fract(sin(dot(floor(vRoad.xz*16.),vec2(2.07,4.183)))*2431.41);
       float cut=smoothstep(.012,.36,gouge);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.054,.042,.036)*(.4+grit*.78),cut);
       diffuseColor.rgb*=1.-.46*smoothstep(.2,2.5,gouge);
     } else if (gouge>.006) {
       float dust=textureGrad(cutStone,rockUV/71.,dxRock/71.,dzRock/71.).r;
       float rock=textureGrad(cutStone,rockUV.yx/19.,dxRock.yx/19.,dzRock.yx/19.).r;
       float grainy=textureGrad(cutStone,rockUV/4.7,dxRock/4.7,dzRock/4.7).r;
       // Rotated fracture cells leave chips of sidewalk between the dust bands.
       vec2 tileUV=mat2(.81,.59,-.59,.81)*rockUV;
       vec2 slabUV=tileUV*vec2(.57,.83)+vec2(dust,rock)*.17;
       vec2 cell=floor(slabUV);
       vec3 rnd=fract(cell.xyx*vec3(.1031,.1030,.0973));
       rnd+=dot(rnd,rnd.yzx+33.33);
       vec2 chip=fract((rnd.xx+rnd.yz)*rnd.zy);
       vec2 face=fract(slabUV)-.5;
       vec2 bevel=abs(face+vec2(face.y,-face.x)*(chip.y-.5)*1.12);
       float rim=max(max(bevel.x,bevel.y*(.69+chip.x*.8)),face.x*(chip.x-.5)*3.+face.y*1.25);
       float gritSize=.125+.27*chip.y;
       float crack=smoothstep(gritSize-.062,gritSize,rim);
       float exposed=smoothstep(.42,.91,chip.x)*smoothstep(.19,.62,rock);
       float broken=exposed*(1.-crack);
       float lip=.19+1.12*dust+1.43*rock+.97*broken;
       float bare=smoothstep(.038*lip,.42*lip,gouge);
       float depth=smoothstep(.34,4.35,gouge);
       vec3 ash=mix(vec3(.046,.036,.027),vec3(.235,.205,.168),smoothstep(.21,.89,dust*.56+rock*.44));
       ash*=(.45+1.03*grainy)*mix(vec3(1.),vec3(.65,.56,.52),depth);
       ash*=1.-.33*exposed*(1.-smoothstep(gritSize,gritSize+.09,rim));
       ash=mix(ash,vec3(.156,.148,.137)*(.11+.61*dust+.57*grainy+.41*face.x),broken);
       ash*=1.-.13*depth;
       diffuseColor.rgb=mix(diffuseColor.rgb,ash,bare);
     }
     // The cut face reads in metres. Stratify along height, with aggregate
     // across steep walls as well as the horizontal floor.
     if(gouge>.1){
       vec2 section=vec2(dot(vRoad.xz,vec2(.73,.68)),gouge);
       vec3 stone=texture2D(cutStone,section*.28).rgb;
       float layer=gouge+.19*sin(section.x*1.17)+.46*(stone.r-.42);
       float bedding=fract(layer*1.7+.13*sin(section.x*3.));
       float split=smoothstep(.04,.16,bedding);
       vec3 shale=mix(vec3(.18,.093,.048),vec3(.076,.085,.097),smoothstep(3.3,4.2,layer));
       shale=mix(shale,vec3(.146,.139,.129),smoothstep(6.7,7.3,layer));
       shale*=mix(.48,1.,split)*(.51+1.24*stone.r);
       diffuseColor.rgb=mix(diffuseColor.rgb,shale,.84*smoothstep(.66,1.58,layer));
       diffuseColor.rgb*=1.-.44*smoothstep(5.,9.7,gouge);
     }`)
 }
 const key=(x,z)=>x+16*z
 // A crater only affects faces incident on the displaced vertices. Rebuild
 // their one-ring normals, taking unchanged neighbour faces into account.
 // The unit grid's triangles are (a,b,d) and (b,c,d) in row order a,d/b,c.
 const sums=new Float32Array(3*stride*stride)
 function accumulate(i,x,z){
   sums[i*3]+=x
   sums[i*3+1]++
   sums[i*3+2]+=z
 }
 function refresh(tile,minX,minZ,maxX,maxZ){
   const pos=tile.position,normal=tile.mesh.geometry.attributes.normal
   const x0=Math.max(0,minX-1),z0=Math.max(0,minZ-1)
   const x1=Math.min(n,maxX+1),z1=Math.min(n,maxZ+1)
   sums.fill(0,z0*stride*3,(z1+1)*stride*3)
   for(let z=Math.max(0,z0-1);z<=Math.min(n-1,z1);z++)
   for(let x=Math.max(0,x0-1);x<=Math.min(n-1,x1);x++){
     const a=z*stride+x,b=a+stride,c=b+1,d=a+1
     const ax=pos.getY(a)-pos.getY(d),az=pos.getY(a)-pos.getY(b)
     const cx=pos.getY(b)-pos.getY(c),cz=pos.getY(d)-pos.getY(c)
     accumulate(a,ax,az);accumulate(b,ax,az);accumulate(d,ax,az)
     accumulate(b,cx,cz);accumulate(c,cx,cz);accumulate(d,cx,cz)
   }
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
     const i=z*stride+x,j=i*3
     const a=sums[j],b=sums[j+1],c=sums[j+2],len=Math.sqrt(a*a+b*b+c*c)
     normal.setXYZ(i,a/len,b/len,c/len)
   }
   // Preserve separate updates made before a render (e.g. simultaneous
   // impacts) while letting the renderer coalesce overlapping row ranges.
   for(const attr of [pos,normal]){
     attr.addUpdateRange(z0*stride*3,(z1-z0+1)*stride*3)
     attr.needsUpdate=true
   }
 }
 const gardens=city.parks?.length?paintGardens(material,soil,city.parks):null
 for(const m of banks){
   const rows=m.userData.rows=Math.round(m.geometry.parameters.height/n)
   m.userData.startZ=m.position.z-rows*n*.5
   m.userData.first=m.position.z<0?256:0
   m.geometry.dispose()
   m.geometry=bankGeometry(rows)
   gardens?.(m.geometry,0,m.position.z,true,rows)
   m.userData.faces=m.geometry.index.array.slice()
 }
 // The first crater arrives during play. Register its exact material for the
 // hangar compileAsync pass without drawing a tile or allocating another grid.
 // Indexed bank and crater share the same vertex layout, shadows and fog.
 if(banks.length){
   // The player can launch before async precompilation or without KHR.
   // Bind the live program once with a zero-length draw on that first
   // city frame, sharing the bank's buffers but not its draw range.
   const base=banks[0].geometry,trial=new T.BufferGeometry()
   for(const name of Object.keys(base.attributes))trial.setAttribute(name,base.getAttribute(name))
   trial.setIndex(base.index)
   trial.setDrawRange(0,0)
   const primer=new T.Mesh(trial,soil)
   primer.name='Terrain shader warmup'
   primer.frustumCulled=false;primer.receiveShadow=true
   primer.onAfterRender=()=>{primer.visible=false}
   banks[0].add(primer)
 }
 const find=(x,z)=>banks.find(m=>z>=m.userData.startZ&&z<=m.userData.startZ+n*m.userData.rows&&Math.abs(x)<=832)
 // Each crater needs its own writable vertices and normals. Reuse a
 // pristine CPU grid, never a mesh whose elevations have been modified.
 const template=banks.length?new T.PlaneGeometry(n,n,n,n).rotateX(-Math.PI/2):null
 function tile(m,i,j){
   const tag=key(i,j)+m.userData.first
   if(tiles.has(tag))return tiles.get(tag)
   const {index}=m.geometry
   const count=m.geometry.userData.indicesPerTile,offset=count*key(i,j)
   index.array.fill(0,offset,offset+count)
   index.addUpdateRange(offset,count);index.needsUpdate=true
   const g=new T.BufferGeometry().copy(template)
   let {position,uv}=g.attributes
   for(let a=0;a<uv.count;a++)uv.setXY(a,(i+uv.getX(a))/16,(m.userData.rows-1-j+uv.getY(a))/7)
   const mesh=new T.Mesh(g,soil)
   mesh.position.set(-832+i*n+52,0,m.userData.startZ+j*n+52)
   gardens?.(g,mesh.position.x,mesh.position.z,false)
   mesh.receiveShadow=true;scene.add(mesh)
   const park=city.parks?.some(p=>p.x===mesh.position.x&&p.z===mesh.position.z)
   const item={mesh,x:mesh.position.x-52,z:mesh.position.z-52,position,park}
   tiles.set(tag,item)
   return item
 }
 function inundated(x,z){
   const f=scene.userData.flood
   return f?.open>0&&f.level>0&&((x-858)**2+(z+1116)**2)<f.front*f.front
 }
 function ground(x,z){
   const f=scene.userData.flood
   if(f&&x>=864&&x<=1164&&Math.abs(z+1116)<108)return f.head
   if(f?.open&&(original(x,z)<0||inundated(x,z)))return f.level
   if(!tiles.size)return original(x,z)
   const m=find(x,z)
   if(!m)return original(x,z)
   const i=Math.min(15,Math.floor((x+832)/104)),j=Math.min(m.userData.rows-1,Math.floor((z-m.userData.startZ)/104))
   const t=tiles.get(key(i,j)+m.userData.first)
   if(!t)return 0
   const a=x-t.x,b=z-t.z,u=Math.min(n-1,Math.floor(a)),v=Math.min(n-1,Math.floor(b))
   const idx=v*stride+u,dx=a-u,dz=b-v,y=k=>t.position.getY(idx+k)
   return dx+dz<=1?y(0)*(1-dx-dz)+dx*y(1)+dz*y(stride):y(stride+1)*(dx+dz-1)+(1-dx)*y(stride)+(1-dz)*y(1)
 }
 // Parked traffic only needs a new contact check when its surface changes.
 ground.revision=0
 ground.isWater=(x,z)=>original(x,z)<0||inundated(x,z)
 function damage(p,r){
   if(!banks.length)return 0
   // A second impact on the exposed substrate works below sea level.
   const dy=p.y<0?Math.max(0,ground(p.x,p.z)-p.y):p.y
   if(dy>r)return 0
   const size=Math.sqrt(Math.max(0,r*r-dy*dy))
   if(size<1.3)return 0
   let changed=0
   for(const m of banks){
    const ox=p.x+832,oz=p.z-m.userData.startZ
    for(let i=Math.max(0,Math.floor((ox-size)/n));i<=Math.min(15,Math.floor((ox+size)/n));i++)
    for(let j=Math.max(0,Math.floor((oz-size)/n));j<=Math.min(m.userData.rows-1,Math.floor((oz+size)/n));j++){
     const t=tile(m,i,j)
     const dx=p.x-t.x,dz=p.z-t.z
     let minX=n,minZ=n,maxX=-1,maxZ=-1
     for(let x=Math.max(0,Math.floor(dx-size));x<=Math.min(n,dx+size);x++)
     for(let z=Math.max(0,Math.floor(dz-size));z<=Math.min(n,dz+size);z++){
       if(Math.abs(t.z+z)<=92.01||Math.abs(t.x+x)>=831.99||t.z+z>=819.99||t.z+z<=-1235.99)continue
       let f=1-((x-dx)**2+(z-dz)**2)/(size*size)
       if(f<=0)continue
       const k=z*stride+x
       let variation=.91+.09*Math.sin(427*(t.x+x)+171*(t.z+z))
       if(t.park&&Math.abs(x-52)<39&&Math.abs(z-52)<39){
         // Sod tears away in uneven clods, with larger ridges sloping down
         // to the floor. Keep all notches inside the actual blast radius.
         const clod=Math.sin(1.59*x+Math.sin(z*1.3))*Math.cos(1.11*z-x*.58)
         const ridge=Math.sin(.69*z+.518*x+Math.sin(z*.46-x*.41))
         f-=(1-f)*Math.max(0,.224+.183*ridge+.26*clod)
         if(f<=0)continue
         variation+=.058*ridge+.126*clod
       }
       // Radial faults share world coordinates across adjoining tiles.
       const X=x+t.x,Z=z+t.z
       const fault=.5+.3*Math.sin(X*1.52-Z*.75)+.2*Math.sin(X*.93+Z*2.35)
       f*=1-(1-f)**3*.72*fault
       const y=Math.fround(Math.max(-9.65,t.position.getY(k)-Math.sqrt(f)*Math.min(8.15,size*.83)*variation))
       if(y>=t.position.getY(k))continue
       t.position.setY(k,y);changed++
       minX=Math.min(minX,x);maxX=Math.max(maxX,x)
       minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)
     }
     if(maxX>=0)refresh(t,minX,minZ,maxX,maxZ)
    }
   }
   if(changed){ground.revision++;city.roadCut?.(p,size,ground);spoil(p,size)}
   return changed>0?1:0
 }
 function reset(){
  for(const {mesh} of tiles.values()){scene.remove(mesh);mesh.geometry.dispose()}
  stones.length=cursor=rubble.count=0
  tiles.clear();ground.revision++;city.clearRoadCuts?.()
  for(const m of banks){m.geometry.index.clearUpdateRanges();m.geometry.index.array.set(m.userData.faces);m.geometry.index.needsUpdate=true}
 }
 return {ground,damage,reset}
}
