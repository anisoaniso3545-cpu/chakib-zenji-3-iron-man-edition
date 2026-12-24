import * as T from 'three'
import {model19} from './assets19.js'
import {accessories} from './people25.js'

// Materials in the local Blender file are keyed by a finish (linear RGB) and
// a dye channel. A-D are per person, E is an illuminated insert, F is fixed.
// The glTF primitives are immutable as other rooms can share the same GLB.
const catalog=()=>model19('people21')
const dyes='ABCDEF'
function join(parts) {
  const count=parts.reduce((n,p)=>n+p.geometry.attributes.position.count,0)
  const g=new T.BufferGeometry(),verts=new Float32Array(count*3),norms=new Float32Array(count*3)
  const tint=new Float32Array(count*3),selector=new Float32Array(count*2),indices=[]
  let v=0
  for(const {geometry:m,name,color,material} of parts){
    const n=m.attributes.position.count
    const slot=dyes.indexOf(material[0]),rule=+(name.split('__')[2]||0)
    verts.set(m.attributes.position.array,v*3);norms.set(m.attributes.normal.array,v*3)
    for(let i=0;i<n;i++){
      color.toArray(tint,(v+i)*3)
      selector[(v+i)*2]=slot
      selector[(v+i)*2+1]=rule
    }
    for(const i of m.index.array)indices.push(v+i)
    v+=n
  }
  g.setAttribute('position',new T.BufferAttribute(verts,3))
  g.setAttribute('normal',new T.BufferAttribute(norms,3))
  g.setAttribute('color',new T.BufferAttribute(tint,3))
  g.setAttribute('dyeRule',new T.BufferAttribute(selector,2))
  g.setIndex(indices)
  return g
}

// All styles use the same articulated batches. Only hair/accessory meshes
// have alternative layers. Strip inactive layers in the shared vertex shader
// so the silhouette can change without measuring or uploading vertices.
function fabric(){
  const m=new T.MeshStandardMaterial({roughness:.79,metalness:.015,vertexColors:true})
  m.name='Meridian | Street wardrobe'
  m.onBeforeCompile=shader=>{
    shader.vertexShader=`
      attribute vec2 dyeRule;
      attribute vec4 shirt;
      attribute vec4 accent;
      attribute vec4 lining;
    `+shader.vertexShader
      .replace('#include <color_vertex>',`
        vec3 dye = dyeRule.x < 0.5 ? instanceColor :
                    dyeRule.x < 1.5 ? shirt.rgb :
                    dyeRule.x < 2.5 ? accent.rgb :
                    dyeRule.x < 3.5 ? lining.rgb : vec3(1.);
        vColor=vec4(color*dye,1.);
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        if(dyeRule.y > .5){
          float mask = floor(dyeRule.y);
          float enabled = mask==256. ? accent.w : mod(floor(mask / shirt.w),2.);
          if(dyeRule.y>mask)enabled *= lining.w;
          transformed *= enabled;
        }
      `)
  }
  return m
}

export function streetKit(batch){
  const models=catalog()
  if(!models.length)return null
  const mat=fabric(),textures=new Map()
  function tint(hex){
    if(!textures.has(hex))textures.set(hex,new T.Color(hex))
    return textures.get(hex)
  }
  function kit(name,key,n){
    const p=models.filter(m=>m.name.split('__')[0]==='street'&&m.name.split('__')[1]===key)
    if(!p.length)throw Error('Missing people21 module '+key)
    const g=join([...p,...accessories(key)]),o=batch(name,g,n,mat)
    g.name='Meridian · '+key
    o.receiveShadow=true
    const extra=[]
    for(const id of ['shirt','accent','lining']){
      const a=new T.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count*4),4)
      a.setUsage(T.DynamicDrawUsage);g.setAttribute(id,a)
      extra.push(a)
    }
    o.userData.dyes=extra
    return o
  }
  const jackets=kit('Coats','coat',1)
  const legs=kit('Trousers','thigh',2),calves=kit('Shins','calf',2)
  const arms=kit('Sleeves','sleeve',4)
  const heads=kit('Faces','face',1),styles=kit('Hair','hair',1)
  const shoe=kit('Shoes','shoe',2)
  const distant=kit('Street silhouettes','proxy',10)
  const detail=kit('Garment details','wardrobe',1)
  const soft=kit('Facial details and accessories','hand',2)
  function style(batch,p,b=0xffffff,c=0xffffff,d=0xffffff) {
    const [B,C,D]=batch.userData.dyes,i=batch.count
    const x=tint(b),y=tint(c),z=tint(d)
    B.setXYZW(i,x.r,x.g,x.b,1<<p.style)
    C.setXYZW(i,y.r,y.g,y.b,p.glasses?1:0)
    D.setXYZW(i,z.r,z.g,z.b,p.look<3.54?1:0)
  }
  return {jackets,legs,calves,arms,heads,styles,shoe,distant,detail,soft,style}
}

