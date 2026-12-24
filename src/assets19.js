// Synchronous subset of GLB 2.0 for our own uncompressed, rigid Blender meshes.
// Geometry is shared: clone before editing positions or disposing.
import { BufferGeometry, BufferAttribute, Matrix4, Vector3, Quaternion, Color } from 'three'
const embedded = typeof __ASSETS19__ === 'undefined' ? null : __ASSETS19__
const fs = !embedded && globalThis.process?.getBuiltinModule?.('node:fs')
const params = new URLSearchParams(globalThis.location?.search || '')
const loaded = new Map()
const files = new Set(['titan','astoria','street','tower','wardrobe','district20','architecture21','vehicles21','people21','rig23'])
const path = key => 'models/glb/' + key + '.glb'
export function enabled19(key) {
  return files.has(key) && params.get('pilot') !== '0' && params.get(key) !== '0'
    && !(key === 'rig23' && params.get('wardrobe') === '0')
    && !(key === 'street' && params.get('astoria') === '0')
    && !!(embedded ? embedded[key] : fs?.existsSync(path(key)))
}
function decode64(s){
  return Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s),c=>c.charCodeAt(0))
}
// Decompress offline HTML assets once, in parallel with renderer setup.
// The rig and city can then synchronously reuse cached geometry every frame.
export async function prepare19(){
  if(!embedded)return
  await Promise.all(Object.keys(embedded).map(async key=>{
    if(!enabled19(key)||!embedded[key].startsWith('gz:')||loaded.has(key))return
    const input=new Blob([decode64(embedded[key].slice(3))]).stream()
    const bytes=await new Response(input.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    loaded.set(key,parse19(new Uint8Array(bytes)))
  }))
}
export function model19(key) {
  if (!enabled19(key)) return []
  if (!loaded.has(key)) {
    const bytes = embedded ? decode64(embedded[key]) : fs.readFileSync(path(key))
    loaded.set(key, parse19(bytes))
  }
  return loaded.get(key)
}
const arrays = {5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}
const sizes = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
export function parse19(bytes) {
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const u32 = i=>view.getUint32(i,true)
  const end = 20 + u32(12), bin = end + 8
  if (u32(0)!==0x46546c67 || u32(4)!==2 || u32(8)!==bytes.length || u32(16)!==0x4e4f534a ||
      u32(end+4)!==0x004e4942 || bin+u32(end)!==bytes.length) throw Error('Invalid GLB header')
  const doc = JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)))
  function attr(id) {
    const a=doc.accessors[id], b=doc.bufferViews[a.bufferView], Type=arrays[a.componentType], n=sizes[a.type]
    if (!Type || !n || !b || b.buffer!==0 || a.sparse) throw Error('Unsupported GLB accessor '+id)
    const offset=a.byteOffset||0, width=Type.BYTES_PER_ELEMENT*n, stride=b.byteStride||width
    if (offset+stride*(a.count-1)+width>b.byteLength || (b.byteOffset||0)+b.byteLength>bytes.length-bin) throw Error('GLB bounds')
    const data=new Type(n*a.count), start=bytes.byteOffset+bin+(b.byteOffset||0)+offset
    if (stride===width) data.set(new Type(bytes.buffer,start,data.length))
    else for (let i=0;i<a.count;i++) data.set(new Type(bytes.buffer,start+i*stride,n),i*n)
    return new BufferAttribute(data,n,!!a.normalized)
  }
  const parts=[]
  function visit(id,parent) {
    const node=doc.nodes[id]
    const m=node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
      new Vector3().fromArray(node.translation||[0,0,0]),new Quaternion().fromArray(node.rotation||[0,0,0,1]),
      new Vector3().fromArray(node.scale||[1,1,1]))
    m.premultiply(parent)
    for (const p of doc.meshes?.[node.mesh]?.primitives||[]) {
      if ((p.mode??4)!==4 || p.attributes.POSITION===undefined) throw Error('Expected triangles')
      const g=new BufferGeometry()
      for (const [k,v] of Object.entries({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',COLOR_0:'color',TANGENT:'tangent'}))
        if (p.attributes[k]!==undefined) g.setAttribute(v,attr(p.attributes[k]))
      g.setIndex(p.indices!==undefined ? attr(p.indices) : Array.from({length:g.attributes.position.count},(_,i)=>i))
      g.applyMatrix4(m)
      if (m.determinant()<0) {
        const a=g.index.array
        for(let i=0;i<a.length;i+=3) { const j=a[i];a[i]=a[i+1];a[i+1]=j }
      }
      if (!g.attributes.normal) g.computeVertexNormals()
      const mat=doc.materials?.[p.material]||{}
      parts.push({name:node.name||doc.meshes[node.mesh].name,material:mat.name||'',geometry:g,
        color:new Color().fromArray(mat.pbrMetallicRoughness?.baseColorFactor||[1,1,1])})
    }
    for (const child of node.children||[]) visit(child,m)
  }
  for(const id of doc.scenes[doc.scene??0].nodes) visit(id,new Matrix4())
  return parts
}
