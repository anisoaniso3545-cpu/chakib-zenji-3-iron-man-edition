import {Color,Vector3,Quaternion} from 'three'

// Paired trusses connect the river launch to the permanent tower's
// command deck. Each bay is both a collider and a separate demolition load.
export const runway={x:-156,z:144,spawnZ:166,exit:16.5,lift:134,top:176,anchor:120,spacing:4.5,end:174,apron:192}
const deck=new Color(0x111726),seam=new Color(0x070d16),trim=new Color(0x28323e)
const ribs=new Color(0x0b121c),steel=new Color(0x505664),edges=new Color(0x92572a)
const blue=new Color(0x53bbff),white=new Color(0xe3f6ff),amber=new Color(0xff9d28)
const apron=new Color(0x8795a4),ribSteel=new Color(0x627383),beacon=new Color(0xe89539),glass=new Color(0x273c58)
const siding=Array(6).fill(-4)
const glow=[-2,-2,-2,-2,-2,-2],metal=[-3,-3,-3,-3,-3,-3]
export function isDeck(lot){return lot.x===runway.x&&lot.z===runway.z&&lot.w===48&&lot.d===52&&lot.floors*4===runway.top}
// A restart must also work after a player destroys the ramp and returns.
// Inspect the actual collision field, including displaced and falling bays.
const deckProbe=new Vector3(),down=new Vector3(0,-1,0),ahead=new Vector3(0,0,-1)
export function runwayIntact(buildings){
  const {x,top,exit,end,spacing,apron}=runway
  for(let z=exit+spacing*.5;z<apron;z+=spacing){
    const floor=buildings.ray(deckProbe.set(x,top+3,z),down,4)
    if(!floor||floor.moving||Math.abs(floor.point.y-top-.17)>.01)return false
  }
  return !buildings.ray(deckProbe.set(x,top+3,end+1),ahead,end+2-exit,.5)
}
export function installDeck(put,x,y){
  for(let z=runway.exit+runway.spacing*.5;z<runway.end;z+=runway.spacing){
    const k=mouth(z)
    put(x,y,z,11*k,.17,4.5,deck,'deck')
    for(const s of [-1,1])put(x+s*5.91*k,y,z,.82*k,8.35*k,4.5,ribs,'wall')
    put(x,y+8.35*k,z,12.64*k,.72*k,4.5,ribs,'canopy')
  }
}
// The same two section profiles define the mesh, camera sweep and impact volume.
function mouth(z){
  return 1+1.86*Math.max(0,Math.min(1,(133-z)/116))
}
function beams(x,y,z,s) {
  return [
    [x-s*3.23,y+5.88,z-1.76,7.23,.54,.52,-s*.785],
    [x-s*2.18,y+1.94,z-1.76,3.84,.49,.5,s*.785],
    [x-s*3.54,y+.42,z-1.76,.46,.84,.57,0],
    [x-s*.72,y+.74,z,.78,1.05,4.41,0]
  ].map(([xx,yy,zz,w,h,d,a])=>[x+(xx-x)*mouth(z),y+(yy-y)*mouth(z),zz,w*mouth(z),h*mouth(z),d,a])
}
// The lower chords taper back to the tower. Each segment belongs to the
// bay directly above it, including its rotated collision volume in a fall.
function chords(x,y,z){
  const first=runway.anchor-16*runway.spacing
  if(z<first||z>runway.anchor)return []
  const a=Math.atan(.4),h=.67+.4*(z-first),parts=[]
  for(const s of [-1,1]){
    const u=x+4.57*s
    parts.push([u,y-h,z,1.56,1.29,runway.spacing/Math.cos(a)+.045,a])
    if((z-first)%9<4.5)parts.push([u,y-h*.5,z,1.07,h,.92,0])
  }
  return parts
}
export function attachTrusses(p) {
  const b=p.b,x=(b[0]+b[3])*.5,z=(b[2]+b[5])*.5,under=p.kind==='deck'
  const members=under?chords(x,b[1],z):beams(x,b[1],z,x<runway.x?-1:1)
  const axis=under?new Vector3(1,0,0):new Vector3(0,0,1)
  if(members.length)p.trusses=members.map(([xx,yy,zz,w,h,d,a])=>{
    const rotation=new Quaternion().setFromAxisAngle(axis,a)
    return {center:new Vector3(xx,yy,zz),rotation,inv:rotation.clone().invert(),b:[-w/2,-h/2,-d/2,w/2,h/2,d/2]}
  })
}
export function drawDeck(batch,b,kind,x,y,z){
  const k=mouth(z)
  const front=z<38
  const side=x<runway.x?-1:1
  const lamp=side>0&&z<132?amber:blue
  // These ribs are attached to a parent fixture. When the fixture drops
  // the local vertex frame and the silhouette of the ribs drop with it.
  function part(cx,cy,cz,w,h,d,c,lit=0,roll=0,pitch=0){
    const first=batch.pos.length
    batch.solid([cx-w*.5,cy-h*.5,cz-d*.5,cx+w*.5,cy+h*.5,cz+d*.5],c,lit===1?glow:lit===2?metal:lit===3?siding:null)
    if(!roll&&!pitch)return
    const a=roll||pitch,cs=Math.cos(a),sn=Math.sin(a),q=roll?0:1,m=roll?cx:cy,l=roll?cy:cz
    for(let i=first+q;i<batch.pos.length;i+=3){
      const u=batch.pos[i]-m,v=batch.pos[i+1]-l,n=batch.norm[i],t=batch.norm[i+1]
      batch.pos[i]=m+cs*u-sn*v;batch.pos[i+1]=l+sn*u+cs*v
      batch.norm[i]=cs*n-sn*t;batch.norm[i+1]=sn*n+cs*t
    }
  }
  const nose=z<runway.exit+runway.spacing,gate=z>runway.end-runway.spacing
  if(kind==='deck'){
    for(const [u,v,q,w,h,d,a] of chords(x,y,z)){
      part(u,v,q,w,h,d,a?ribSteel:glass,3,0,a)
      if(a)part(u,v,q,w+.12,.23,d,beacon,3,0,a)
    }
    const h=b[4]
    if(nose)part(x,y-.05,z-2.28,11*k,.36,.15,apron,3)

    if(k>1)for(const s of [-1,1])part(x+s*(2.66+2.75*k),h+.005,z,5.5*k-5.31,.012,4.48,trim,2)
    for(const s of [-1,1]){
      part(x+s*1.17,h+.006,z,2.32,.012,4.46,seam,2)
      for(let j=0;j<7;j++)part(x+s*1.24,h+.014,z+j*.615-1.86,2.15,.007,.084,front?trim:ribs,2)
      part(x+s*2.39,h+.006,z,.091,.014,4.46,seam)
      part(x+s*2.56,h+.013,z,.21,.023,4.48,steel,2)
      part(x+s*2.73,h+.012,z,.06,.02,4.46,edges)
      part(x+s*2.56,h+.029,z+.71,.055,.013,.29,trim,2)
      part(x+s*4.06,h+.006,z,2.21,.012,4.45,ribs,2)
      part(x+s*3.94,h+.022,z,.066,.015,4.34,trim)
      for(let k=0;k<8;k++)part(x+s*3.39,h+.018,z+k*.55-1.94,.76,.019,.063,seam)
      for(const q of [-1,1]){
        part(x+s*1.79,h+.022,z+q*1.13,.185,.021,.41,seam)
        part(x+s*1.79,h+.035,z+q*1.13,.059,.009,.156,white,1)
      }
      part(x+s*.067,h+.019,z,.039,.009,4.44,trim,2)
      // A paired strip of steel channels recedes to the far opening.
      part(x+s*.316,h+.022,z,.301,.02,4.48,steel,2)
      part(x+s*.57,h+.026,z,.047,.03,4.46,ribs,2)
      part(x+s*.744,h+.022,z,.116,.02,4.46,trim,2)
      part(x+s*2.39,y-.046,z,.64,.099,4.5,trim)
    }
  }else if(kind==='wall'){
    const s=side
    if(k>1)part(x-s*.43*k,y+4.18*k,z-1.96,.21*k,8.35*k,.5,seam)
    part(x-s*.439*k,y+3.99*k,z,.071,7.85*k,4.17,deck,2)
    for(const dz of [-1.76,1.76]){
      part(x-s*.52*k,y+4.13*k,z+dz,.26*k,8.3*k,.24,trim)
      part(x-s*.662*k,y+4.13*k,z+dz,.044,8.24*k,.104,seam)
    }
    part(x-s*.47,y+4.8,z,.055,2.7,2.83,seam)
    part(x-s*.505,y+4.8,z,.03,2.53,2.68,ribs)
    if(z>154||z<35)part(x-s*.54,y+4.45,z,.033,1.12,.064,lamp,1)
    part(x-s*.54,y+5.73,z,.035,.075,.066,white,1)
    for(const [xx,yy,zz,w,h,d,a] of beams(x,y,z,s))part(xx,yy,zz,w,h,d,ribs,0,a)
    part(x-s*1.12,y+.83,z,.044,.034,1.02,trim,2)
    part(x-s*.61,y+1.48,z,.32,.18,4.42,trim)
    for(let j=0;j<5;j++)part(x-s*.55,y+1.92+j*.14,z,.18,.069,2.62,trim)
    // Sloping roof trusses with alternating inspection lamps.
    part(x-s*3.23*k,y+5.88*k,z-1.46,7.23*k,.32,.1,seam,0,-s*.785)
    const inspection=Math.floor(z/4.5)%2===0
    if(inspection)part(x-s*3.29*k,y+5.93*k,z-1.387,1.91*k,.046*k,.05,side<0?blue:amber,1,-s*.785)
    part(x-s*2.18*k,y+1.94*k,z-1.46,3.81*k,.32,.1,seam,0,s*.785)
    if(inspection)part(x-s*2.24*k,y+1.87*k,z-1.387,1.31*k,.053*k,.05,side<0?blue:amber,1,s*.785)
    part(x+s*.48*k,y+4.16*k,z,.19*k,8.32*k,.23,trim)
    // Approaching from the river, read the amber and blue running
    // lights on the other side of the sloped truss. Keep the centre clear.
    if(inspection||nose||gate)for(const [u,v,q,w,h,d,a] of beams(x,y,z,s).slice(0,2)){
      part(u,v,q-.28,w*.95,h*.88,.06,ribSteel,3,a)
      part(u,v,q-.33,w*(nose?.85:.34),k*(nose?.087:.05),.06,lamp,1,a)
      part(u,v,q+.316,w*.91,h*.14,.06,ribSteel,3,a)
    }
    if(nose||gate){
      const dz=nose?-2.3:2.3
      part(x,y+4.18*k,z+dz,.84*k,8.35*k,.16,apron,3)
      part(x,y+4.18*k,z+dz*1.04,.59*k,7.99*k,.07,glass,3)
      for(let j=0;j<4;j++)part(x,y+(.97+j*2.08)*k,z+dz*1.07,.15*k,1.48*k,.08,lamp,1)
    }
    // The internal face stays dark. Outside, two service galleries run
    // between the ribs, with field joints and safety strips at each bay.
    const bay=Math.floor((z-runway.exit)/runway.spacing)
    const panel=(offset,cy,dz,w,h,d,paint,lit=3)=>part(x+s*offset*k,y+cy*k,z+dz,w*k,h*k,d,paint,lit)
    for(const high of [.28,7.99]){
      panel(.45,high,0,.135,.53,4.5,apron)
      panel(.53,high-.09,0,.044,.064,4.32,bay%5?ribSteel:beacon)
    }
    for(const center of [2.26,6.04]){
      panel(.421,center,0,.035,3.35,4.26,bay%3===0?steel:ribSteel)
      panel(.446,center-.28,0,.029,1.27,4.23,glass)
      for(let row=0;row<3;row++)panel(.48,center-.78+.36*row,0,.05,.077,3.88,steel)
      panel(.468,center+.475,0,.025,.11,3.95,bay%3===0?beacon:apron)
      if(bay%3!==1)panel(.494,center+.31,s*.76,.026,.057,1.39,bay%4?white:amber,1)
    }
    panel(.487,4.13,-2.05,.132,7.93,.32,apron)
    panel(.49,4.17,0,.14,.27,4.5,steel)
    for(let j=0;j<2;j++){
      const a=(j?-1:1)*Math.atan(1.05/k)
      const first=batch.pos.length
      panel(.53,2.29+j*3.79,0,.102,Math.hypot(3.79*k,3.98)/k,.21,apron)
      const cs=Math.cos(a),sn=Math.sin(a)
      for(let i=first;i<batch.pos.length;i+=3){
        const u=batch.pos[i+1]-y-(2.29+j*3.79)*k,v=batch.pos[i+2]-z,n=batch.norm[i+1],t=batch.norm[i+2]
        batch.pos[i+1]=y+(2.29+j*3.79)*k+cs*u-sn*v;batch.pos[i+2]=z+sn*u+cs*v
        batch.norm[i+1]=cs*n-sn*t;batch.norm[i+2]=sn*n+cs*t
      }
    }
    if(bay%4===0)panel(.571,7.86,0,.064,.08,.51,amber,1)
  }else if(kind==='canopy'){
    if(nose||gate){
      const dz=nose?-2.3:2.3
      part(x,y+.36*k,z+dz,12.64*k,.72*k,.16,apron,3)
      part(x,y+.36*k,z+dz*1.04,11.86*k,.44*k,.07,glass,3)
      for(const s of [-1,1])part(x+s*3.1*k,y+.36*k,z+dz*1.07,5.23*k,.097*k,.08,s>0?amber:blue,1)
    }
    if(k>1)part(x,y-.28,z+2,12.64*k,.66,.5,ribs)
    part(x,y-.04,z,9.54*k,.12,4.24,seam)
    part(x,y-.21,z-1.76,8.02,.41,.42,trim)
    for(const s of [-1,1]){
      part(x+s*1.7,y-.18,z,1.63,.19,3.15,ribs)
      part(x+s*.8,y-.31,z,.09,.16,4.46,steel)
      if(front)part(x+s*1.34,y-.28,z,.04,.05,.79,amber,1)
      part(x+s*3.12*k,b[4]+.022,z,5.37*k,.07,4.36,ribSteel,3)
      part(x+s*4.89*k,b[4]+.061,z,.22*k,.027,4.36,beacon,3)
      part(x+s*5.83*k,b[4]+.08,z,.27,.15,4.44,trim)
      part(x+s*5.83*k,b[4]+.185,z,.11,.08,.28,amber,1)
    }
  }
}

// Follow the paired girders from the load-bearing roof towards the river.
// The sloping ribs transfer load across a missing floor, while
// a full-width cut releases every unsupported bay beyond it.
export function severedBays(tower){
  const sections=new Map()
  for(const p of tower.shapes){
    if(p.gone||!['wall','deck','canopy'].includes(p.kind))continue
    const z=p.b[2]
    if(!sections.has(z))sections.set(z,[])
    sections.get(z).push(p)
  }
  const spans=[]
  let supported=false
  for(let z=runway.anchor;z>=runway.exit;z-=runway.spacing){
    const row=sections.get(z)||[]
    const walls=row.filter(p=>p.kind==='wall').length
    const connected=walls>0
    if(z===runway.anchor)supported=connected
    else {
      const dropped=[]
      for(const p of row){
        if(!supported||!walls&&p.kind==='canopy'){
          dropped.push({...p,b:p.b.slice()})
          p.gone=true
        }
      }
      if(dropped.length)spans.push({z,pieces:dropped})
      supported=supported&&connected
    }
  }
  return spans
}