// Attach the positive-X modules to both sides of the existing 15-bone rig.
// A steel frame supports the three heavy roles. Their heads, torso plates,
// flight fins and shoulder silhouettes come from separate Blender collections.
const uniforms={
  raider:   [0xac3630,0x35384a,0xeedbc1,0x9e583a,0xff5523],
  wing:     [0x345579,0x28364c,0xf2f6f7,0x5494b2,0x60dcff],
  warden:   [0x8c3328,0x262633,0xb03c17,0xe68839,0xff491b],
  enforcer: [0x444253,0x242636,0xff6935,0xa9aab6,0xff4c20]
}
export function patrolKit(role,index,hips,chest,head,legs,arms){
  const models=catalog()
  if(!models.length)return null
  const colors=uniforms[role].map(c=>new T.Color(c))
  if(role==='raider')colors[0].setHex([0xbc3429,0xc16414,0x522179,0x942840][index%4])
  colors[4].multiplyScalar(5.3);colors.push(new T.Color(0xffffff))
  const bindings={hips,chest,head}
  const entries=[]
  for(const {name,geometry,material,color} of models){
    const [collection,key]=name.split('__')
    if(collection!==role&&collection!=='unit'&&!(collection==='frame'&&role!=='raider'))continue
    const finish=color.clone().multiply(colors[dyes.indexOf(material[0])])
    if(bindings[key])entries.push({bone:bindings[key],geometry,finish,sign:1})
    else for(const i of [0,1]){
      const bone=legs[i][key]||arms[i][key]
      if(!bone)throw Error('Missing people21 joint '+key)
      entries.push({bone,geometry,finish,sign:legs[i].s})
    }
  }
  const count=entries.reduce((n,p)=>n+p.geometry.attributes.position.count,0)
  const geom=new T.BufferGeometry(),pos=new Float32Array(count*3),normals=new Float32Array(count*3),tints=new Float32Array(count*3)
  const ids=new Uint16Array(count*4),weights=new Float32Array(count*4),indices=[]
  let start=0
  for(const {bone,geometry,finish,sign} of entries){
    const {position,normal}=geometry.attributes,p=position.array,n=normal.array,o=bone.offset
    for(let i=0;i<position.count;i++){
      const at=(start+i)*3,j=i*3
      pos[at]=o.x+sign*p[j];pos[at+1]=o.y+p[j+1];pos[at+2]=o.z+p[j+2]
      normals[at]=n[j]*sign;normals[at+1]=n[j+1];normals[at+2]=n[j+2]
      finish.toArray(tints,at)
      ids[(start+i)*4]=bone.slot;weights[(start+i)*4]=1
    }
    const a=geometry.index.array
    for(let i=0;i<a.length;i+=3)indices.push(start+a[i],start+a[i+(sign===1?1:2)],start+a[i+(sign===1?2:1)])
    start+=position.count
  }
  for(const [key,data,size] of [['position',pos,3],['normal',normals,3],['color',tints,3],['skinWeight',weights,4],['skinIndex',ids,4]]){
    geom.setAttribute(key,new T.BufferAttribute(data,size))
  }
  geom.setIndex(indices)
  geom.name='Meridian · '+role
  return geom
}
