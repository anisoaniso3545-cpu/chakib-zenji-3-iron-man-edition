import * as T from 'three'
import {strict as assert} from 'node:assert'
import {fleet33} from '../src/fleet33.js'
import {gone34} from '../src/fleet33-craft.js'
import {wreck34} from '../src/wreck34.js'

const V=T.Vector3,eye=new V(5,130,2),side=new V(0,-1,0)
const newShip=()=>({kind:'capital',pitch:.17,yaw:1.75,roll:.24,damage:0,pos:new V(5,92,-8),seed:1.7,side:1,hp:598,speed:14,death:0})
for(const water of [false,true])for(const quality of ['ultra','low']){
 const scene=new T.Scene(),fleet=fleet33(scene),u=newShip()
 const ground=()=>water?-5:0
 ground.isWater=()=>water
 let craters=0,splashes=0,noises=0,booms=0
 scene.userData.onBridgeImpact=(p,s,w)=>{assert(w);splashes++}
 const sim=wreck34(scene,{ground,
     boom(p,n){assert(p.toArray().every(Number.isFinite));booms++},
     impact(){noises++},
     crater(p,r,d){assert(!water);assert.equal(p.y,0);assert(d.equals(side));assert(r>2);craters++;return 1}
 })
 const tick=(dt,units)=>{
   const w=sim.update(dt,units,eye,quality)
   fleet.update(dt,units,eye,quality,w)
   // A valid rigid palette can still disappear when placed by an invalid
   // instance matrix. Test the GPU submission and its culling radius too.
   for(const mesh of fleet.root.children)if(mesh.visible&&mesh.geometry.attributes.riftPart){
     assert(Number.isFinite(mesh.boundingSphere.radius),'bad render bounds: '+mesh.name)
     const matrix=new T.Matrix4()
     for(let row=0;row<mesh.count;row++){
       mesh.getMatrixAt(row,matrix)
       assert(Math.abs(matrix.determinant()-1)<1e-5,'invalid hull instance')
     }
   }
   for(const g of w)for(const m of g.matrices34){
     const d=m.determinant()
     assert(d===0||Math.abs(d-1)<1e-5,'No shrinking or NaN')
     assert(m.elements.every(Number.isFinite))
   }
   for(const mesh of fleet.root.children)if(mesh.visible&&mesh.geometry.attributes.riftPart){
     const f={...T.ShaderLib.physical,uniforms:{}}
     mesh.material.onBeforeCompile(f)
     assert(f.uniforms.riftBones.value.image.data.every(Number.isFinite))
   }
   return w
 }
 const asWorld=(g,k)=>new T.Matrix4().makeTranslation(...g.pos.toArray()).multiply(g.matrices34[k])
 const equal=(a,b)=>a.elements.forEach((v,i)=>assert(Math.abs(v-b.elements[i])<1e-5,'Joint pop'))
 tick(.016,[u])
 for(const [k,d] of [[14,.34],[13,.63],[17,.75],[18,.88]]){
   const prior=u.matrix34.clone().multiply(u.joints34[k])
   u.damage=d
   const w=tick(0,[u])
   assert(gone34(u,k))
   assert.equal(u.joints34[k].determinant(),0)
   equal(prior,asWorld(w.at(-1),k))
   const plateMesh=fleet.root.children.find(m=>m.visible&&m.name.startsWith('Rift armor'))
   assert(plateMesh&&plateMesh.geometry.index.count/3<1600)
   assert.equal(fleet.stats().visible,1)
   for(let j=0;j<10;j++)tick(.05,[u])
 }
 assert.equal(sim.stats().dropped,4)
 const prior=u.matrix34.clone().multiply(u.joints34[0])
 sim.kill(u);sim.kill(u)
 u.pos.set(1040,-50,0)
 const w=tick(0,[])
 assert.equal(sim.stats().kills,1)
 equal(prior,asWorld(w.at(-1),0))
 assert.equal(w.length,2)
 assert.equal(sim.stats().falling,19)
 let touched=false
 for(let j=0;j<110;j++){
   tick(.05,[])
   if(water?sim.stats().sinking:sim.stats().resting)touched=true
 }
 const s=sim.stats()
 assert(touched)
 assert.equal(s.crashes,1)
 if(water){
   assert.equal(s.water,19);assert.equal(craters,0);assert(splashes>0);assert.equal(s.land,0)
 }else{
   assert(craters>=3&&craters<=10)
   assert(noises>0&&booms>0);assert.equal(s.land,19);assert(s.resting>=15);assert.equal(s.water,0)
 }
 console.log({water,quality,...s})
 for(let i=0;i<204;i++)tick(.1,[])
 assert.equal(sim.stats().groups,0);assert.equal(sim.stats().effects,0)
 assert.equal(fleet.stats().visible,0)
 sim.reset()
 assert.equal(sim.stats().kills,0)
 for(let i=0;i<60;i++)sim.kill(newShip())
 assert(sim.stats().groups<=8)
 assert.equal(tick(.1,[]).length,8)
 sim.dispose();fleet.dispose();assert.equal(scene.children.length,0)
}
const scene=new T.Scene()
let wallHits=0
const sim=wreck34(scene,{ground:()=>0,wall:(p,d,len)=>d.y<0&&p.y>66&&p.y+d.y*len<=66?
    {point:p.clone().addScaledVector(d,(66-p.y)/d.y),normal:new V(0,1,0),building:true}:null,
   crater(p){if(p.y===66)wallHits++;return 1}})
sim.kill(newShip())
for(let i=0;i<100;i++)sim.update(.06,[],eye)
assert(wallHits>0&&sim.stats().wall>0)
assert(sim.stats().resting>0)
sim.dispose()
console.log('PASS wreck34')
