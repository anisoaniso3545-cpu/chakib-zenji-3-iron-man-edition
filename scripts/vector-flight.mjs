import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto(pathToFileURL(resolve(process.argv[2]||'test/diagnostics.html')).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:16000})
  const results=await page.evaluate(()=>{
    const p=pilot,h=p.hero,game=document.getElementById('game'),frames=[]
    const vec=(x=0,y=0,z=0)=>p.pos.clone().set(x,y,z)
    const at=n=>n.getWorldPosition(vec())
    const step=(fps=30)=>p.step(1/fps)
    for(let i=0;i<15;i++)step()
    p.play(false,true)
    // Set only the camera and a safe initial position. Each case accelerates,
    // shoots with the actual controls, then releases the trigger in flight.
    for(const [keys,button,fps,yaw,pitch] of [
      ['KeyC',-1,30,0,0],['Space',-1,60,1.34,.04],
      ['KeyA',0,30,0,0],['KeyD',2,60,.75,.19],
      ['KeyS',0,30,0,0],['KeyS',2,20,-1.21,-.19],
      ['KeyS KeyA',0,60,.8,.24],['KeyW KeyD',2,30,-.46,.11],
      ['KeyW KeyC',0,30,-1.22,-.11],['KeyW Space',2,30,.4,.16]
    ]){
      p.keys.clear();p.acro.reset();p.aero.reset();p.vel.setScalar(0)
      p.look(yaw,pitch);p.pos.set(0,218,0);p.setFly(true)
      for(let f=0;f<18;f++)step()
      for(const k of keys.split(' '))p.keys.add(k)
      const sight=vec(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
      const q=h.pivot.quaternion.clone()
      let body=1,plume=-1,hand=1,shots=0,rollRate=0,vertical=0
      for(let f=0;f<fps*1.77;f++){
        if(button>=0&&f===Math.round(.52*fps))game.dispatchEvent(new MouseEvent('mousedown',{button}))
        if(button>=0&&f===Math.round(1.25*fps))window.dispatchEvent(new MouseEvent('mouseup',{button}))
        step(fps)
        if(f>.5*fps||keys==='KeyC')rollRate=Math.max(rollRate,q.angleTo(h.pivot.quaternion)*fps)
        q.copy(h.pivot.quaternion)
        if(f<.91*fps)continue
        const v=p.vel.clone().normalize(),torso=at(h.head).sub(at(h.hip)).normalize()
        body=Math.min(body,v.dot(torso))
        if(Math.abs(v.y)<.22)vertical=Math.max(vertical,Math.abs(torso.y))
        for(const l of h.limbs){
          const jet=l.sole.children[0]
          if(!jet.visible)throw Error('Missing boot jet')
          plume=Math.max(plume,vec(0,-1).transformDirection(jet.matrixWorld).dot(v))
          if(l.shot>.9&&f<1.24*fps){
            hand=Math.min(hand,vec(0,0,-1).transformDirection(l.palm.matrixWorld).dot(sight))
            shots++
          }
        }
      }
      const round=n=>+n.toFixed(3)
      frames.push({keys,button,fps,body:round(body),plume:round(plume),vertical:round(vertical),rollRate:round(rollRate),hand:round(hand),shots})
    }
    // Both palm lines should still hit a real target while crossing its
    // facade. Use a fresh hotel, before any impact has damaged the lot.
    const hotel=p.city.lots.find(l=>l.x===32&&l.z===248)
    p.keys.clear();p.acro.reset();p.aero.reset();p.vel.setScalar(0)
    p.look(0,0);p.pos.set(44,20,hotel.z+hotel.d/2+27);p.setFly(true)
    for(let i=0;i<18;i++)step()
    p.keys.add('KeyA')
    for(let i=0;i<9;i++)step()
    const initial=p.state().hitCount
    game.dispatchEvent(new MouseEvent('mousedown',{button:2}))
    for(let i=0;i<13;i++)step()
    window.dispatchEvent(new MouseEvent('mouseup',{button:2}))
    return {frames,damage:p.state().hitCount-initial}
  })
  console.table(results.frames)
  assert.deepEqual(errors,[])
  assert(results.damage>0,'Both palm beams missed while strafing')
  for(const sample of results.frames){
    const {button,body,plume,vertical,rollRate,hand,shots}=sample
    assert(body>.93&&plume<-.93&&vertical<.42&&rollRate<15,JSON.stringify(sample))
    if(button>=0)assert(hand>.95&&shots>2,JSON.stringify(sample))
  }
  console.log('VECTOR FLIGHT OK',results.frames.length,results.damage,'segments')
}finally{await browser.close()}
