// The outermost avenue is only half a road. Keep whole bodywork, wheels
// and contact shadows on the paved bank, including the wrap of each route.
export const laneEnd=828
const axes=[-416,0,416]
function atRamp(x,z){
  return Math.abs(z)<191&&axes.some(cx=>Math.abs(x-cx)<14)
}

// Resolve incomplete curbs after seeding every street. Instanced fallback
// parts, shadows, render poses, collisions and reset positions must agree.
// Do not reseed or delete cars. Moving one bay also preserves all object IDs.
export function fitParking(cars){
  for(const c of cars){
    const center=Math.round(c.x/104)*104
    const row=Math.sign(c.z)*(92+Math.round((Math.abs(c.z)-92)/104)*104)
    const onZebra=Math.abs(c.x-center)<17&&Math.abs(c.z-row)<16.2&&Math.abs(row)>=196
    if(c.moving||!onZebra&&Math.abs(c.x)+c.w*.5<831&&!atRamp(c.x,c.z))continue
    const cross=c.w>c.d
    function tryBay(x,z){
      if(Math.abs(x)+c.w*.5>=831||atRamp(x,z))return false
      if(cars.some(b=>b!==c&&Math.abs(x-b.x)<(b.w+c.w)*.5+.7&&Math.abs(z-b.z)<(b.d+c.d)*.5+.7))return false
      for(const {type,i} of c.parts){
        type.data[i*16+12]+=x-c.x
        type.data[i*16+14]+=z-c.z
      }
      c.x=c.x0=x;c.z=c.z0=z
      return true
    }
    if(onZebra){
      let moved=false
      for(const d of [20,28,36,44,-20,-28,-36,-44]){
        const side=Math.sign(cross?c.x-center:c.z-row)||1
        if(tryBay(cross?center+side*d:c.x,cross?c.z:row+side*d)){moved=true;break}
      }
      if(moved)continue
    }
    if(cross){
      const curb=Math.round(c.x/416)*416
      for(const d of [21,-21,29,-29,37,-37])if(tryBay(curb+d,c.z))break
    }else{
      // Move the outboard row to a free bay on the inside curb. Keep
      // ramp approaches clear by moving their parking one block sideways.
      const offsets=Math.abs(c.x)>832?[2*(832-c.x),-104]:[-104,104]
      outer:for(const dx of offsets)for(const dz of [0,-7,7,-14,14]){
        if(tryBay(c.x+dx,c.z+dz))break outer
      }
    }
  }
}

// Index the actual structural objects, not a second indestructible deck.
// A car thrown under an arch remains below it. A car dropped from above
// finds the tilted deck until the corresponding section breaks.
export function roadContacts(bridges,base){
  const spans=new Map()
  for(const b of bridges){
    if(b.w!==20||b.slope===undefined)continue
    if(!spans.has(b.x))spans.set(b.x,[])
    spans.get(b.x).push(b)
  }
  let ground=base
  function deck(x,z,bottom){
    if(Math.abs(z)>188)return null
    const center=Math.round(x/416)*416
    if(Math.abs(x-center)>9)return null
    const row=spans.get(center)
    if(row)for(const b of row){
      if(b.dead||Math.abs(z-b.z)>b.d*.5+1e-6)continue
      if(bottom>=surface(b,z)-.35)return b
    }
    return null
  }
  function surface(b,z){return b.y+1.022+b.slope*(z-b.z)}
  function support(x,z,bottom){
    const b=deck(x,z,bottom)
    return b?surface(b,z):ground(x,z)
  }
  return {deck,support,setGround(g){ground=g}}
}
