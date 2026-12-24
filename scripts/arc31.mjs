import {Scene,Vector3 as V} from 'three'
import {strict as assert} from 'node:assert'
import {arcs} from '../src/arc31.js'
for(const rate of [15,30,60,144]){
 const scene=new Scene(),events=[]
 let wall=72
 function trace(o,d,len,r,terrain){
   assert(r>0&&terrain)
   const distance=(wall-o.x)/d.x
   if(distance>=0&&distance<=len)return {point:o.clone().addScaledVector(d,distance)}
 }
 const game=arcs(scene,trace,(h,d,scale)=>events.push({p:h.point,scale}))
 const launch=()=>game.launch(new V(0,8,0),new V(72,8,0),1.25)
 launch()
 for(let i=0;i<Math.floor(.26*rate);i++)game.update(1/rate)
 const state=game.stats()
 assert.equal(events.length,0)
 assert(state.positions[0][1]>9)
 game.update(0);assert.deepEqual(game.stats(),state)
 // Insert a new obstacle after takeoff. Sweeping the whole segment must
 // hit it, even when it lies between two displayed frames.
 wall=35.353
 for(let i=0;i<rate;i++)game.update(1/rate)
 assert.equal(events.length,1);assert.equal(events[0].scale,1.25)
 assert(Math.abs(events[0].p.x-wall)<.00001)
 assert.equal(game.stats().positions.length,0)
 wall=72;launch();game.update(1)
 assert.equal(events.length,2);assert(Math.abs(events[1].p.y-8)<.01)
 for(let i=0;i<10;i++)assert(launch())
 assert(!launch())
 game.clear();game.update(1);assert.equal(events.length,2)
 assert.equal(game.stats().positions.length,0)
 assert(scene.children[0].children.every(m=>!m.visible))
 wall=1e5;launch();game.update(5)
 assert.equal(game.stats().positions.length,0)
 assert.equal(events.length,2)
}
console.log('Arc, contact, delay, expiry, pause, capacity and reset OK')
