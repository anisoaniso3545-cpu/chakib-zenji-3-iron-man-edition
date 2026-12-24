import {Scene,Box3,Vector3,Triangle} from 'three'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {model19,parse19} from '../src/assets19.js'
import {createHero} from '../src/hero.js'
import {suits,finishes} from '../src/suits.js'
const old=parse19(readFileSync('test/v21/previous/assets19/titan.glb')),now=model19('titan'),kit=model19('wardrobe')
const parts=(arr,name)=>arr.filter(p=>p.name.startsWith(name))
const digest=panels=>{
  const hash=createHash('sha256')
  assert(panels.length)
  for(const p of panels){
    assert(/^(?:[0-9]|1[01])$/.test(p.material))
    hash.update(p.material)
    hash.update(p.geometry.attributes.position.array)
    hash.update(p.geometry.index.array)
  }
  return hash.digest('hex')
}
for(const joint of 'head spine hip scoop hatch arm guard elbow wrist knuckles tips distal thumb thumbTip thigh knee boot'.split(' ')){
  assert(parts(now,joint+'__').length,joint)
}
for(const key of ['head__mask','head__eyes','head__fixed'])assert.equal(digest(parts(old,key)),digest(parts(now,key)),key)
assert.notEqual(digest(parts(old,'thigh__')),digest(parts(now,'thigh__')))
function triangles(panels,fn){
 const t=new Triangle()
 for(const {geometry:g} of panels){
   const {position:p}=g.attributes,a=g.index.array
   for(let j=0;j<a.length;j+=3)fn(t.setFromAttributeAndIndices(p,a[j],a[j+1],a[j+2]))
 }
}
function section(data,y){
  const bounds=new Box3(),v=new Vector3()
  function slice(a,b){
    if((a.y>y)!==(b.y>y))bounds.expandByPoint(v.lerpVectors(a,b,(y-a.y)/(b.y-a.y)))
  }
  triangles(parts(data,'knee__'),({a,b,c})=>{slice(a,b);slice(b,c);slice(c,a)})
  assert(!bounds.isEmpty())
  const {x,z}=bounds.getSize(v)
  return [x,z].map(v=>Math.round(v*10000)/10)
}
const lens=new Box3(new Vector3(.021,.1036,-.18),new Vector3(.0596,.1257,-.1156))
assert.equal(suits.length,27)
const unique=new Set(),shapes=new Set()
const joints=['head','mask','spine','chest']
const expected=suits.slice(1,25).flatMap((_,i)=>joints.map(j=>(i+1)+'_'+j))
assert.deepEqual(new Set(kit.map(p=>p.name)),new Set(expected))
// Compare actual vertex positions, ignoring paint, index order and repeated
// vertices on material boundaries. Repaints should have the same digest.
function shape(panels){
 const points=new Set()
 for(const {geometry:g} of panels){
   const v=g.attributes.position
   for(const i of g.index.array)points.add([v.getX(i),v.getY(i),v.getZ(i)].map(n=>Math.round(n*1e5)).join(','))
 }
 return createHash('sha256').update([...points].sort().join(';')).digest('hex')
}
for(let i=1;i<25;i++){
 const panels=parts(kit,i+'_')
 for(const joint of joints)assert(panels.some(p=>p.name===i+'_'+joint&&p.geometry.index.count>0))
 unique.add(digest(panels))
 const geometry=shape(panels)
 if(i>=18)assert(!shapes.has(geometry),suits[i].title+' repeats a previous fitting')
 shapes.add(geometry)
 triangles(panels.filter(p=>/_(mask|head)$/.test(p.name)),tri=>assert(!lens.intersectsTriangle(tri),'blocked lens '+i))
}
assert.equal(unique.size,24)
assert.equal(new Set(finishes.map(x=>x.join(','))).size,27)
assert.deepEqual(suits.slice(15).map(s=>s.title),['Stratos','Onyx','Helios','Manta','Citadel','Comet','Warden','Prism','Halcyon','Eclipse','Seraph','Barrage'])
const dims=[-.15,-.2,-.26,-.33].map(y=>({y,old:section(old,y),current:section(now,y)}))
console.log('Calf sections [width,depth] mm',JSON.stringify(dims))
for(const row of dims)assert(row.current[0]<row.old[0])
const h=createHero(new Scene()),records=[]
const body=()=>[h.head,h.spine,h.hip,...h.limbs.flatMap(l=>[l.arm,l.guard,l.elbow,l.wrist,l.knee,l.thigh,l.boot])]
 .map(j=>j.children.find(o=>o.isMesh&&o.material===h.material).geometry)
for(let i=0;i<suits.length;i++){
  const pose=extra=>h.update(1/60,{showcase:true,time:.6,suit:i,...extra})
  pose({})
  records.push(body())
  const fitted=[]
  h.root.traverseVisible(o=>{if(o.userData.armorFitting)fitted.push(o)})
  assert.deepEqual(fitted.map(m=>m.userData.armorFitting).sort(),i?['head','spine']:[])
  const count=joint=>parts(kit,(i===25?9:i===26?12:i)+'_'+joint).reduce((s,p)=>s+p.geometry.index.count,0)
  for(const mesh of fitted){
    const j=mesh.userData.armorFitting
    assert(mesh.parent===h[j],suits[i].title+' mounted to wrong joint')
    assert.equal(mesh.geometry.index.count,2*(count(j)+count(j==='head'?'mask':'chest')))
  }
  for(const assembly of [.38,1.22,1.64,1.83,2.1]){
    pose({assembly});assert(h.assembly.active)
    if(assembly===.38)for(const mesh of fitted){
      const head=mesh.userData.armorFitting==='head'
      assert.equal(mesh.children.length,head?1:2)
      const moving=mesh.children.reduce((sum,c)=>sum+c.geometry.drawRange.count,0)
      assert.equal(moving,2*count(head?'mask':'chest'))
      for(const child of mesh.children)assert(child.visible&&child.position.length()>.02)
    }
  }
  pose({})
  assert(!h.assembly.active)
  assert(fitted.every(mesh=>!mesh.children.length))
  body().forEach((g,j)=>assert.equal(g,records[i][j]))
  pose({assembly:1.75})
}
for(const i of [15,17,0,16,2,17,16,15,0,24,18,23,19,22,20,21,0]){
  h.update(1/60,{suit:i,fly:1,boost:1,speed:91})
  assert(!h.assembly.active)
  body().forEach((g,j)=>assert.equal(g,records[i][j]))
}
for(let j=0;j<body().length;j++)assert.equal(new Set(records.map(r=>r[j])).size,1)
console.log('ARMOR OK',suits.length,'sets, same Titan shell, 24 Blender kits, unobstructed lenses, assembly and switch-back')
