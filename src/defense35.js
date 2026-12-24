import {RELAY_HP} from './altitude36.js'
import {Vector3,MathUtils} from 'three'

// Open sites surveyed against the rendered city. Draw once from each region
// to guarantee three different approaches, including in the same random seed.
export const regions=[
 [[-416,-513,'West End'],[-312,-321,'Exchange'],[-208,-405,'Crossroads'],[-312,-417,'West Avenue']],
 [[416,-513,'East End'],[312,-213,'East Bank'],[208,-213,'Junction'],[416,-201,'East Market']],
 [[-312,519,'South Park'],[-104,411,'South Gate'],[104,519,'South Plaza'],[208,315,'South Bank']]
]
const {sin,cos,PI}=Math
export function reinforcements(portal,ground,random=Math.random){
 return regions.map((sites,n)=>{
   const start=Math.floor(random()*sites.length)
   // Prefer an undamaged footprint, even if a blast opened a crater.
   let choice=sites[start],best=Infinity
   for(let j=0;j<sites.length;j++){
     const site=sites[(start+j)%sites.length],[x,z]=site
     const floor=ground(x,z)
     let slope=Math.abs(floor)
     for(let k=0;k<8;k++)slope=Math.max(slope,Math.abs(ground(x+7*cos(k*PI/4),z+7*sin(k*PI/4))-floor))
     if(slope<best){best=slope;choice=site}
     if(best<.34)break
   }
   const [x,z,name]=choice,landing=new Vector3(x,ground(x,z)-.16,z)
   const pos=portal.clone(),height=[68,75,63][n]
   const flight={time:-n*.49,progress:0,duration:3.85+landing.distanceTo(portal)/525,
     landing,angle:Math.atan2(x-portal.x,z-portal.z),tilt:0,scale:.001,trail:portal.clone()}
   return {id:7+n,core:false,name,pos,height,radius:4.6,hp:RELAY_HP,maxHp:RELAY_HP,flash:0,fall:0,flight,vy:0}
 })
}

// Bank out of the aperture, clear the skyline, then drop vertically. The
// previous point follows the flight, keeping the streak independent of FPS.
export function arrive(t,dt,portal,ground){
 const f=t.flight
 f.time+=dt
 if(f.time<0)return false
 const p=f.progress=Math.min(1,f.time/f.duration)
 const travel=MathUtils.smoothstep(p,0,.74),dive=MathUtils.smootherstep(p,.72,1)
 const transit=MathUtils.smootherstep(p,.15,.46)
 f.tilt=1.48*MathUtils.smoothstep(p,0,.12)*(1-MathUtils.smootherstep(p,.48,.76))
 f.scale=.06+.94*MathUtils.smoothstep(p,0,.24)
 f.trail.lerp(t.pos,1-Math.exp(-dt*7))
 t.pos.lerpVectors(portal,f.landing,travel)
 // The aperture is opaque from below. Emerge beneath its rim before
 // crossing the city so the player at the core sees each launch.
 t.pos.y=portal.y-72*MathUtils.smoothstep(p,0,.13)+(387-portal.y)*transit+sin(PI*travel)*9
 t.pos.y+=(f.landing.y-t.pos.y)*dive
 if(p<1)return false
 t.pos.copy(f.landing)
 t.pos.y=ground(t.pos.x,t.pos.z)-.16
 t.flight=null;t.flash=1
 return true
}
