// Flat-ground manoeuvres with the production rig. Run with node test/bend.mjs.
import {strict as assert} from 'node:assert'
import {Scene, Vector3} from 'three'
import {createHero} from '../src/hero.js'

const h=createHero(new Scene()), dt=1/60
const boots=h.limbs.map(l=>l.boot.children.find(c=>c.isMesh&&c.material===h.material))
// Include every vertex on the rigid boot. The foot jets have separate geometry.
function roadGap(mesh){
  const vertices=mesh.geometry.attributes.position.array,m=mesh.matrixWorld.elements
  let y=Infinity
  for(let i=0;i<vertices.length;i+=3)y=Math.min(y,m[1]*vertices[i]+m[5]*vertices[i+1]+m[9]*vertices[i+2]+m[13])
  return y
}
const W=[1,0],idle=[0,0],D=[0,1]
const results={}
function probe(name,from,to,allowedSlip){
  let pairs=0,slip=0,ankle=0,bend=0,release=0,gap=Infinity,rise=-Infinity
  // Change direction at different points in the stride.
  for(const warmup of [36,41,47,49,52,57,60,65,73]){
    h.root.position.set(0,.021,0)
    h.root.rotation.y=0
    h.update(.01,{showcase:true,time:0,suit:0})
    let vx=0,vz=0,sprint=0
    const prev=[]
    for(let i=-warmup;i<42;i++){
      const [forward,side,turn=0]=i<0?from:to
      // Same ground speed, lateral weighting and damping as the game.
      const yaw=h.root.rotation.y+=turn*dt,c=Math.cos(yaw),s=Math.sin(yaw)
      const speed=12.6*(forward<0?.72:1)/Math.max(1,Math.hypot(forward,side*.96))
      vx+=((-forward*s+side*.96*c)*speed-vx)*(1-Math.exp(-15*dt))
      vz+=((-forward*c-side*.96*s)*speed-vz)*(1-Math.exp(-15*dt))
      h.root.position.x+=vx*dt;h.root.position.z+=vz*dt
      sprint+=(1-sprint)*(1-Math.exp(-10*dt))
      h.update(dt,{time:2+i*dt,suit:0,run:1,speed:Math.hypot(vx,vz),sprint,grounded:true})
      if(i< -1)continue
      for(const [j,l] of h.limbs.entries()){
        const {on,step,footRoll}=l.lock,tip=footRoll>0?.079:-.166
        const point=new Vector3(0,-.141,tip).applyMatrix4(l.boot.matrixWorld)
        const origin=l.boot.getWorldPosition(new Vector3()),knee=l.knee.rotation.x
        const last=prev[j]
        if(last){
          const shift=origin.distanceTo(last.origin)
          ankle=Math.max(ankle,shift)
          bend=Math.max(bend,Math.abs(knee-last.knee))
          if(!on&&last.on)release=Math.max(release,shift)
          if(on){
            const y=roadGap(boots[j])
            gap=Math.min(gap,y);rise=Math.max(rise,y)
            // Compare the same point on the same step, excluding heel-to-toe transfer.
            if(last.on&&last.tip===tip&&step>=last.step){
              pairs++
              slip=Math.max(slip,Math.hypot(point.x-last.point.x,point.z-last.point.z))
            }
          }
        }
        prev[j]={on,step,point,tip,origin,knee}
      }
    }
  }
  assert(pairs>=3&&release>0,name+' missing support or lift-off samples')
  assert(gap>=0&&rise<.03,name+' locked boot left road surface')
  assert(slip<allowedSlip,name+' planted drift '+slip)
  assert(ankle<.34&&release<.17,name+' ankle snap '+ankle+' / '+release)
  assert(bend<.47,name+' knee snap '+bend)
  results[name]={pairs,slip,ankle,bend,release,gap,rise}
}
probe('start',idle,W,.006)
probe('curve',W,[1,0,1.96],.006)
probe('stop',W,idle,.055)
probe('reverse',W,[-1,0],.07)
probe('pivot',W,D,.065)
probe('lateral',[0,-1],D,.085)
probe('diagonal',W,[-1,1],.07)
console.log('BEND OK',Object.fromEntries(Object.entries(results).map(([name,v])=>[name,{
  pairs:v.pairs,slipMm:Math.round(v.slip*1000),ankleMm:Math.round(v.ankle*1000),
  bendDeg:Math.round(v.bend*180/Math.PI),releaseMm:Math.round(v.release*1000)
}])))
