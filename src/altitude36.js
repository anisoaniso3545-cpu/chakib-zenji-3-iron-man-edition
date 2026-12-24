import {Vector3} from 'three'

export const CEILING=560, DECK_Y=400, PORTAL_Y=CEILING-25
export const TILT=Math.PI*.475, RELAY_HP=780, CAPITAL_HP=2650
const sin=Math.sin(TILT),cos=Math.cos(TILT)
const normal=new Vector3()

// Same local plane as the Blender aperture. The outer array reaches 97 m.
// Motion is substepped, so even a boosted step is shorter than the half-depth.
export function deflect(p,v,portal,scale){
 const x=p.x-portal.x,y=p.y+1-portal.y,z=p.z-portal.z
 if(Math.abs(y)>26||Math.abs(x)>100||Math.abs(z)>103)return false
 const h=y*sin-z*cos,b=y*cos+z*sin,r=Math.hypot(x,b)
 const radial=98*scale+1-r,axial=9*scale+1.5-Math.abs(h)
 if(radial<=0||axial<=0)return false
 if(radial<axial&&r>.001)normal.set(x/r,cos*b/r,sin*b/r)
 else normal.set(0,sin,-cos).multiplyScalar(h<0?-1:1)
 p.addScaledVector(normal,Math.min(radial,axial)+.002)
 v.addScaledVector(normal,-Math.min(0,v.dot(normal)))
 return true
}
