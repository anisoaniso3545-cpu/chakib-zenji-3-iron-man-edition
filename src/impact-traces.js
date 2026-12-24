import * as T from 'three'

// One rolling mesh for facade scrapes and ground impacts. Enough subdivisions
// to follow the crater field. No textures, render targets or per-frame updates.
export function impactTraces(scene){
  const limit=96,segments=5,row=segments+1,verts=row*row,per=segments*segments*6
  const geometry=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(limit*verts*3),3).setUsage(T.DynamicDrawUsage)
  const info=new T.BufferAttribute(new Uint8Array(limit*verts*3),3,true).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(limit*verts*2),2)
  const indices=new Uint16Array(limit*per)
  let count=0,start=0
  for(let n=0;n<limit;n++)for(let y=0;y<row;y++)for(let x=0;x<row;x++){
    const i=n*verts+y*row+x
    uv.setXY(i,x/segments*2-1,y/segments*2-1)
    if(x===segments||y===segments)continue
    indices[start++]=i;indices[start++]=i+1;indices[start++]=i+row
    indices[start++]=i+1;indices[start++]=i+row+1;indices[start++]=i+row
  }
  geometry.setAttribute('position',position)
  geometry.setAttribute('color',info)
  geometry.setAttribute('uv',uv)
  geometry.setIndex(new T.BufferAttribute(indices,1))
  const material=new T.MeshBasicMaterial({transparent:true,vertexColors:true,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vScar;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vScar=uv;')
    shader.fragmentShader=`
      varying vec2 vScar;
      float fleck(vec2 cell){
        vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=vScar;
      float grain=fleck(floor(p*67.)+vColor.g*53.);
      float stripe=fleck(vec2(floor(p.y*38.),vColor.g*44.));
      float shape=fleck(floor(p*8.)+vColor.g*17.);
      float r=length(p)+.21*(shape-.5)+.07*(grain-.5);
      float body=1.-smoothstep(.41,.97,r);
      if(body<.002) discard;
      // Coarse gouges at the start of the skid trail, brighter aggregate
      // along the scuffed edges. Both strokes turn with the impact velocity.
      float path=abs(p.y+.04*sin(p.x*11.+vColor.g*31.));
      float trench=1.-smoothstep(.08,.38,path+.18*(stripe-.5)+p.x*.11);
      float lines=smoothstep(.57,.84,stripe)*(.5+.5*grain);
      float pit=1.-smoothstep(.24,.56,length(p+vec2(.18,0.))+.18*(shape-.5));
      float dark=max(pit*.79,trench*(.68+.26*lines));
      float wall=vColor.r;
      float grit=smoothstep(.73,.98,grain);
      vec3 wetStone=vec3(.014,.011,.010);
      vec3 aggregate=mix(vec3(.32,.255,.19),vec3(.58,.61,.66),wall);
      diffuseColor.rgb=mix(wetStone,aggregate,
        clamp((1.-dark)*(.27+.6*grit)+lines*wall*.62+grit*.18,0.,1.));
      diffuseColor.a*=body*(.18+dark*.63+lines*.29+grit*.15)*vColor.b;
    `)
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=mesh.visible=false
  mesh.name='Impact traces'
  scene.add(mesh)
  const records=[],u=new T.Vector3(),v=new T.Vector3(),K=new T.Vector3()
  const flat=new T.Vector3(0,1,0)
  const bed=(x,z)=>scene.userData.ground?.(x,z)??0
  function erase(n){
    const r=records[n]
    if(!r.live)return
    r.live=false
    position.array.fill(0,n*verts*3,(n+1)*verts*3)
    position.needsUpdate=true;mesh.visible=--count>0
  }
  let next=0
  function put(p,axis,r,w,intensity,wallId){
    const wall=wallId!=null
    // Keep repeated contact at the same spot from blackening a whole wall.
    const spacing=wall?.31:Math.min(3.2,r*.46)
    for(const a of records)if(a.live&&a.wall===wallId&&a.p.distanceToSquared(p)<spacing*spacing)return false
    const n=next++%limit
    const a=records[n]??(records[n]={p:new T.Vector3()})
    if(!a.live)count++
    a.live=true;a.p.copy(p);a.wall=wallId;a.range=Math.hypot(w,r)
    const seed=((n+1)*.61803398875+p.x*.123+p.z*.237)%1
    u.applyAxisAngle(axis,wall?.52*seed:.19*seed)
    v.crossVectors(axis,u).multiplyScalar(w)
    u.multiplyScalar(r)
    for(let i=n*verts;i<(n+1)*verts;i++){
      K.copy(p).addScaledVector(u,uv.getX(i)).addScaledVector(v,uv.getY(i))
      if(wall)K.addScaledVector(axis,.012)
      else K.y=bed(K.x,K.z)+.018
      position.setXYZ(i,K.x,K.y,K.z)
      info.setXYZ(i,+wall,Math.abs(seed),intensity)
    }
    position.needsUpdate=true
    info.needsUpdate=true
    geometry.setDrawRange(0,records.length*per)
    mesh.visible=true
    return true
  }
  function scuff({point,normal,id},speed){
    const size=Math.min(.99,.31+speed*.0069)
    u.set(0,1,0)
    if(Math.abs(normal.y)>.85)u.set(1,0,0)
    u.addScaledVector(normal,-u.dot(normal)).normalize()
    return put(point,normal,size,size*.59,.93,id)
  }
  function strike(p,x,z,size,intensity){
    if(!(size>0)||bed(p.x,p.z)<=-4.9)return false
    // Keep the entire footprint on the bank, even when debris strikes
    // right next to the vertical retaining wall.
    while(size>.45){
      const r=size*1.22
      if(bed(p.x+r,p.z)>-4.9&&bed(p.x-r,p.z)>-4.9&&
        bed(p.x,p.z+r)>-4.9&&bed(p.x,p.z-r)>-4.9)break
      size*=.62
    }
    if(size<=.45)return false
    u.set(x,0,z)
    if(u.lengthSq()<.001)u.set(1,0,0)
    u.normalize()
    return put(p,flat,size,size*.69,intensity,null)
  }
  return {scuff,strike,
    clearNear(p,r){
      for(let i=0;i<records.length;i++){
        const a=records[i]
        if(a.live&&a.p.distanceToSquared(p)<(r+a.range)**2)erase(i)
      }
    },
    clearWall(id){
      for(let i=0;i<records.length;i++)if(records[i].wall===id)erase(i)
    },
    reset(){
      next=count=records.length=0
      mesh.visible=false
      geometry.setDrawRange(0,0)
    },
    dispose(){scene.remove(mesh);geometry.dispose();material.dispose()}
  }
}
