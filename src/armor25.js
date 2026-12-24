import {BufferGeometry,Float32BufferAttribute} from 'three'

// Millimetres in the GLB joints' local frames. The first coordinate runs
// across a panel (along Z for side views), the second is height. Each
// mounting surface follows the taper of the underlying shell. fitTitan
// mirrors the limbs and torso, while the helmet is a single full mesh.
const seal=0, steel=1, enamel=2, rim=3, lacquer=4, oxblood=5, slot=6, diode=7, brass=9, trim=10
let cache

export function armor25() {
  if(cache)return cache
  const bins=new Map()
  let mount,point,reverse,closeUp=false
  function surface(joint,track,face,depth,side=1) {
    mount=joint+'__'+track
    closeUp=false
    reverse=face==='front'||face==='side'&&side>0||face==='back'&&side<0
    point=(u,y,h)=>{
      const d=depth(u,y)+h
      if(face==='side')return [side*d,y,u]
      return [side*u,y,face==='back'?d:-d]
    }
  }
  function triangle(material,a,b,c) {
    const name=mount+(closeUp?'__1':'__2')
    const key=name+'/'+material
    if(!bins.has(key))bins.set(key,{name,material:String(material),vertices:[]})
    const v=bins.get(key).vertices
    if(reverse)v.push(...a,...c,...b)
    else v.push(...a,...b,...c)
  }
  // Convex stamped faces with a shallow ridge and optional return into
  // the carrier. Inlays share the carrier's surface without extra backs.
  function plate(material,outline,height,ridge=0,lip=0) {
    let cx=0,cy=0,area=0
    for(let i=0;i<outline.length;i+=2){
      const x=outline[i],y=outline[i+1],j=(i+2)%outline.length
      cx+=x
      cy+=y
      area+=x*outline[j+1]-y*outline[j]
    }
    const middle=point(cx*2/outline.length,cy*2/outline.length,height+ridge)
    for(let i=0;i<outline.length;i+=2) {
      const j=(i+2)%outline.length
      const a=area>0?i:j,b=area>0?j:i
      const p=point(outline[a],outline[a+1],height)
      const q=point(outline[b],outline[b+1],height)
      triangle(material,p,q,middle)
      if(lip){
        const r=point(outline[a],outline[a+1],height-lip)
        const s=point(outline[b],outline[b+1],height-lip)
        triangle(material,p,r,s)
        triangle(material,p,s,q)
      }
    }
  }
  // Turned rings, chamfers and recessed caps share their edge vertices
  // in local space, including on the sloped shoulder covers.
  function lathe(x,y,n,r,h,steps) {
    const ring=(radius,lift)=>Array.from({length:n},(_,i)=>{
      const theta=(i+.5)*Math.PI*2/n
      return point(x+Math.cos(theta)*radius,y+Math.sin(theta)*radius,lift)
    })
    let from=ring(r,h)
    for(const [material,radius,lift] of steps) {
      const to=ring(radius,lift)
      for(let i=0;i<n;i++) {
        const j=(i+1)%n
        triangle(material,from[i],from[j],to[i])
        if(radius)triangle(material,from[j],to[j],to[i])
      }
      from=to
    }
  }
  function pin(x,y,h) {
    lathe(x,y,6,3,h,[[rim,1.9,h+.6],[slot,0,h+.25]])
  }

  // Temple coupler is on the fixed half of the head. Nothing projects
  // across the moving visor or occludes its independent eye lights.
  for(const s of [-1,1]) {
    surface('head','fixed','side',(u,y)=>96-.00175*(u+9)**2-.22*Math.max(0,128-y),s)
    plate(seal,[-49,135,-36,152,8,157,48,142,54,121,35,90,7,80,-31,97],1,1,7)
    plate(oxblood,[-45,134,-32,148,6,153,44,140,48,123,33,96,7,86,-28,101],3,1,3)
    plate(enamel,[7,151,43,139,47,123,29,100,21,106,24,130],5,2)
    lathe(-8,122,12,29,2,[[steel,26,6],[brass,24,6],[slot,19,5],[enamel,16,8],[lacquer,0,9]])
    plate(rim,[22,106,9,92,-12,101,4,103],5.4)
    plate(diode,[24,101,12,92,9,92,14,97],6.1)
    closeUp=true
    pin(33,132,7.5)
    plate(slot,[-17,124,-9,131,0,124,-8,118],9.5)
    plate(rim,[-13,124,-9,128,-4,124,-8,121],9.9)

    surface('head','fixed','side',(u,y)=>96-.0019*(u+17)**2-.0044*(y-155)**2,s)
    plate(oxblood,[-67,162,-45,184,9,192,60,178,41,176,-37,168],1.7,1,6)
    plate(lacquer,[-57,168,-43,181,4,189,40,181,-31,174],3.7,1)
    plate(brass,[-53,169,-29,175,8,176,3,173,-28,172],4.7)
    closeUp=true
    plate(seal,[-40,179,-32,182,-16,184,-28,180],5)

    surface('head','fixed','back',(x,y)=>129-.0061*x*x-.0037*(y-135)**2-.006*Math.max(0,x-40)**2-.5*Math.max(0,x-45)*Math.max(0,129-y)/38,s)
    plate(seal,[0,130,22,126,56,145,64,133,61,99,27,82,0,86],3,1,14)
    plate(steel,[0,124,23,121,54,139,62,132,57,102,24,90,0,92],5,1.2)
    plate(enamel,[24,117,57,134,54,110,24,96,18,101],7,2,3)
    plate(brass,[27,99,54,111,53,107,27,95],8)
    plate(slot,[0,119,13,116,17,109,12,98,0,99],7)
    plate(diode,[0,114,10,111,10,108,0,110],8)
    closeUp=true
    pin(45,119,9.3)
    for(let i=0;i<3;i++){
      const y=95-5*i
      plate(rim,[0,y,14,y-1,13,y-3,0,y-2],7)
    }
  }

  // A nested pivot under the shoulder blade, plus two leading/trailing
  // compression latches. The guard follows its own joint on arm raises.
  surface('guard','shoulder','side',(u,y)=>110-.0034*u*u-.0025*(y+46)**2)
  plate(steel,[-61,-68,-59,-28,-35,1,0,18,35,1,59,-28,61,-68,34,-91,0,-107,-34,-91],2,1,10)
  plate(oxblood,[-56,-64,-54,-31,-29,0,0,12,29,0,54,-31,56,-64,28,-89,0,-99,-28,-89],4,1,4)
  lathe(0,-43,12,47,4,[[seal,44,7],[rim,40,9],[steel,36,9],[brass,34,10],
    [slot,30,9],[enamel,25,12],[lacquer,0,14]])
  plate(oxblood,[-14,-42,0,-27,14,-42,0,-59],15)
  plate(trim,[-10,-42,0,-32,10,-42,0,-53],15.7)
  plate(enamel,[-6,-42,0,-36,6,-42,0,-49],16)
  closeUp=true
  for(const z of [-49,49])pin(z,-59,6)
  pin(0,3,7.5)
  for(const face of ['front','back']){
    surface('guard','shoulder',face,(x,y)=>125-.0049*x*x-.00355*(y+15)**2)
    plate(steel,[9,7,24,27,73,4,79,-10,68,-31,23,-19],2,1,8)
    plate(brass,[13,7,24,24,70,3,72,-3,29,6],4,1)
    plate(seal,[18,3,25,10,69,-8,65,-21,23,-14],4)
    for(let i=0;i<3;i++){
      const x=27+12*i,y=8-5*i
      plate(rim,[x,y,x+6,y-2,x+10,y-19,x+4,y-18],5.5,.9)
    }
    closeUp=true
    pin(69,-6,5.4)
  }

  // Rear load rails taper around the existing dorsal light. Split the
  // rails at the waist joint so the moving torso retains its full travel.
  surface('spine','rear','back',(x,y)=>204-.0029*Math.max(0,x-23)**2-.0022*(y-384)**2)
  plate(steel,[7,427,24,433,61,398,70,363,57,330,31,309,8,325],4,1.8,11)
  plate(oxblood,[24,426,55,397,65,363,54,332,33,316,24,328],6.5,2)
  plate(enamel,[27,412,50,391,58,363,48,338,29,326],9,4,4)
  plate(brass,[16,417,21,414,23,344,24,326,16,334],7)
  plate(slot,[5,414,13,418,13,335,5,331],7)
  for(let i=0;i<4;i++){
    const y=408-i*19
    plate(rim,[5,y,13,y+4,13,y-6,5,y-10],8,1)
  }
  closeUp=true
  pin(35,392,13)
  pin(36,344,13)
  plate(steel,[35,380,46,374,47,359,36,352],14)
  plate(diode,[38,374,43,371,43,363,38,360],15)

  // Scoop lips are mounted to the actual air brakes. They open with
  // braking and bank independently of the chest and rear panels.
  surface('scoop','fixed','back',(x,y)=>43-.31*x-.0014*x*x-.0025*y*y)
  plate(seal,[-24,34,11,30,48,15,53,7,-24,24],1,1,10)
  plate(trim,[-23,32,8,28,47,14,39,13,3,23,-23,28],3)
  plate(diode,[-21,26,10,21,5,19,-21,22],3.5)

  surface('spine','chest','front',(x,y)=>186-.00345*(x-39)**2-.0033*(y-408)**2)
  plate(steel,[68,461,91,470,119,452,143,429,139,407,104,436],4,1,10)
  plate(brass,[72,461,90,466,117,450,136,433,108,446],6,1.4)
  plate(enamel,[83,453,105,446,138,429,136,413,106,439],7,1.8)
  plate(slot,[105,444,133,427,132,422,108,438],9)
  closeUp=true
  pin(118,434,10)
  pin(91,457,8)

  // Bicep clevis and two-piece gauntlet rail terminate on opposite
  // sides of the elbow pivot instead of stretching across the bend.
  surface('arm','fixed','side',(z,y)=>73-.004*z*z-.19*Math.max(0,-y-167))
  plate(steel,[-26,-165,-12,-144,24,-152,33,-180,14,-236,-11,-219],2,2,8)
  plate(brass,[-21,-166,-10,-150,8,-154,-3,-178,-5,-212],5,2,4)
  plate(enamel,[-1,-212,-1,-183,13,-156,22,-159,27,-182,13,-226],5,2.4)
  plate(seal,[3,-179,12,-166,17,-171,8,-191],8)
  closeUp=true
  pin(13,-208,8)
  pin(-10,-164,7)
  surface('elbow','wristBack','back',(x,y)=>83-.007*(x-6)**2-.175*Math.max(0,-y-92))
  plate(seal,[-21,-86,-10,-64,21,-66,32,-92,22,-164,8,-208,-16,-173],2,2,11)
  plate(steel,[-17,-88,-9,-70,18,-71,26,-95,17,-162,8,-201,-12,-169],5,2)
  plate(brass,[-15,-87,-7,-75,-5,-150,-2,-181,-10,-164],8)
  plate(enamel,[0,-76,16,-77,23,-95,15,-164,6,-183,-1,-147],8,3,4)
  for(let i=0;i<3;i++){
    const y=-94-i*13
    plate(slot,[2,y,18,y-5,17,y-11,2,y-6],11.6)
  }
  closeUp=true
  pin(9,-86,10.4)
  pin(8,-157,11)
  plate(diode,[5,-136,12,-139,11,-144,5,-141],12)

  // Separate upper guides, inset rear leg plates and lower damper
  // housings. These ride their respective leg panels during assembly.
  surface('thigh','thigh','side',(z,y)=>104-.0036*z*z-.00054*(y+159)**2)
  plate(steel,[-52,-132,-16,-86,7,-93,15,-142,-2,-265,-21,-317,-29,-212],1,2,8)
  plate(brass,[-45,-133,-16,-94,-1,-98,-21,-132,-31,-157],4,2)
  plate(oxblood,[-23,-142,-1,-104,9,-143,-7,-262,-20,-297],4,1)
  plate(lacquer,[-20,-148,-5,-123,2,-145,-16,-268],6,2,3)
  closeUp=true
  pin(-17,-114,6.4)
  for(let i=0;i<3;i++){
    const y=-145-i*11
    plate(steel,[-14,y-6,-4,y,-4,y-4,-14,y-10],8.3)
  }
  surface('thigh','thigh','front',(x,y)=>136-.008*(x-4)**2-.095*Math.max(0,-y-138)-.12*Math.max(0,125+y))
  plate(steel,[29,-111,48,-91,69,-140,62,-226,31,-301,39,-209],1,2,12)
  plate(brass,[34,-114,47,-99,61,-134,49,-123,39,-129],4,2)
  plate(oxblood,[41,-134,50,-128,64,-147,57,-222,36,-282,43,-210],5,2)
  plate(lacquer,[45,-146,51,-139,59,-158,51,-226,39,-259],7,2)
  closeUp=true
  pin(48,-116,6.6)
  pin(51,-170,9)
  plate(slot,[46,-184,54,-179,53,-192,46,-197],9.5)
  surface('thigh','thighBack','back',(x,y)=>126-.0046*(x-10)**2+.19*(y+125))
  plate(steel,[-23,-159,12,-132,49,-150,50,-194,20,-314,-4,-356,-16,-324],1,2,10)
  plate(oxblood,[-17,-162,13,-138,45,-155,44,-192,17,-307,0,-328,-12,-303],4,2)
  plate(enamel,[-12,-170,10,-155,35,-166,38,-190,10,-297,-2,-300],7,4,4)
  plate(brass,[3,-329,39,-206,18,-304],6,1)
  plate(slot,[2,-173,13,-166,26,-174,18,-181,5,-181],11)
  closeUp=true
  pin(12,-151,8)
  pin(5,-282,9)

  surface('knee','calf','side',(z,y)=>70-.0035*z*z-.158*Math.max(0,-y-185))
  plate(steel,[3,-117,32,-86,53,-124,49,-223,14,-341,1,-297],3,2,9)
  plate(oxblood,[8,-121,32,-95,48,-127,42,-222,16,-313,6,-292],6,2)
  plate(enamel,[16,-125,30,-106,42,-132,33,-211,12,-240],8,3,4)
  plate(brass,[14,-245,33,-221,16,-300],8,1)
  lathe(26,-145,8,15,9,[[steel,12,12],[rim,9,13],[slot,0,13]])
  closeUp=true
  pin(26,-145,14)
  for(let i=0;i<3;i++){
    const y=-173-i*12
    plate(slot,[18,y,34,y+10,34,y+5,18,y-6],11.5)
  }

  surface('knee','calf','back',(x,y)=>112-.009*(x+8)**2+.075*(y+159))
  plate(steel,[-26,-134,12,-139,27,-149,21,-181,-24,-175,-31,-152],3,1,12)
  plate(brass,[-24,-140,12,-145,24,-152,10,-151,-25,-146],6)
  plate(seal,[-24,-151,20,-156,17,-171,-21,-166],5)
  plate(rim,[-18,-154,12,-158,13,-161,-18,-157],6.5)
  plate(diode,[-15,-161,8,-164,4,-167,-14,-165],7)
  closeUp=true
  pin(-23,-159,7)
  pin(18,-163,7)
  surface('knee','shin','front',(x,y)=>91-.0115*(x-2)**2+.02*(y+140)-.005*Math.max(0,-y-219)**1.5)
  plate(oxblood,[6,-148,27,-117,43,-142,33,-235,12,-305,8,-274],2,2,7)
  plate(steel,[11,-149,26,-125,39,-144,31,-206,18,-235],5,1)
  plate(brass,[16,-152,25,-134,32,-145,21,-170],7,1)
  plate(lacquer,[18,-181,34,-151,27,-212,12,-279],7,2)
  closeUp=true
  pin(24,-151,8.5)

  cache=Array.from(bins.values(),({name,material,vertices})=>{
    const geometry=new BufferGeometry()
    const position=new Float32BufferAttribute(vertices,3)
    for(let i=0;i<position.array.length;i++)position.array[i]*=.001
    geometry.setAttribute('position',position)
    geometry.setIndex(Array.from({length:position.count},(_,i)=>i))
    geometry.computeVertexNormals()
    return {name,material,geometry}
  })
  return cache
}

