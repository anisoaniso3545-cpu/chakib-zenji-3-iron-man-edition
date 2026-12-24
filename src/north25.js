// Append rather than re-seeding the seven original rows: district IDs,
// saved damage and the original city silhouettes stay deterministic.
export function northDistrict({lots,lot,lamp,tree}) {
  for(let i=-8;i<8;i++)for(let row=0;row<4;row++){
    const x=i*104+52,z=-872-row*104
    if(row>=2&&i>=-4&&i<0)continue
    const v=(i+8)*29+row*13, shore=row===3
    const height=shore?6+v%6:Math.round(6+v%7+20*Math.exp(-((x-322)**2+(z+991)**2)/63000)+13*Math.exp(-((x+590)**2+(z+948)**2)/21000))
    function add(dx,dz,w,d,h,style){
      lot(x+dx,z+dz,w,d)
      Object.assign(lots.at(-1),{floors:h,style,north:true})
    }
    if(!shore&&v%5===1) add(0,0,52+v%3*4,52, height+9, v%2?1:3)
    else if(v%3===0) {
      add(0,-20,64,28,height,5)
      for(const s of [-1,1]) add(s*20,20,28,32,Math.max(4,height-3*s),s===1?2:4)
    } else for(const s of [-1,1]) {
      const w=28+4*((v+s)%2),d=48+4*(v%4)
      add(20*s,0,w,d,Math.max(4,height+s*(v%4)),(v+2*s+6)%6)
    }
    for(const a of [-1,1]){
      lamp(x+a*41.7,z-a*41.7,a,0,true)
      lamp(x+a*41.7,z,a,0,false)
      lamp(x-a*41.7,z-a*41.7,0,-a,true)
      for(const b of [-1,1]){
        tree(x+a*40,z+22*b,6+v%4)
        if(shore||b>0)tree(x+b*21,z+a*40,6+(v+1)%5)
      }
    }
  }
  for(const z of [-1210,-1190,-1170,-1150,-1129,-1108,-1087,-1066]){
    tree(-22,z,9)
    lamp(-9,z,1,0,false)
  }
  for(let x=-390;x<-24;x+=24) {
    tree(x,-1232,7+Math.abs(x)%5)
    lamp(x+10,-1229,0,-1,false)
  }
}
