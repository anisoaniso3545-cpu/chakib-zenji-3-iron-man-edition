import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V,Color,Group,MeshStandardMaterial,Matrix4,PerspectiveCamera} from 'three'
import {arcs} from '../src/arc31.js'
import {rig30} from '../src/gear30.js'
import kit from '../models/generated/gear32-data.js'

const scene=new Scene()
const from=new V(0,8,0),to=new V(72,8,0),up=new V(0,1,0)
const eye=scene.userData.crowdCamera=new PerspectiveCamera()
eye.position.set(-2,9,3)
let impacts=0,wall=1e5
const game=arcs(scene,(o,d,len)=>{
  const t=(wall-o.x)/d.x
  if(t>0&&t<=len)return {point:o.clone().addScaledVector(d,t),normal:new V(-1,0,0)}
},()=>impacts++)
const root=scene.children[0]
const get=name=>root.getObjectByName('Barrage / '+name)
assert.equal(root.children.length,0)
game.launch(from,to,1)
assert.equal(root.children.length,6)
const shell=get('Iris'),core=get('Corona'),ribbon=get('ribbons')
const comet=get('Comet'),burst=get('Burst'),bloom=get('Bloom')
const oldBuffers=root.children.map(m=>[m.geometry,m.material,m.instanceMatrix,m.instanceColor,m.geometry.attributes.position.array,m.geometry.attributes.color.array])
function verify(){
  assert.equal(root.children.length,6)
  root.children.forEach((m,i)=>{
    const attrs=[m.geometry,m.material,m.instanceMatrix,m.instanceColor,m.geometry.attributes.position.array,m.geometry.attributes.color.array]
    attrs.forEach((a,j)=>assert.equal(a,oldBuffers[i][j]))
    if(m.isInstancedMesh){
      assert(m.count<=m.instanceMatrix.count)
      assert.equal(m.visible,!!m.count)
      assert(m.instanceMatrix.array.every(Number.isFinite))
      if(m.instanceColor)assert(m.instanceColor.array.every(Number.isFinite))
    }else{
      assert(m.geometry.drawRange.count<=m.geometry.index.count)
      assert(m.geometry.attributes.position.array.every(Number.isFinite))
      assert(m.geometry.attributes.color.array.every(Number.isFinite))
    }
  })
}
function matrix(m){
  const out=new Matrix4()
  m.getMatrixAt(0,out)
  return out
}
function clear(){
  game.clear()
  assert(root.children.every(m=>!m.visible))
  assert.equal(ribbon.geometry.drawRange.count,0)
}
verify()
assert.equal(shell.count,1)
assert.equal(core.count,1)
assert.equal(bloom.count,1)
assert.equal(comet.count+burst.count,0)
assert.equal(bloom.material,comet.material)
assert.equal(bloom.material,ribbon.material)
assert(shell.geometry.hasAttribute('normal'))
for(const name of Object.keys(kit.parts)){
  assert.equal(Buffer.from(kit.parts[name][3],'base64').length,25*5*2)
}
const birth=matrix(shell)
game.update(.2)
const rolling=matrix(shell)
assert(!birth.equals(rolling))
assert.notEqual(rolling.elements[0],birth.elements[0])
assert.equal(bloom.count,0)
assert.equal(ribbon.geometry.drawRange.count,288)
const {position,color}=ribbon.geometry.attributes
const centre=new V().fromArray(game.stats().positions[0])
assert(centre.distanceTo(new V().setFromMatrixPosition(rolling))<.2)
assert(centre.distanceTo(new V().fromBufferAttribute(position,1))<.0001)
assert(Math.abs(position.getY(19)-(position.getY(37)+position.getY(1))*.5-19*.042*.042)<.0001)
assert.equal(color.getX(0),0)
assert(color.getX(1)>color.getX(19)&&color.getX(19)>color.getX(37))
game.update(0)
assert(rolling.equals(matrix(shell)))
wall=22.5
game.update(.08)
assert.equal(impacts,1)
assert.equal(burst.count,1)
assert.equal(shell.count+core.count,0)
assert.equal(ribbon.visible,false)
assert(Math.abs(matrix(burst).elements[12]-wall)<.001)
game.update(.31)
assert(root.children.every(m=>!m.visible))

