import {strict as assert} from 'node:assert'
import {Vector3,Scene} from 'three'
import {invasion33} from '../src/invasion33.js'
import {reinforcements,regions} from '../src/defense35.js'

const portal=new Vector3(-62,535,0),down=new Vector3(0,-1,0),eye=new Vector3(-62,98,105)
const choices=new Set()
for(let n=0;n<64;n++){
 let digits=n
 const rows=reinforcements(portal,()=>0,()=>{const r=(digits%4)/4;digits=Math.floor(digits/4);return r})
 const positions=rows.map(t=>t.flight.landing)
 choices.add(rows.map(t=>t.name).join('-'))
 for(const a of positions)for(const b of positions)if(a!==b)assert(a.distanceTo(b)>246)
}
assert.equal(choices.size,64)
for(const profile of ['ultra','low','phone']){
 const scene=new Scene()
 const mode=invasion33(scene,{quality:()=>profile,phone:()=>profile==='phone',ground:()=>0,random:()=>.125})
 const step=n=>{for(let k=0;k<n;k++)mode.update(1/30,eye)}
 const hit=(t,r=17)=>mode.damage(t.pos.clone().addScaledVector(down,-t.height*.77),r,down,{unit:t})
 const destroy=t=>{for(let j=0;j<20&&t.hp;j++)hit(t);assert.equal(t.hp,0)}
 const initial=()=>mode.towers.slice(0,6)
 const limit=profile==='phone'?14:profile==='low'?18:30
 mode.start()
 const start=mode.stats().guards
 assert(start.slice(0,6).every(n=>n>=(profile==='phone'?1:2)))
 step(550)
 const s=mode.stats()
 assert(s.units<=limit)
 assert(s.guards.slice(0,6).every(n=>n>0))
 const core=mode.towers[6]
 for(const t of initial())destroy(t)
 const guards=mode.stats().guards[6]
 assert(guards>Math.max(...start))
 assert.equal(mode.stats().phase,'core')
 step(41)
 assert(mode.stats().charge>0)
 hit(core,110)
 assert.equal(core.hp,660)
 assert.equal(mode.stats().charge,0)
 const group=mode.towers.slice(7)
 assert.equal(group.length,3)
 for(let n=0;n<10;n++){hit(core,35);for(const t of group)hit(t)}
 step(43)
 assert(group.every(t=>t.hp===780&&t.flight&&t.pos.distanceTo(portal)>1))
 assert.equal(core.hp,660)
 assert.equal(mode.stats().links,3)
 step(180)
 const landed=mode.stats()
 assert.equal(landed.inbound,0)
 assert(group.every(t=>t.pos.y===-.16&&landed.guards[t.id]>0))
 assert(landed.units<=limit)
 for(const [j,t] of group.entries()){
   const from=t.pos.clone().addScaledVector(down,-t.height-3)
   assert.equal(mode.ray(from,down,4,0,true)?.unit,t)
   destroy(t)
   assert.equal(mode.stats().links,2-j)
   if(j<2){hit(core);assert.equal(core.hp,660)}
 }
 assert.equal(mode.stats().phase,'core')
 const last=mode.stats().guards[6]
 assert(last>Math.max(...start))
 destroy(core)
 step(145);assert(mode.won)
 mode.start();assert.equal(mode.towers.length,7)
 assert.equal(mode.stats().restored,false)
 for(const t of initial())destroy(t)
 hit(mode.towers[6],110);step(32)
 mode.reset();mode.start();step(2)
 assert.equal(mode.stats().links,6);assert.equal(mode.stats().inbound,0)
 assert(!scene.getObjectByName('Thistle 8').visible)
 mode.dispose()
 console.log('PASS',profile,{start,guards,relays:landed.guards.slice(7),last})
}
