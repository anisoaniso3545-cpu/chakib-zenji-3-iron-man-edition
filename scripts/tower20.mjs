import {strict as assert} from 'node:assert'
import {Scene, Vector3 as V, Raycaster} from 'three'
import {createCity} from '../src/city.js'
import {createBuildings} from '../src/buildings.js'
import {model19} from '../src/assets19.js'
import {runway as deck, isDeck, runwayIntact} from '../src/runway.js'

// Use the actual lot generator. Only texture painting requires a canvas stub.
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new Scene(),city=createCity(scene)
assert.equal(city.lots.filter(isDeck).length,1)
const site=city.lots.find(isDeck)
assert.equal(site.id,393)
assert.equal(site.seed,1772444133)
const old=city.lots.find(t=>t.x===32&&t.z===144)
assert(old&&!isDeck(old),'Old waterfront roof still owns a deck')
const parts=model19('tower')
assert.deepEqual(new Set(parts.map(p=>p.name)),new Set(['Pier','Fin','Mast','Vault','Apron','Rib','Lobby']))
assert(parts.some(p=>p.name==='Vault'&&p.material==='LED.Ivory'))
const world=createBuildings(scene,city.lots)
const tower=scene.getObjectByName('AEGIS Tower A'),indices=tower.geometry.index.array
const initial=indices.slice()
const g=tower.geometry,full=g.drawRange.count
const viewAt=d=>tower.onBeforeRender(null,null,{position:new V(deck.x,deck.top,deck.z-d)})
viewAt(640)
const far=g.drawRange.count
assert.equal(g.drawRange.start,full)
assert(far<full*.5)
viewAt(0)
assert.equal(g.drawRange.start,0)
const x=deck.x,y=deck.top,up=new V(0,1,0),down=new V(0,-1,0)
const out=new V(0,0,-1),back=new V(0,0,1)
const floorAt=z=>world.ray(new V(x,y+3,z),down,4)
function check(){
  assert(runwayIntact(world),'Launch route not restored')
  assert.deepEqual(indices,initial,'Static tower changed after reset')
  assert(!world.ray(new V(old.x,55,178),out,168,.4),'Old tunnel remains in collision field')
  assert(!world.ray(new V(x,y+2,deck.apron+.5),down,4))
  assert(!world.ray(new V(x,y+2,deck.exit-.5),down,4))
  for(let z=deck.exit+.25;z<deck.apron;z+=.5){
    const floor=floorAt(z),roof=world.ray(new V(x,y+3,z),up,32)
    assert.equal(floor?.id,site.id)
    assert(Math.abs(floor.point.y-y-.17)<.005)
    if(z<deck.end)assert(roof&&roof.distance>4)
    else assert(!roof,'Landing approach must be open')
  }
  for(const [z,direction] of [[deck.apron+7,out],[deck.exit-7,back]]){
    const origin=new V(x,y+3,z),length=deck.apron-deck.exit+14
    assert(!world.ray(origin,direction,length,.53),'Physical collision inside passage')
    assert(!new Raycaster(origin,direction,.01,length).intersectObject(tower,false).length,'Visual tunnel obstructed')
  }
  assert(!world.ray(new V(x,y+3,deck.exit),out,500,1),'Distant tower blocks level departure')
}
check()
// The angled load-bearing chord under the tunnel must be a physical
// surface while the space between the two supports remains passable.
const pier=world.ray(new V(x+4.57,y-40,94),up,39)
assert(pier?.id===site.id&&Math.abs(pier.normal.z)>.3)
assert(!world.ray(new V(x,y-40,94),up,39))
const logo=world.ray(new V(x,y+30,deck.apron+8),out,48)
assert.equal(logo?.id,site.id)
assert(world.damage(logo.point,2,out,logo)>0)
assert(world.ray(new V(x,y+30,deck.apron+8),out,48))
for(let i=0;i<4;i++)world.damage(logo.point,10,out,logo)
assert(world.hardware().moving>0)
viewAt(640)
assert.equal(g.drawRange.start,0,'Coarse silhouette would restore missing cells')
assert(!world.ray(new V(x,y+30,deck.apron+8),out,48))
assert(runwayIntact(world),'Sign loss must not disable the ramp')
world.reset()
check()
for(const z of [deck.apron-5,deck.spawnZ,deck.exit+65]){
  const h=floorAt(z)
  assert(world.damage(h.point,6,down,h)>0)
  for(let i=0;i<4;i++)world.damage(h.point,6,down,h)
  assert(!runwayIntact(world),'Destroyed floor misreported as intact')
  // The original static deck cannot show through the detached span.
  const source=new Raycaster(new V(x,y+3,z),down,.01,4)
  assert.equal(source.intersectObject(tower,false).length,0,'old deck surface remains after separation')
  world.reset()
  check()
}
assert(world.damage(new V(x,14,deck.z),41,out)>1000)
assert(world.stats.collapses>0)
assert(!runwayIntact(world),'Tower fell but launch still enabled')
for(let i=0;i<24;i++)world.update(1/60)
assert(scene.children.some(m=>m.name==='Falling launch span '+site.id))
world.reset()
check()
assert(!scene.children.some(m=>m.name==='Falling launch span '+site.id))
assert.equal(world.stats.collapses,0)
world.dispose()
console.log('TOWER OK',JSON.stringify({site:site.id,top:y,launch:deck.apron-deck.exit,triangles:full/3,distant:far/3,primitives:parts.length}))
