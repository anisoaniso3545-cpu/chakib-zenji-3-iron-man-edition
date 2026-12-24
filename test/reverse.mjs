import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {maneuvers} from '../src/aero.js'

let sounds=0,trials=0
const a=maneuvers(new Scene(),{trick(){sounds++}})
const origin=new V(2,77,-15),idle=new V(),front=new V(0,0,-1),right=new V(1,0,0)
const p=new V(),v=new V()
function restart(){
  p.copy(origin);v.set(3,0,-7)
  sounds=0;a.reset()
}
for(const fps of [20,30,60,120]){
  const dt=1/fps
  for(const yaw of [0,Math.PI/2,Math.PI,-.69]){
    restart()
    const forward=new V(-Math.sin(yaw),0,-Math.cos(yaw))
    const look=forward.clone().setY(.47).normalize()
    assert(a.spring(p,v,look))
    // main forwards the original press. Ignore it during the preload.
    a.key('KeyV',p,v,look,right)
    assert.equal(a.label,'Back vault')
    assert.equal(sounds,0)
    let top=0,angle=0
    for(let i=1;i<=1.2*fps;i++){
      const t=i*dt
      assert.equal(a.reversal(dt),0,'camera yaw changed')
      a.update(dt,true,false,v)
      a.trim(dt,true,false,v,right,look,true)
      if(i===2){
        // Turning the camera or tapping another trick does not redirect the leap.
        look.set(.1,.2,.3).normalize()
        a.key('KeyB',p,v,look,right)
        a.key('KeyZ',p,v,look,right)
        assert(!a.spring(p,v,look))
      }
      if(t<1.2-1e-8){
        const u=t/1.2
        assert(Math.abs(a.rebound-u)<1e-8)
        assert(a.flip>=angle&&a.flip<=2*Math.PI,'rotation went backwards')
        angle=a.flip
        assert(a.move(dt,v,idle))
        p.addScaledVector(v,dt)
        if(u<=.135){
          assert(p.equals(origin),'feet translated during anticipation')
          assert.equal(sounds,0)
        }else assert.equal(sounds,1)
        const delta=p.clone().sub(origin)
        assert(delta.y>=0&&delta.dot(forward)<1e-8)
        top=Math.max(top,delta.y)
      }
    }
    const distance=p.clone().sub(origin).setY(0)
    assert(angle>6.28&&top>4.18&&top<4.22)
    assert(Math.abs(distance.length()-11.24928)<1e-6,'frame-dependent horizontal travel')
    assert(Math.abs(p.y-origin.y-3.27096)<1e-6,'frame-dependent lift')
    assert(distance.normalize().dot(forward)<-.99999)
    assert.equal(a.flip,0);assert.equal(a.rebound,0);assert.equal(a.label,'')
    assert.equal(a.move(dt,v,idle),false)
    trials++
  }
  // Give movement back gradually before the pose is fully upright.
  restart();a.spring(p,v,front)
  const strafe=right.clone().multiplyScalar(15)
  let lateral=0
  for(let i=1;i<1.2*fps;i++){
    a.update(dt,true,false,v);a.move(dt,v,strafe)
    assert(v.x>=lateral)
    if(a.rebound<.74)assert.equal(v.x,0)
    lateral=v.x
  }
  assert(lateral>13)
  for(const key of ['KeyV','KeyZ']){
    restart();a.key(key,p,v,front,right)
    const flip=key==='KeyV'
    assert.equal(a.label,flip?'Flip':'Reversal')
    let yaw=0
    for(let i=1;i<=fps;i++){
      yaw+=a.reversal(dt);a.update(dt,true,false,v)
      assert.equal(a.rebound,0)
      if(i*dt<.68)assert(flip?a.flip<0:a.flip>0)
      a.move(dt,v,idle)
    }
    assert(Math.abs(yaw-(flip?0:Math.PI))<1e-8)
  }
}
for(const stop of ['landing','reset']){
  restart();assert(a.spring(p,v,front))
  a.update(.08,true,false,v)
  if(stop==='landing')a.update(.03,false,false,v)
  else a.reset()
  a.update(.25,true,false,v)
  assert.equal(sounds,0)
  assert.equal(a.rebound,0);assert.equal(a.flip,0);assert.equal(a.label,'')
}
console.log('BACK VAULT OK',trials,'trajectories, yaw held, 11.25 m back, +3.27 m hover, V/Z unchanged')
