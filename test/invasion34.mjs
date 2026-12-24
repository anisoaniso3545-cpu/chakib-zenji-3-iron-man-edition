import assert from 'node:assert/strict'
import {Scene,Vector3 as V} from 'three'
import {createBuildings} from '../src/buildings.js'
import {createCity} from '../src/city.js'
import {invasion33} from '../src/invasion33.js'
import {fleetSpine33} from '../src/fleet33.js'

// The same lots, spatial queries and fracture operations as the game.
// No renderer. Only the city's drawing context is stubbed.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const city=createCity(new Scene())
delete globalThis.document
const blocks=createBuildings(new Scene(),city.lots)
const scene=new Scene(),pos=new V(0,149,337),down=new V(0,-1,0)
const contacts=[]
let low=false,hurt=0
const hooks={
 quality:()=>low?'low':'high',
 ground:city.ground,
 wall:(o,d,l,r)=>blocks.ray(o,d,l,r),
 hurt:n=>{hurt+=n;return n},
 crater:(p,r,d,cause)=>{
   const n=blocks.damage(p,r,d)
   if(n&&r<12&&!cause){
     const dist=Math.min(...mode.units.filter(u=>u.kind==='capital').map(u=>fleetSpine33(u,0).distanceTo(p)))
     assert(dist<31,'impact is too far from the ship')
     contacts.push({time:mode.stats().age,distance:dist})
   }
   return n
 }
}
const mode=invasion33(scene,hooks)
const seconds=n=>{for(let i=0;i<Math.round(30*n);i++)mode.update(1/30,pos)}
const ships=()=>mode.units.filter(u=>u.kind==='capital')
const stats=()=>mode.stats()
const check=()=>mode.units.forEach(u=>assert(Number.isFinite(u.pos.lengthSq()+u.yaw+u.attack+u.flash+u.death)))
assert.equal(mode.active,false)
assert.equal(scene.children.length,0)
mode.start()
assert.equal(ships().length,1)
assert.equal(stats().links,6)
const core=mode.towers[6]
const top=core.pos.clone();top.y+=core.height*.8
mode.damage(top,22)
assert.equal(core.hp,core.maxHp)
const first=mode.towers[1]
const hover=first.pos.clone();hover.y+=first.height+4
const roof=mode.ray(hover,down,15,0,true)
assert(roof.invasion&&!roof.enemy&&roof.normal.y===1&&Math.abs(roof.distance-4)<.001)
seconds(5.9)
assert.equal(ships().length,1)
assert(ships()[0].pos.x<-62)
assert(mode.units.some(u=>u.source==='bay'&&u.kind==='bike'))
assert(mode.units.some(u=>u.source==='bay'&&u.ground))
seconds(.1)
assert.equal(ships().length,2)
assert.equal(stats().giants,2)
seconds(2)
assert(ships()[1].pos.x>-62)
const victim=ships()[0],head=fleetSpine33(victim,0)
const hit=mode.ray(head.clone().add(new V(0,18,0)),down,20,0)
assert(hit&&hit.invasion)
mode.damage(hit.point,10,down)
assert(victim.damage>0)
pos.set(-92,85,-19)
seconds(20)
check()
assert(stats().cityHits>0)
assert(stats().contacts>0&&contacts.length>0,'no ship-to-building contact')
assert(hurt>0,'weapons did not reach player')
assert(ships().every(s=>s.sortie>0),'both ships should deploy')
assert(stats().units<=30)
const before=stats()
for(const ship of ships()){
 for(let j=0;j<30&&ship.hp;j++)mode.damage(fleetSpine33(ship,0),12,down)
 assert(ship.hp>0&&ship.damage>=.4)
 for(let j=0;j<38&&ship.hp;j++)mode.damage(fleetSpine33(ship,0),12,down)
 assert.equal(ship.hp,0)
 assert.equal(ship.damage,1)
}
seconds(6)
assert.equal(ships().length,0)
seconds(3)
assert.equal(ships().length,1)
seconds(15)
assert.equal(ships().length,2)
assert.equal(stats().giants,4)
assert(stats().spawned>before.spawned)
assert(stats().drops>before.drops)
for(const relay of mode.towers.slice(0,6)){
  const point=relay.pos.clone();point.y+=relay.height*.71
  for(let i=0;i<54&&relay.hp;i++)mode.damage(point,5.15,down)
  assert.equal(relay.hp,0)
  if(stats().links){
    mode.damage(top,16)
    assert.equal(core.hp,core.maxHp)
  }
}
assert.equal(stats().phase,'core')
assert(mode.units.some(u=>u.guard))
seconds(1.05)
assert(stats().charge>0,'core should paint a target before firing')
seconds(1.42)
assert.equal(stats().charge,0)
for(let i=0;i<5;i++)mode.damage(top,5.15)
assert(core.hp>800&&core.hp<core.maxHp)
for(let i=0;i<30&&core.hp;i++)mode.damage(top,17)
assert.equal(stats().links,3)
assert.equal(core.hp,core.maxHp/2)
assert.equal(stats().inbound,3)
seconds(7)
for(const relay of mode.towers.slice(7)){
  for(let n=0;n<16&&relay.hp;n++)mode.damage(relay.pos,17)
  assert.equal(relay.hp,0)
}
assert.equal(stats().links,0)
for(let i=0;i<30&&core.hp;i++)mode.damage(top,17)
assert(mode.closing)
const total=stats().spawned
seconds(2.8)
assert(mode.units.some(u=>u.death>0))
seconds(2)
assert(mode.won&&mode.active)
assert.equal(stats().spawned,total)
assert.equal(stats().units,0)
assert(!mode.ray(hover,down,20))
assert.equal(mode.damage(top,35),0)
mode.reset()
assert(!mode.active&&mode.units.length===0&&mode.towers.length===0)
assert.equal(stats().fleet.visible,0)
low=true
mode.start()
seconds(3)
mode.start()
assert.equal(ships().length,1)
assert.equal(stats().links,6)
assert.equal(stats().age,0)
assert.equal(stats().damageTaken,0)
seconds(40)
assert.equal(stats().giants,2)
assert(stats().units<=18)
for(const relay of mode.towers.slice(0,6)){
  const point=relay.pos.clone();point.y+=relay.height*.71
  for(let i=0;i<14;i++)mode.damage(point,17)
}
assert.equal(stats().links,0)
assert(stats().units<=18)
seconds(4)
check()
assert(stats().units<=18)
check()
console.log(JSON.stringify({ships:before.giants,sortieTroops:before.drops,contactCount:before.contacts,
 firstContact:contacts[0],cityHits:before.cityHits,hurt:before.damageTaken,at28s:before.units,low:stats().units,
 waves:before.wave,spawns:before.spawned,victory:true}))
mode.dispose()
assert.equal(scene.children.length,0)
