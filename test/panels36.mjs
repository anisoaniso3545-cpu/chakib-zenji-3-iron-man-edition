import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {invasion33} from '../src/invasion33.js'
const scene=new Scene(),down=new V(0,-1,0),eye=new V(0,116,260)
const mode=invasion33(scene,{ground:()=>0,quality:()=>'ultra'})
mode.start()
const update=(dt=.016)=>mode.update(dt,eye)
update()
const t=mode.towers[0],hit=()=>mode.damage(t.pos.clone().setY(t.pos.y+29),12,down,{unit:t})
const mesh=scene.getObjectByName('Thistle 1'),full=mesh.geometry
const plates=()=>{const out=[];scene.traverse(o=>{if(o.name.startsWith('Relay plate 0/'))out.push(o)});return out}
assert.equal(plates().length,0)
for(const stage of [1,2]){
 let n=0
 while(!(t.stage>=stage)&&n++<20)hit()
 assert(t.hp>0)
 update();update()
 const broken=plates()
 assert.equal(broken.length,stage*2)
 assert.equal(mesh.geometry.attributes.position,full.attributes.position)
 const sorted=g=>Array.from(g.index.array)
 const recombined=[...sorted(mesh.geometry),...broken.flatMap(m=>sorted(m.geometry))]
 assert.deepEqual(recombined.sort((a,b)=>a-b),sorted(full).sort((a,b)=>a-b))
 assert(mesh.geometry.userData.main>0&&mesh.geometry.userData.main<full.userData.main)
 for(let j=0;j<90;j++)update(1/30)
 for(const m of broken){
    const v=new V(0,15,0).multiply(m.scale).applyQuaternion(m.quaternion).add(m.position)
    assert(v.y<6&&v.y> -5)
    assert(Math.hypot(v.x-t.pos.x,v.z-t.pos.z)>8)
 }
}
for(let n=0;n<10&&t.hp;n++)hit()
update()
assert.equal(t.hp,0);assert.equal(mesh.visible,false)
assert.equal(plates().length,4)
mode.reset();mode.start();update()
assert.equal(plates().length,0);assert.equal(mesh.geometry,full)
mode.dispose()
console.log('PASS real relay plates, both LODs, landing, collapse, reset')
