import {strict as assert} from 'node:assert';
import {Scene,Vector3 as V} from 'three';
import {createBuildings} from '../src/buildings.js';
import {createCity} from '../src/city.js';

// CPU checks only. The identical city generator is used, with drawing calls
// stubbed out because no browser or canvas is needed for spatial queries.
const gradient=()=>({addColorStop(){}});
const ctx=new Proxy({
  createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})
},{get:(target,key)=>target[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const lots=createCity(new Scene()).lots;
delete globalThis.document;
const lot=lots.find(l=>l.x===32&&l.z===248);
assert(lot,'ASTORIA lot missing');
const scene=new Scene(),events=[];
let seconds=0;
const contacts=[];
scene.userData.onCollapse=(p,width,phase)=>events.push({p,width,phase,seconds});
scene.userData.onFloorImpact=(p,width,heading,equipment)=>contacts.push({p,width,heading,equipment,seconds});
const buildings=createBuildings(scene,lots);
const original=scene.children.map(m=>m.geometry.index?.array.slice());
const dir=new V(0,0,-1),front=lot.z+lot.d/2;
const start=(x=lot.x,y=22)=>new V(x,y,front+6);
const trace=(p,r=0,distance=lot.d+6)=>buildings.ray(p,dir,distance,r);
const checkClean=()=>{
  assert.equal(scene.children.length,original.length);
  scene.children.forEach((m,i)=>assert.deepEqual(m.geometry.index?.array,original[i]));
};
const shoot=(point,r,castRadius=0)=>{
  const hit=trace(point,castRadius);
  assert(hit?.building);assert.equal(hit.id,lot.id);
  assert(buildings.damage(hit.point,r,dir)>0);
};

// The mouth of the opening must follow the impact instead of snapping to a
// four-metre bay. A short ray samples only the street-facing wall.
shoot(start(31.3,17.4),3.8);
assert(!trace(start(31.3,17.4),0,7));
assert(trace(start(31.3,17.4))?.distance>7);
const edges=new Set();
for(let y=14;y<20.8;y+=.25)for(let x=25;x<38;x+=.125){
  if(!trace(start(x,y),0,7)){edges.add(x);break}
}
assert(edges.size>=8,'rim must contain sub-metre variations');
const shell=scene.getObjectByName('Fractured masonry '+lot.id);
assert(shell);
for(const a of Object.values(shell.geometry.attributes))assert(a.array.every(Number.isFinite));
assert(shell.geometry.index.array.every(v=>v<shell.geometry.attributes.position.count));
buildings.reset();checkClean();

// The beam is a ray, whereas a moving suit sweeps two spheres. Check the
// complete traversable opening at floor boundaries as well as mid-storey.
let tunnels=0;
for(const height of [2,3.8,4.2,14.2,17.1,22,23.9,27.8,31.2,35.9]){
  for(const radius of [3.2,5.15,6.9]) {
    const p=start(lot.x,height);
    let shots=0;
    while(trace(p)&&shots<24){shoot(p,radius);shots++}
    assert(shots>1&&shots<24);
    for(const dy of [-.61,0,.56]){
      assert.equal(trace(start(lot.x,height+dy),.4),null,'suit caught on slab at '+height+' m, r='+radius);
    }
    assert.equal(trace(start(lot.x+lot.w/2-2,height),.4)?.id,lot.id);
    buildings.reset();tunnels++;
  }
}
checkClean();
events.length=0;
const initial=trace(start(lot.x,3));
let tilted=false,branches=0,spread=0,hasLoad=false;
const checked=new Set();
for(let step=0;step<220;step++) {
  seconds=step/30;
  if(step<24&&step%3===0)buildings.damage(initial.point,6+(step/3)*11,dir,initial);
  buildings.update(1/30);
  const masonry=scene.children.filter(m=>m.name==='Falling masonry '+lot.id);
  if(masonry.length){
    const yaw=masonry.map(m=>m.rotation.y);
    spread=Math.max(spread,Math.max(...yaw)-Math.min(...yaw));
    branches=Math.max(branches,masonry.length);
  }
  for(const m of scene.children) {
    if(m.name==='Rooftop load '+lot.id)hasLoad=true;
    if((m.name.startsWith('Rooftop load ')||m.name.startsWith('Falling masonry '))&&!checked.has(m)){
      checked.add(m);
      const g=m.geometry;
      for(const a of Object.values(g.attributes)){
        assert.equal(a.count,g.attributes.position.count);
        assert(a.array.every(Number.isFinite));
      }
      assert(g.index.array.every(v=>v<g.attributes.position.count));
    }
    if(m.isInstancedMesh){assert(m.count<=m.instanceMatrix.count);continue}
    if(Math.abs(m.rotation.x)+Math.abs(m.rotation.z)>.1)tilted=true;
    assert(m.position.toArray().every(Number.isFinite));
  }
  const hit=trace(start());
  if(hit){assert(Number.isFinite(hit.distance));assert(Math.abs(hit.normal.length()-1)<1e-5)}
}
assert(tilted,'upper storeys did not lean');
assert(hasLoad,'roof machinery disappeared when support was lost');
assert(branches>=4&&branches<=12);
assert(spread>.1,'fracture branches did not separate');
assert.deepEqual(events.map(e=>e.phase),['release','settle']);
assert(contacts.length>4&&contacts.at(-1).equipment,'rooftop load must land last');
assert(contacts.every(e=>e.width>0&&e.p.toArray().every(Number.isFinite)&&Math.abs(e.heading.length()-1)<1e-5));
assert(contacts[0].seconds>events[0].seconds&&contacts.at(-1).seconds<events[1].seconds);
const duration=events[1].seconds-events[0].seconds;
assert(duration>1.75&&duration<2.6,'hotel collapse timing');
const pile=scene.getObjectByName('Fallen cornices');
assert(pile.count>24&&pile.count<=pile.instanceMatrix.count);
const resting=pile.instanceMatrix.array.slice();
for(let i=0;i<60;i++)buildings.update(1/30);
assert.deepEqual(resting,pile.instanceMatrix.array,'loose slabs must come to rest');
assert(!scene.children.some(m=>m.name.startsWith('Falling masonry ')||m.name.startsWith('Rooftop load ')));
assert.equal(events.length,2);
assert(events.every(e=>e.width>0&&e.p.toArray().every(Number.isFinite)));
assert.equal(trace(start()),null);
buildings.reset();checkClean();assert.equal(trace(start()).id,lot.id);
assert.equal(pile.count,0);
// The broken floor above a surviving shop can collect masonry. If the
// storefront is then destroyed, no slab may hover at the old elevation.
const shopStrike=trace(start(27,9));
buildings.damage(shopStrike.point,98,dir,shopStrike);
for(let f=0;f<190;f++)buildings.update(1/30);
const pileTop=()=>{
  let h=0;
  for(let i=0;i<pile.count;i++)h=Math.max(h,pile.instanceMatrix.array[i*16+13]);
  return h;
};
assert(pileTop()>4,'surviving storefront should catch fallen masonry');
const lowerStrike=trace(start(27,2));
assert.equal(lowerStrike.id,lot.id);
buildings.damage(lowerStrike.point,98,dir,lowerStrike);
for(let f=0;f<90;f++)buildings.update(1/30);
assert(pileTop()<1,'leftover rubble must fall again when its support is removed');
buildings.reset();checkClean();
// Exercise a very tall multi-stage crown and its antenna. Increasing the
// floor count must not turn it into a draw call per floor or per window.
const high=lots.reduce((a,b)=>a.floors>b.floors?a:b);
const frontHigh=new V(high.x,3,high.z+high.d/2+.5);
const strike=buildings.ray(frontHigh,dir,12);
assert.equal(strike.id,high.id);
buildings.damage(strike.point,Math.hypot(high.w,high.d)*1.5,dir,strike);
const tallBranches=scene.children.filter(m=>m.name==='Falling masonry '+high.id).length;
assert(tallBranches>1&&tallBranches<=12);
assert(scene.getObjectByName('Rooftop load '+high.id));
for(let f=0;f<360;f++)buildings.update(1/45);
assert(!scene.children.some(m=>m.name.startsWith('Falling masonry ')||m.name.startsWith('Rooftop load ')));
buildings.reset();checkClean();
buildings.dispose();assert.equal(scene.children.length,0);
console.log({lots:lots.length,contourOffsets:edges.size,tunnels,tilted,collapseEvents:events.length,branches,tallBranches,duration,spread});
