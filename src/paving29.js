import * as T from 'three'
import data from '../models/generated/paving29-data.js'

// The two kilometre city only needs five draw calls for street hardware.
// Refresh the near ring on movement or excavation. Never bridge a hole.
export function paving(scene){
  const layers={},m=new T.Matrix4(),color=new T.Color()
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.64})
  for(const [name,[v,indices,paint]] of Object.entries(data)){
    if(name==="block")continue
    const pos=[],rgb=[]
    for(let i=0;i<indices.length;i++){
      const n=indices[i]*3
      pos.push(v[n]*.0001,v[n+1]*.0001,v[n+2]*.0001)
      color.setHex(paint[Math.floor(i/3)]).toArray(rgb,i*3)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.computeVertexNormals()
    const mesh=new T.InstancedMesh(geo,mat,1024)
    mesh.count=0;mesh.name='Street / '+name;mesh.frustumCulled=false;mesh.receiveShadow=true
    scene.add(mesh);layers[name]=mesh
  }
  let x=Infinity,z=0,y=0,last
  return function update(view,ground){
    if(!view||Math.abs(x-view.x)+Math.abs(z-view.z)+Math.abs(y-view.y)<9&&last===ground.revision)return
    x=view.x;y=view.y;z=view.z;last=ground.revision
    for(const a of Object.values(layers))a.count=0
    function add(name,U,W,vertical,s,len){
      const X=vertical?W:U,Z=vertical?U:W
      if((X-x)**2+(Z-z)**2+y*y>87**2||Math.abs(X)>831||Math.abs(Z)<93||Z>819||Z< -1235||
        Z< -1037&&X> -407&&X< -9)return
      for(let d=-len;d<=len;d+=.45)if(ground(X+(vertical?0:d),Z+(vertical?d:0))<-.012)return
      m.makeRotationY((vertical?Math.PI/2:0)+(s<0?Math.PI:0)).setPosition(X,name==="tactile"?.013:0,Z)
      const mesh=layers[name]
      if(mesh.count<mesh.instanceMatrix.count)mesh.setMatrixAt(mesh.count++,m)
    }
    if(y<90)for(const vertical of [false,true])for(const side of [-1,1]){
      const ax=vertical?side*92:0,az=vertical?0:side*92
      const u=vertical?z:x,w=vertical?x:z
      for(let i=Math.floor((u-ax-90)/104);i<=Math.floor((u-ax+90)/104);i++)
      for(let j=Math.ceil((w-az-100)/104);j<=Math.floor((w-az+100)/104);j++){
        const a=i*104+ax,b=j*104+az
        if(side*(vertical?a+52:b)<92)continue
        for(const s of [-1,1]){
          for(let k=16;k<=88;k+=4)add('curb',a+k,b+s*9.15,vertical,s,2)
          for(const k of [21,45,69])add('drain',a+k,b+s*8.27,vertical,s,.51)
          for(const k of [12,92])add('tactile',a+k,b+9.49*s,vertical,s,.69)
          for(let k=17;k<90;k+=6)add('marker',a+k,b+s*.24,vertical,s,.07)
          add('joint',b+s*2,a+52,!vertical,s,1.9)
        }
      }
    }
    for(const a of Object.values(layers))a.instanceMatrix.needsUpdate=true
  }
}

// Shared Blender cross section, repeated without per-block draw calls.
// The index range of each copy can be exchanged for a deformable tile.
export function bankGeometry(rows){
  const [v,idx]=data.block,vertices=v.length/3,tiles=16*rows
  const g=new T.BufferGeometry(),pos=new Float32Array(v.length*tiles)
  const uv=new Float32Array(vertices*tiles*2)
  const Index=vertices*tiles>65535?Uint32Array:Uint16Array
  const faces=new Index(idx.length*tiles)
  for(let k=0;k<tiles;k++){
    const i=k%16,j=Math.floor(k/16)
    for(let n=0;n<vertices;n++){
      const m=k*vertices+n,x=v[3*n]/10000,z=v[3*n+2]/10000
      pos[3*m]=104*i-780+x
      pos[3*m+1]=v[3*n+1]/10000
      pos[3*m+2]=(2*j-rows+1)*52+z
      uv[m*2]=(pos[3*m]+832)/1664
      uv[m*2+1]=(rows*52-pos[3*m+2])/728
    }
    for(let n=0;n<idx.length;n++)faces[k*idx.length+n]=k*vertices+idx[n]
  }
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  g.setIndex(new T.BufferAttribute(faces,1));g.computeVertexNormals()
  g.userData.indicesPerTile=idx.length;g.userData.verticesPerTile=vertices
  return g
}
