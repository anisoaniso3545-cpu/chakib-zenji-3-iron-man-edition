import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {createHero} from '../src/hero.js'
import {maneuvers} from '../src/aero.js'
import {suits} from '../src/suits.js'

const world=new Scene(),rig=createHero(world),air=maneuvers(world,{trick(){}})
const forward=new V(0,0,-1),right=new V(1,0,0),pos=new V(),v=new V()
const read=o=>o.getWorldPosition(new V())
let trials=0,maxLag=0
for(const fps of [20,30,60,120]){
 const dt=1/fps
 for(const sign of [-1,1]){
    air.reset(); v.set(sign*69,0,-21)
    for(let i=0;i<fps*.75;i++){
      air.update(dt,true,true,v)
      air.trim(dt,false,true,v,right,forward,true)
    }
    assert(sign*air.slip>.87&&air.carve>.99,'unexpected turn sign')
    air.ignition(pos,forward,v,null)
    assert.equal(air.move(dt,v,new V(0,0,-99),true),false,'throttle delayed')
    for(let i=0;i<fps*.5;i++){
      air.update(dt,true,false,v)
      air.trim(dt,false,false,v,right,forward,true)
      air.front.move(dt,pos,forward)
    }
    assert(Math.abs(air.slip)<.022&&air.front.gain===0)
 }
 for(let suit=0;suit<suits.length;suit++){
    air.reset()
    rig.update(0,{suit,showcase:true})
    v.copy(forward).multiplyScalar(suits[suit].boost)
    for(let i=-fps;i<fps*1.95;i++){
      const time=i/fps
      air.update(dt,true,false,v);air.trim(dt,time>=0,false,v,right,forward,true)
      if(time>=0)v.multiplyScalar(Math.exp(-dt*6.6))
      rig.update(dt,{time,suit,speed:v.length(),boost:Math.exp(-5*Math.max(0,time)),fly:1,arrest:air.settle,brakeAge:air.phase})
      for(const o of [rig.head,...rig.palms,...rig.feet])assert(o.matrixWorld.elements.every(Number.isFinite))
      if(i===Math.round(fps*.55)){
        assert(air.settle>.99)
        assert(read(rig.head).y>read(rig.hip).y+.45,'failed to pitch out of cruise')
        assert(read(rig.palms[1]).distanceTo(read(rig.palms[0]))>1.06,suits[suit].title+' arms collapsed')
      }
    }
    assert(air.settle<.001)
    trials++
 }
 // Resuming thrust cancels the gesture at any point in the flare.
 for(const at of [.09,.26,.56,.91]){
    air.reset();v.set(0,0,-88)
    for(let i=0;i<at*fps;i++)air.trim(dt,true,false,v,right,forward,true)
    let lag=0
    while(air.settle>.05&&lag<1){air.trim(dt,false,false,v,right,forward,true);lag+=dt}
    maxLag=Math.max(maxLag,lag)
    air.reset();assert(air.settle===0&&air.phase===3)
 }
}
assert(maxLag<.18)
console.log('AIR BRAKE OK',trials,'suit and frame rate combinations, max fade',maxLag)
