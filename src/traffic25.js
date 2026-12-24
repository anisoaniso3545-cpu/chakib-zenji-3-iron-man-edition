import {laneEnd} from './traffic23.js'

// Appended after the existing fleet has been seeded and its parking fitted.
// Keep the original districts' random stream, vehicle IDs and routes intact.
export function northTraffic(car) {
  let seed=0x5a027
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const paint=[0x566879,0xad4032,0xecede2,0x354152,0x247371,0x8e9ba8,0x213451,0x424840,0xb2623d,0xcacdd2]
  const color=()=>paint[Math.floor(random()*paint.length)]
  const taxi=0xffb519,curb=6.4
  // Only the three uninterrupted avenues are through streets. All cars in
  // one lane travel at the same speed. Jitter leaves space across the seam.
  const gap=2*laneEnd/16
  for(const z of [-820,-924,-1028])for(const dir of [-1,1]){
    for(let i=0;i<16;i++){
      const x=-laneEnd+(i+.23+.54*random())*gap
      const type=random()
      const model=type<.18?'atlas':type<.38?'sable':undefined
      car(x,z+dir*2,true,dir,true,type>.79?taxi:color(),model)
    }
  }

  // Put one parallel space on the south street and another on a side
  // street of each developed block. Never park in the half-avenue offshore.
  for(let row=0;row<4;row++)for(let col=-8;col<8;col++){
    if(row>=2&&col>=-4&&col<0)continue
    const x=104*col+52,z=-872-104*row
    const side=random()<.5?1:-1
    car(x+48*random()-24,z+52-curb,true,-1,false,random()<.16?taxi:color())
    car(x+side*(52-curb),z+48*random()-24,false,side,false,color())
  }

  // Taxi ranks sit on the road-facing edge of the park. Keep the centre
  // of each entrance and the zebra crossings clear for visitors.
  for(let x=-364;x<0;x+=104){
    for(const offset of [-21,16])car(x+offset,-1028-curb,true,-1,false,offset<0?taxi:color())
  }
  for(const z of [-1080,-1184]){
    car(-416+curb,z+18,false,-1,false,taxi)
    car(-curb,z-19,false,1,false,color())
  }
}
