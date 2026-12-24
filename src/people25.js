import * as T from 'three'

// Four paired lanes avoid through-traffic on the rides' footprints. Shared
// plazas use two center lines, one either side of the sightline to the ride.
// The short entry circuit is clear of the main circuits and of the road.
export const promenade=[
  [-405,-209.36,-1224,-1054,65,21],
  [-206.64,-14,-1224,-1142.36,49,22],
  [-206.64,-106.36,-1139.64,-1054,34,13],
  [-103.64,-14,-1139.64,-1054,32,12],
  [-209.63,-206.37,-1048.9,-1037.9,6,2]
]

export function circuit([left,right,north,south,count,seats]){
  const r=Math.min((right-left)*.475,1.86),arc=Math.PI*.5*r
  const w=right-left-2*r,d=south-north-2*r
  return {x:(left+right)*.5,z:(north+south)*.5,rx:(right-left)*.5,rz:(south-north)*.5,
    w,d,r,arc,half:w+d+2*arc,length:2*(w+d+2*arc),park:true,people:[],last:0,count,seats}
}

// Same arclength parameter and outward normal as a city block. The radius
// stays positive even for the separate inner strip occupied by spectators.
export function fairPoint(b,s,lane,p){
  let x,z,angle
  const reflected=s>=b.half
  if(reflected)s-=b.half
  const rx=b.w*.5,rz=b.d*.5,rad=b.r+lane
  if(s<=b.w){
    x=s-rx;z=-rz-rad;angle=Math.PI*.5
  }else if(s<b.w+b.arc){
    const t=(s-b.w)/b.r
    x=rx+Math.sin(t)*rad;z=-rz-Math.cos(t)*rad;angle=Math.PI*.5-t
  }else if(s<=b.w+b.arc+b.d){
    x=rx+rad;z=s-b.w-b.arc-rz;angle=0
  }else{
    const t=(s-b.w-b.arc-b.d)/b.r
    x=rx+Math.cos(t)*rad;z=rz+Math.sin(t)*rad;angle=-t
  }
  p.x=b.x+(reflected?-x:x);p.z=b.z+(reflected?-z:z)
  p.tangent=angle-(reflected?Math.PI:0)
}

// Attachments use the original Blender joints, colours and per-style visibility
// masks. A half bit selects the optional travel kit independently of the style.
// Geometry is joined once at scene load, never once per actor.
export function accessories(key){
  const parts=[]
  function part(geometry,material,rgb,mask,x,y,z){
    geometry.translate(x,y,z)
    parts.push({geometry,material,color:new T.Color(rgb),name:'street__'+key+'__'+mask})
  }
  function box(x,y,z,w,h,d,material,rgb,mask,turn=0,tilt=0){
    part(new T.BoxGeometry(w,h,d).rotateZ(turn).rotateX(tilt),material,rgb,mask,x,y,z)
  }
  function button(x,y,z,r,h,material,rgb,mask,side=0){
    const g=new T.CylinderGeometry(r*.9,r,h,9).rotateX(Math.PI*.5)
    part(g.rotateY(side*Math.PI*.5),material,rgb,mask,x,y,z)
  }
  const leather=0x202335,gold=0xf5c076,ivory=0xffeed3
  if(key==='hair'){
    // Padded headphones sit outside the sculpted hair. The cups have two
    // inset rings, a small enamel face and a contrasting headband.
    const phones=34.5
    part(new T.TorusGeometry(.117,.012,5,14,Math.PI).scale(1,1.42,1.5),'F',leather,phones,0,-.003,-.012)
    for(const s of [-1,1]){
      button(s*.111,-.009,.002,.055,.036,'F',leather,phones,s)
      button(s*.133,-.009,.002,.044,.013,'B',0xffffff,phones,s)
      button(s*.141,-.009,.002,.023,.006,'F',gold,phones,s)
      box(s*.039,.013,.116,.03,.004,.002,'F',0x859eaf,256,.32)
      box(s*.044,.006,.116,.022,.002,.002,'F',0x748dae,256,.32)
      button(s*.098,-.035,.023,.009,.009,'F',gold,137,s)
      part(new T.TorusGeometry(.014,.0026,4,9).rotateY(s*1.03),'F',gold,136,s*.103,-.05,.023)
      box(s*.009,.091,.119,.009,.025,.008,'F',ivory,4,-s*.59,-.18)
    }
    button(0,.092,.114,.024,.009,'F',leather,4)
    box(-.031,.04,.113,.048,.027,.014,'F',0xdeaf7c,64,.1)
    box(-.031,.04,.121,.023,.007,.002,'F',leather,64,.1)
  }else if(key==='wardrobe'){
    // Contrasting lapel pin, pocket, trim on the tailored styles.
    button(-.105,.378,.156,.016,.018,'F',gold,137)
    button(-.105,.378,.167,.01,.006,'B',0xffffff,137)
    box(.113,.318,.141,.073,.018,.024,'F',ivory,1,.075)
    box(.113,.305,.141,.081,.013,.027,'A',0xb9bac1,1,.075)
    box(0,.234,.152,.036,.012,.014,'F',gold,137)
    // Festival pennant and front ticket pocket on the hoodie.
    box(-.087,.336,.143,.062,.07,.015,'F',leather,38,.071)
    for(const s of [-1,1]){
      box(-.087+.012*s,.34,.152,.012,.037,.006,'F',ivory,38,-s*.59)
      box(s*.082,.089,.148,.064,.006,.005,'F',0xe8c78b,118,s*.32)
      // Water bottle on the side of the pack and a rolled waterproof.
      box(s*.14,.16,-.187,.061,.126,.094,'C',0xb8c1d9,164)
      box(s*.156,.151,-.189,.032,.011,.094,'B',0xffffff,164)
      box(s*.083,.321,-.265,.028,.106,.028,'C',0xa4a4b8,164)
      box(s*.083,.296,-.281,.026,.014,.007,'F',gold,164)
    }
    part(new T.CylinderGeometry(.032,.032,.065,9),'F',0x66cbcb,164,.14,.245,-.191)
    part(new T.CylinderGeometry(.027,.027,.013,9),'F',leather,164,.14,.284,-.191)
    part(new T.CylinderGeometry(.057,.057,.337,9).rotateZ(Math.PI*.5),'B',0xfbf9ee,164.5,0,.365,-.233)
    for(const s of [-1,1]){
      part(new T.CylinderGeometry(.061,.061,.026,9).rotateZ(Math.PI*.5),'F',leather,164.5,s*.083,.365,-.233)
    }
    box(.077,.127,-.304,.014,.031,.011,'F',gold,164,.23)
  }else if(key==='hand'){
    // Event wristbands and a metal clasp move with the palm.
    part(new T.CylinderGeometry(.046,.044,.024,10).scale(.92,1,1),'F',0xf3a04d,102.5,0,.057,0)
    box(0,.058,.046,.026,.017,.007,'F',ivory,102.5)
  }
  return parts
}