// The fast effect never adds a second contact. Reuse shared transforms,
// while allowing each active glow and trail to carry its own suit colour.
game.volley(from,to,up,0xff8844,true)
game.volley(from,new V(0,80,0),null,0x33ccee,false)
assert.equal(comet.count,2)
assert.equal(bloom.count,2)
assert.equal(burst.count,0)
assert.notEqual(comet.instanceColor.getX(0),comet.instanceColor.getX(1))
assert.equal(ribbon.geometry.drawRange.count,576)
assert.equal(game.stats().hits,1)
const first=matrix(comet)
game.update(.033)
assert(matrix(comet).elements[12]>first.elements[12])
game.update(.053)
assert.equal(burst.count,1)
game.update(.24)
assert(root.children.every(m=>!m.visible))
assert.equal(impacts,1)
clear()
// The last frame rolls into the next with no jump in radius or angle.
wall=1e5
game.launch(from,to,1)
game.update(.46999)
for(let i=0;i<5;i++){
  const before=matrix(shell),light=matrix(core)
  game.update(.00002)
  for(const [m,old] of [[shell,before],[core,light]]){
    const fresh=matrix(m)
    for(let n=0;n<12;n++)assert(Math.abs(fresh.elements[n]-old.elements[n])<.0005)
  }
  game.update(.47*.625-.00002)
}
clear()
game.volley(from,from,null,null,true)
assert(root.children.every(m=>!m.visible))
scene.userData.crowdCamera=null
for(let i=0;i<10;i++)assert(game.launch(from,i?to:from,1))
for(let i=0;i<80;i++)game.volley(from,to,null,0xeeeeff,true)
game.update(.005)
assert.equal(shell.count,10)
assert.equal(comet.count,8)
assert.equal(bloom.count,10)
assert.equal(burst.count,0)
assert.equal(ribbon.geometry.drawRange.count,ribbon.geometry.index.count)
verify()
clear()
for(let i=0;i<3200;i++){
  if(i%4===0)game.volley(from,to,null,0xe68c42,i%8===0)
  if(i%30===0)game.launch(from,to,1)
  game.update(1/60)
  if(i%60===0)verify()
}
verify()
clear()

// Both Blender control curves follow the selected hand or the actual
// shoulder release, and must reset for an idle or hangar model.
const limbs=()=>({arm:new Group(),elbow:new Group()})
const modules=rig30(26,{spine:new Group(),limbs:[limbs(),limbs()]},
  {modules:[],mat:new MeshStandardMaterial(),rgb:Array.from({length:12},()=>new Color(0xffffff))})
const cuffs=modules.filter(a=>a.mesh.name==='bracer')
const rotor=modules.find(a=>a.mesh.name==='cascade')
const k={t:3.74,hit:1,rotor:.55}
const pose=(a,state)=>a.driver(a.mesh,a.s,k,state)
for(const cuff of cuffs)pose(cuff,{action:'pulse',hand:0,phase:.25})
assert(cuffs[0].mesh.scale.x< -1.05)
assert.equal(cuffs[1].mesh.scale.x,1)
pose(cuffs[0],{action:'idle'})
assert.equal(cuffs[0].mesh.scale.x,-1)
pose(rotor,{action:'beam'})
game.volley(from,to,null,0xffffff,true,rotor.mesh)
k.t+=.015
pose(rotor,{action:'beam'})
assert(rotor.mesh.scale.x>1.04)
k.t+=.22
pose(rotor,{action:'beam'})
assert.equal(rotor.mesh.scale.x,1)
pose(rotor,{showcase:true})
assert.equal(rotor.mesh.userData.cast,undefined)
clear()
console.log('Barrage FX / motion, contact, curved trails, controls and 3200 pooled ticks OK')

