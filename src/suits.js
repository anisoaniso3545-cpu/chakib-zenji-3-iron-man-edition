import {rig30} from './gear30.js'
import * as T from 'three'
import {wardrobe20} from './wardrobe20.js'

// Balance and drive geometry. The three jet factors multiply radius, length,
// and pulse frequency, in that order. No aspect of the palette affects balance.
const manifest=[
  ['Titan',   'Balanced',      35,102,1,   .165,[1,1,1]],
  ['Vector',  'High velocity', 46,146,.83, .19, [.75,1.48,1.72]],
  ['Bastion', 'Heavy impact',  30, 88,1.34,.125,[1.52,.83,.68]],
  ['Vesper',  'Interceptor',   43,138,.92, .17, [.84,1.35,1.58]],
  ['Nacre',   'Orbital guard', 34,101,1.09,.12, [1.12,.8,1.23]],
  ['Fathom',  'Long range',    37,109,.93, .081,[1.33,.75,.73]],
  ['Specter', 'Silent drift',  42,129,.9,  .111,[.6,1.16,.5]],
  ['Kestrel', 'Agile flier',   49,135,.81, .137,[.9,1.24,2.1]],
  ['Forge',   'Breaker',       28, 93,1.44,.207,[1.44,1.22,.78]],
  ['Aurora',  'Light sail',    40,125,.86, .107,[.89,1.53,.61]],
  ['Ronin',   'Close combat',  39,106,1.24,.183,[.72,.96,2.3]],
  ['Pulsar',  'Pulse drive',   36,152,.95, .253,[1.04,1.45,1.85]],
  ['Atlas',   'Ironclad',      26, 82,1.55,.14, [1.63,.69,.55]],
  ['Squall',  'Polar rush',    45,134,.97, .175,[.77,1.42,1.49]],
  ['Flux',    'Overdrive',     41,158,.84, .232,[1.27,1.18,2.6]],
  ['Stratos', 'Slipstream',    48,165,.88, .127,[.74,1.68,1.27]],
  ['Onyx',    'Night watch',   31,101,1.47,.182,[1.34,.9,.72]],
  ['Helios',  'Solar flare',   42,139,1.07,.148,[1.02,1.39,1.29]],
  ['Manta',   'Glider wings',    47,133,.91, .104,[1.17,1.03,.86]],
  ['Citadel', 'Power gauntlets',  29, 96,1.48,.142,[1.46,.92,.62]],
  ['Comet',   'Vector boots',  44,174,.79, .247,[.67,1.78,2.38]],
  ['Warden',  'Sky patrol',    36,116,1.13,.101,[.94,1.11,1.42]],
  ['Prism',   'Split field',   41,131,1.04,.154,[1.12,1.33,1.16]],
  ['Halcyon', 'Twin turbine',  34,126,1.12,.122,[1.39,1.16,1.94]],
  ['Eclipse', 'Night raid',    43,149,.98, .192,[.87,1.55,.93]],
  ['Seraph','Solar wings',44,141,.94,.13,[.88,1.39,.83]],
  ['Barrage','Cascade drive',32,101,1.14,.18,[1.38,.83,1.42]]
]

// Gaskets, graphite, shell, edge, accent, underplate, vents, light pipe,
// hot core, frame, visor and joint collar. Keep indices aligned with hero.js.
export const finishes=[
 [0x08070b,0x363339,0xbe0712,0x79767a,0xd9131c,0x6e0713,0x050408,0x7ae2ff,0xcdfaff,0xb59c6f,0xfce6a0,0x80683c],
 [0x160e10,0x33212a,0xe76722,0xffbc64,0xffdb75,0x9d300f,0x130a13,0x37edcf,0xeaffff,0xffaf4a,0xffddaa,0xb0712e],
 [0x121320,0x262236,0x453f61,0xa49aba,0x9553ea,0x211d34,0x0c0a18,0xb276ff,0xf7cfff,0xb9aacb,0xb1b5c7,0x626e92],
 [0x060b18,0x2e4669,0x163e94,0x8db6de,0xffffff,0x081d44,0x070b1a,0x44bfff,0xd3faff,0xb2d3ff,0xe6f5ff,0x4b77a2],
 [0x170e19,0x563145,0xe6d7ce,0xedc4a4,0xdaa786,0x975468,0x2f1e2c,0xff769e,0xffebdc,0xc88f77,0x70274a,0x835065],
 [0x041114,0x0d3345,0x08717b,0x76c4c0,0x10b9b1,0x073f50,0x031017,0x41ffd2,0xd9fff7,0x7bb4af,0xe1b671,0x4d807d],
 [0x060909,0x1d2724,0x223633,0x5b7d76,0x80e489,0x101b23,0x020708,0x67ff8d,0xc8ffc1,0x32574b,0x243b33,0x17392f],
 [0x210f0b,0x463636,0xf7e5d7,0x9d5736,0xff4617,0xeb4c13,0x160e0a,0xff9951,0xfff0b9,0x773825,0x202534,0xc9714a],
 [0x0c0c0e,0x292a30,0x64473c,0xbd8660,0xe18840,0x211d22,0x110b09,0xff590c,0xffd376,0xbb6f3a,0x322527,0x67351f],
 [0x18162b,0x564578,0x9389e9,0x88dede,0x59d0d5,0x473b93,0x140b34,0x6dfcf6,0xd8fcff,0xf5c1f9,0xd5fbff,0x705ca7],
 [0x110b10,0x292129,0x55182a,0xabb1bd,0xef1633,0x200f19,0x090408,0xff2746,0xffc7ba,0x505973,0x181822,0x302336],
 [0x0d1026,0x312c62,0x4e29a2,0xc485f0,0xc12bc6,0x240c58,0x0d0826,0xff4dea,0xffddfd,0x998fd0,0xecd9ff,0x665d9d],
 [0x080f13,0x243240,0xc2ceb7,0x788582,0xe6ae41,0x39454a,0x10141b,0xffcf4b,0xfff6b8,0xb58748,0x202935,0x686b55],
 [0x07152a,0x213a5a,0x6ca6d4,0xa7e3ff,0xe2f8ff,0x224d8c,0x0a1634,0x459bff,0xcdedff,0x6298c4,0xe7fbff,0x456498],
 [0x151715,0x383836,0xb5cd13,0xa4a747,0xe5ff39,0x333818,0x0d110a,0xcaff28,0xf9ffcc,0x474d3c,0x252928,0x677444],
 [0x060e17,0x182d47,0xd6e9fc,0x94acbf,0x1263ce,0x0f2956,0x0c1625,0x42cbff,0xd6faff,0x438af1,0x92bedc,0x566480],
 [0x07070a,0x303035,0x17171d,0x787a88,0x845f34,0x0c0d10,0x010102,0xffc261,0xfff6ce,0xc69558,0xeccf90,0x4e4541],
 [0x0d0507,0x39151a,0xe25b22,0x943215,0xffd665,0x8c0c14,0x150909,0xff6835,0xfff4da,0xc0833c,0xfde5af,0x745036],
 [0x050e17,0x263645,0x075363,0x8db8c2,0xff7838,0x032530,0x020c10,0x37edff,0xd1fffb,0x59aba6,0xc0e2e0,0x295363],
 [0x170d0a,0x423635,0xa12b1b,0xd5ab93,0xf5ebca,0x541719,0x100b0b,0x72ffd3,0xe6fff2,0xcb7941,0xf3ddad,0x925432],
 [0x0b0921,0x313559,0x273bca,0xd6e0f6,0xf8fdff,0x111455,0x060514,0xff63aa,0xffe6f4,0x97a8db,0xd3e0ff,0x475db5],
 [0x101511,0x27372d,0x779272,0xd9c38b,0xd8a54c,0x294638,0x080f0e,0xffb232,0xfff8d4,0xa87c3e,0x192a29,0x806341],
 [0x130c28,0x433953,0xeee7ff,0xbda2f9,0x7233c9,0x371b66,0x0f051e,0x5777ff,0xd2eaff,0x976bd4,0x422184,0x695791],
 [0x121314,0x293445,0xb56637,0xf1bd8e,0x066e9d,0x653221,0x07121a,0xffebb2,0xfff9f1,0x169ba4,0x102e49,0x267d80],
 [0x08070b,0x26202e,0x231e33,0x75647d,0xeb1249,0x180d1a,0x050309,0xff1754,0xffc7d7,0xa90d46,0x480d28,0x632438],
 [0x152438,0x344961,0xf1eddd,0xd7d8be,0xe89d4e,0xbfb8ab,0x102034,0x68edff,0xfbffff,0xc17a29,0xffba57,0x92745f],
 [0x0d1113,0x222931,0x485763,0x8a9ca8,0xda702b,0x3e4148,0x080808,0xff9d55,0xffebcc,0xaf552d,0xff6935,0x1e313a]
]
// These drives affect gameplay independently of optional high-detail geometry.
const hardware={
  Seraph:{carry:.93,tip:'Spread the wings in flight. Release boost to coast.'},
  Barrage:{tip:'LMB arcs a wrist grenade. Hold RMB for shoulder fire.'},
  Vector:{tip:'Coast above 115 km/h to recharge faster.'},
  Bastion:{tip:'Heavy landings send a shockwave across the pavement.'},
  Pulsar:{tip:'Every third palm shot releases a double pulse.'},
  Manta:{carry:.86,tip:'Release Shift and hold W to glide at speed.'},
  Citadel:{gauntlet:1.35,guard:.09,tip:'Punches hit 35% harder. Guard blocks 91% of damage.'},
  Comet:{throttle:7.8,run:5.4,sprint:9.45,tip:'Reach full thrust faster. Sprint speed is 25% lower.'}
}
export const suits=manifest.map(([title,spec,cruise,boost,damage,charge,jet],i)=>({
 title,spec,cruise,boost,damage,charge,jet,color:finishes[i][7],
 throttle:4.1,run:6.9,sprint:12.6,carry:0,gauntlet:1,guard:.18,...hardware[title]
}))

// Panels are drawn in millimetres. Build a single indexed mesh per joint so
// even the intricate accessory packs are cheap to exhibit in the hangar.
const {sin,cos,PI,max,min,abs,exp}=Math
const TAU=2*PI
const clip=x=>max(0,min(1,x))
const v=(x,y,z)=>new T.Vector3(x,y,z)
const white=new T.Color(0xffffff)
function panelSet(index){
  const rgb=finishes[index].map((c,i)=>{
    const col=new T.Color(c)
    if(i===7||i===8)col.lerp(white,i===7?.06:.28).multiplyScalar(2.5)
    return col
  })
  const mat=new T.MeshStandardMaterial({metalness:.64,roughness:.27,side:T.DoubleSide,vertexColors:true})
  mat.name='SteelGear'+index
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      float peak=max(vColor.r,max(vColor.g,vColor.b));
      totalEmissiveRadiance+=vColor.rgb*smoothstep(1.05,1.8,peak);
    `)
  }
  const modules=[]
  function part(parent,s,offset,driver){
    const xyz=[],color=[],normals=[],ix=[]
    const mesh=new T.Mesh(new T.BufferGeometry(),mat)
    mesh.position.set(s*offset[0]*.001,offset[1]*.001,offset[2]*.001)
    mesh.name=mat.name
    mesh.castShadow=true
    function add(p,n,c){
      xyz.push(s*p.x*.001,p.y*.001,p.z*.001)
      normals.push(s*n.x,n.y,n.z)
      color.push(c.r,c.g,c.b)
    }
    function surface(c,a,b,d,e){
      const N=v(0,0,0).subVectors(b,a).cross(v(0,0,0).subVectors(d,a))
      if(N.lengthSq()<1e-8)return
      N.normalize()
      const i=xyz.length/3
      add(a,N,rgb[c]);add(b,N,rgb[c]);add(d,N,rgb[c])
      if(s>0)ix.push(i,i+1,i+2);else ix.push(i,i+2,i+1)
      if(e){add(e,N,rgb[c]);if(s>0)ix.push(i,i+2,i+3);else ix.push(i,i+3,i+2)}
    }
    // A convex inset face and three rings form the bevel and return edges.
    function plate(c,poly,z,depth,edge=3,tilt=0,axis=0){
      const center=poly.reduce(([a,b],[x,y])=>[a+x/poly.length,b+y/poly.length],[0,0])
      function map(x,y,h){
        const lift=z+h+tilt*(x-center[0])
        return axis===1?v(lift,y,x):axis===2?v(x,lift,y):v(x,y,lift)
      }
      const r=(f,h)=>poly.map(([x,y])=>map(x+(center[0]-x)*f,y+(center[1]-y)*f,h))
      const face=r(.075,0),lip=r(0,-depth*.18),rear=r(.025,-depth*.8),back=r(.08,-depth)
      const mid=map(...center,0),backMid=map(...center,-depth)
      for(let j=0;j<poly.length;j++){
        const k=(j+1)%poly.length
        surface(c,mid,face[j],face[k]);surface(edge,face[k],face[j],lip[j],lip[k])
        surface(5,lip[k],lip[j],rear[j],rear[k]);surface(edge,rear[k],rear[j],back[j],back[k])
        surface(c,backMid,back[k],back[j])
      }
    }
    // Ring, segmented collar or inset turbine with chamfered front edge.
    function ring(c,x,y,z,r,w,h,n=24,a=0,len=TAU,axis=0){
      function at(i,j,k){
        const angle=a+i*len/n
        const u=(r+j)*cos(angle),b=(r+j)*sin(angle)
        return axis===1?v(x+k,y+b,z+u):axis===2?v(x+u,y+k,z+b):v(x+u,y+b,z+k)
      }
      const wall=(color,i,j,k,l,m)=>surface(color,at(i,j,k),at(i+1,j,k),at(i+1,l,m),at(i,l,m))
      for(let i=0;i<n;i++){
        wall(c,i,-w,0,-w,-h);wall(c,i,-w,0,-w*.16,0)
        wall(c===7?8:3,i,-w*.16,0,0,-h*.15)
        wall(5,i,0,-h*.15,0,-h);wall(c,i,0,-h,-w,-h)
      }
      if(len<TAU)for(const e of [0,n])surface(3,at(e,-w,-h),at(e,0,-h),at(e,0,0),at(e,-w,0))
    }
    function done(){
      const g=mesh.geometry
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
      g.setAttribute('color',new T.Float32BufferAttribute(color,3))
      g.setIndex(ix)
      g.computeBoundingSphere()
      modules.push({mesh,parent,driver,s})
    }
    return {plate,ring,done}
  }
  return {part,modules,rgb,mat}
}

// The new fittings use the same local coordinates as the Blender anchors.
// At assembly time each moving unit rides out with its matching Titan panel.
// Drivers start from their rest transforms even after an interrupted swap.
function flightPack(index,{limbs,spine},part){
  const n=index-18
  // Each cross section runs from the leading edge to the trailing edge.
  const shapes=[
    [[-65,4],[-28,94],[97,115],[73,16],[11,-92],[-47,-62]],
    [[-82,69],[-36,96],[58,96],[80,69],[80,-52],[33,-93],[-61,-81],[-82,-39]],
    [[-52,-13],[-26,83],[108,148],[42,-31],[2,-111]],
    [[-65,54],[-5,101],[71,70],[75,-19],[19,-104],[-56,-49]],
    [[-61,26],[4,91],[87,139],[56,-25],[2,-103],[-46,-48]],
    [[-81,16],[-68,75],[-13,97],[59,85],[81,47],[71,-26],[38,-85],[-29,-89],[-74,-49]],
    [[-65,56],[-31,85],[102,111],[47,-32],[8,-117],[-23,-56]]
  ]
  const [capWidth,capDepth,cuffWidth,shinWidth,accent]=[
    [117,44,86,79,4],[147,79,109,91,4],[106,41,81,75,3],[126,58,96,81,9],
    [118,48,88,77,4],[129,59,94,83,9],[111,44,84,75,4]
  ][n]
  const profile=shapes[n]
  const resize=(h,w=1)=>profile.map(([x,y])=>[x*w,y*h])
  for(const limb of limbs){
    const {s}=limb
    // Keep each joint in one draw. A separate mesh is only required when
    // two stages on a joint physically move relative to one another.
    const mount=(joint,at,drive)=>{
      const back=joint===spine,cap=joint===limb.guard,boot=joint===limb.knee
      const end=back?1.11:cap?1.22:boot?.48:.98
      return part(joint,s,at,(m,side,k,state)=>{
        m.position.set(s*at[0]*.001,at[1]*.001,at[2]*.001)
        m.rotation.set(0,0,0)
        drive(m,k)
        const t=state.assembly
        if(t>0&&t<end){
          const u=T.MathUtils.smoothstep(t,0,.38)*(1-T.MathUtils.smoothstep(t,end-(cap?.46:boot?.45:.4),end))
          m.position.x+=s*u*(cap?.264:back?.12:boot?.07:.14)
          m.position.y+=u*(cap?.17:back?.08:boot?-.12:-.04)
          m.position.z+=u*(cap?.064:back?.28:boot?.19:.16)
          m.rotation.z+=s*u*(cap?-.67:back?-.14:boot?-.17:.26)
        }
      })
    }
    const cap=mount(limb.guard,[0,0,0],(m,k)=>{
      m.position.y+=k.hit*.026
      m.rotation.z=s*(.038*k.glide+.1*k.hit)
    })
    const side=(kit,c,xy,x,d,b=3,tilt=0)=>kit.plate(c,xy,x,d,b,tilt,1)
    side(cap,5,resize(1.05,1.26),capWidth-6,capDepth,1)
    side(cap,2,resize(.99,1.18),capWidth,capDepth*.52,3)
    const cuff=mount(limb.elbow,[0,-135,0],(m,k)=>{
      m.rotation.z=s*(.043*k.glide+.086*k.hit)
      m.rotation.x=-(.081+n*.009)*k.hit
      m.position.x+=s*.009*k.hit
    })
    side(cuff,2,resize(1.07,.77),cuffWidth,37,3,.057)
    const shin=mount(limb.knee,[0,-195,0],(m,k)=>{
      m.rotation.x=-(.064+.019*n)*k.glide
      m.rotation.z=s*.063*k.brake
    })
    side(shin,5,resize(1.33,.84),shinWidth-4,38,1,.04)
    side(shin,2,resize(1.25,.78),shinWidth,23,3,.04)
    for(const [joint,w] of [[shin,shinWidth],[cuff,cuffWidth]]){
      side(joint,accent,[[-27,37],[16,74],[36,50],[8,-51],[-10,-69]],w+4,10,5,.05)
      side(joint,7,[[-14,34],[-4,53],[10,32],[-9,-33]],w+7,7,7,.05)
    }
    if(n===0){
      // Manta. A pair of swept wings scissor out from under the dorsal
      // shells. The flexible trailing ribs open further into a bank.
      side(cap,accent,[[-61,1],[-29,68],[82,87],[34,62]],capWidth+4,11,3)
      for(let j=0;j<3;j++){
        const a=46-j*23
        side(cap,j===1?7:1,[[a,-1],[a+27,37],[a+43,41],[a+6,-21]],capWidth+7,17,1)
      }
      for(let j=0;j<2;j++){
        const {plate:p,done}=mount(spine,[138,423-j*76,154+j*22],(m,k)=>{
          const open=clip(k.glide+.19*k.hit+.18*k.brake)
          m.rotation.z=s*(-.95-.17*j+(.83-.12*j)*open)
          m.rotation.x=-.19-.26*k.brake
          m.rotation.y=-s*(.47-.23*open+.14*j)
          m.position.z+=open*.052
        })
        const length=j?319:438
        p(5,[[-32,37],[58,85],[length,-32],[length*.48,-90],[1,-74]],35,47,3)
        p(2,[[-21,28],[62,84],[length-8,-32],[length*.44,-56],[-3,-48]],44,30,3)
        p(9,[[20,42],[61,82],[length-10,-32],[length*.59,1]],48,19,3)
        p(4,[[length*.61,4],[length-4,-31],[length*.74,-21]],54,13,5)
        p(7,[[47,-38],[length*.82,-33],[length*.43,-45]],49,11,7)
        done()
      }
    }else if(n===1){
      // Citadel. Broad rescue pauldrons with recessed status lamps.
      side(cap,4,[[-95,42],[-41,94],[66,94],[91,66],[88,30],[-72,8]],capWidth+4,19,3)
      for(const [joint,w] of [[cap,capWidth],[cuff,cuffWidth],[shin,shinWidth]]){
        for(let i=0;i<3;i++){
          const y=5-i*21,l=joint===cap?61:27
          side(joint,1,[[-l,y],[l,y+3],[l-3,y-9],[-l+5,y-12]],w+11,15,3)
        }
      }
      const {plate:p,ring:r,done}=mount(spine,[131,401,155],(m,k)=>{
        m.rotation.z=-s*(.05+.24*k.brake+.12*k.hit)
        m.rotation.x=.1+.29*k.glide
        m.position.y+=.04*k.hit
      })
      p(1,[[-58,-123],[-58,79],[-24,120],[52,120],[76,78],[76,-121],[32,-148],[-39,-148]],72,97,5)
      p(2,[[-55,37],[-55,94],[-26,137],[48,137],[72,94],[72,34]],80,55,3)
      p(4,[[-55,72],[72,72],[72,51],[-55,51]],85,17,9)
      for(let j=0;j<4;j++){
        const y=23-j*23
        p(3,[[-42,y],[52,y],[56,y-17],[-43,y-17]],79,24,1)
      }
      r(1,9,-98,82,44,36,23,8)
      r(7,9,-98,86,33,8,11,8)
      p(8,[[-5,-92],[23,-92],[23,-104],[-5,-104]],89,9,7)
      done()
    }else if(n===2){
      // Comet. Twin variable-rake rudders, each with a stripe running
      // from its root right along the machined edge to the tip.
      side(cap,4,[[-41,-8],[11,82],[117,150],[38,12],[4,-34]],capWidth+5,16,3)
      side(cap,7,[[15,-5],[68,80],[48,31]],capWidth+8,12,7)
      for(let j=0;j<2;j++){
        const {plate:p,done}=mount(spine,[127+j*44,422-j*65,155+j*15],(m,k)=>{
          m.rotation.z=-s*(.15+.22*j+.45*k.brake)
          m.rotation.x=.28+.73*k.glide+.19*k.boost
          m.rotation.y=s*(.13*j-.12*k.hit)
        })
        const y=236-72*j
        p(2,[[-35,-73],[-20,112],[46,y],[63,y-2],[48,-114],[4,-154]],36,64,3)
        p(4,[[-17,114],[46,y-4],[33,26],[5,-77]],43,23,9)
        p(1,[[40,54],[55,y-5],[46,-99],[25,-128]],46,18,3)
        p(7,[[37,42],[51,y-16],[38,-68],[30,-94]],50,12,7)
        done()
      }
    }else if(n===3){
      // Warden. Hexagonal sockets and paired tracking vanes.
      for(const [joint,w,r] of [[cap,capWidth,69],[cuff,cuffWidth,49]]){
        joint.ring(9,w+8,7,0,r,10,16,6,.52,TAU,1)
        joint.ring(1,w+11,7,0,r-10,r-20,14,6,.52,TAU,1)
        joint.ring(7,w+13,7,0,r*.44,7,13,6,.52,TAU,1)
      }
      const {plate:p,ring:r,done}=mount(spine,[137,389,151],(m,k)=>{
        m.rotation.z=-s*(.12+.32*k.glide+.15*k.hit)
        m.rotation.x=.23*k.glide
        m.rotation.y=s*.18*sin(k.t*1.52)*k.glide
      })
      p(5,[[-42,-90],[-43,65],[2,129],[48,109],[58,14],[43,-83],[0,-137]],62,75,3)
      p(2,[[-39,86],[16,179],[60,158],[49,47],[1,-12]],58,54,9)
      p(9,[[39,71],[67,196],[79,198],[76,59]],42,32,1)
      p(7,[[58,147],[66,184],[74,184],[70,147]],46,10,7)
      for(let j=0;j<3;j++){
        r([1,9,7][j],4,4,73+j*4,[61,52,36][j],[31,8,11][j],23,6,.52)
      }
      for(let j=0;j<2;j++){
        const y=-73-j*21
        p(3,[[-29,y],[37,y],[32,y-9],[-23,y-9]],67,12,9)
      }
      done()
    }else if(n===4){
      // Prism. Three independently hinged ceramic facets per side.
      side(cap,4,[[-52,21],[59,104],[94,109],[47,-11],[13,-66]],capWidth+4,18,3)
      side(cap,7,[[-33,23],[75,96],[36,47]],capWidth+8,8,7)
      for(let j=0;j<3;j++){
        const {plate:p,done}=mount(spine,[134,399-j*29,157+j*24],(m,k)=>{
          m.rotation.z=-s*(.18+.31*j+(.22+.28*j)*k.glide+.1*k.hit)
          m.rotation.x=.23+.38*k.glide-.07*j
          m.rotation.y=-s*(.14+.27*k.brake)
        })
        const y=228-j*19
        p(5,[[-46,29],[-28,126],[21,y],[54,59],[6,-107]],29,41,3)
        p(2,[[-41,34],[-21,131],[18,y-5],[15,64],[4,-83]],32,20,3)
        p(4,[[21,y-2],[51,69],[10,-64]],34,21,9)
        p(7,[[17,150],[18,33],[7,-32]],38,15,7)
        done()
      }
    }else if(n===5){
      // Halcyon. Counter-rotating impellers in fixed nacelles. The fan
      // axis runs through the bearing so spin never shifts the casing.
      cap.ring(9,capWidth+8,8,0,79,17,24,16,0,TAU,1)
      cap.ring(1,capWidth+12,8,0,58,48,19,16,0,TAU,1)
      cap.ring(7,capWidth+15,8,0,43,6,12,16,0,TAU,1)
      const casing=mount(spine,[135,401,162],(m,k)=>{
        m.rotation.x=.22+.37*k.glide
      })
      casing.plate(2,[[-73,68],[-34,121],[42,121],[79,54],[57,-137],[4,-157],[-52,-132]],53,81,3)
      casing.ring(1,0,0,68,92,87,31,20)
      casing.ring(9,0,0,89,95,16,42,20)
      casing.ring(7,0,0,85,79,6,28,20)
      casing.done()
      const fan=mount(spine,[135,401,162],(m,k)=>{
        m.rotation.set(.22+.37*k.glide,0,k.rotor*s)
      })
      for(let j=0;j<8;j++){
        const point=(a,r)=>[cos(a+j*PI/4)*r,sin(a+j*PI/4)*r]
        fan.plate(j%2?3:4,[point(0,16),point(.17,70),point(.49,68),point(.29,17)],79,9,9)
      }
      fan.ring(2,0,0,90,25,22,25,12)
      fan.ring(8,0,0,92,12,10,12,12)
      fan.done()
    }else{
      // Eclipse. Low silhouette in cruise, split edges lift for braking.
      side(cap,1,[[-61,52],[108,111],[41,34],[-6,-15]],capWidth+6,25,3)
      side(cap,4,[[-43,36],[89,89],[17,38]],capWidth+9,13,9)
      for(let j=0;j<2;j++){
        const {plate:p,done}=mount(spine,[122+j*39,404-j*73,151+j*36],(m,k)=>{
          m.rotation.z=-s*(.47+j*.49+.5*k.brake+.18*k.hit)
          m.rotation.x=.26+.76*k.glide-.19*k.brake
          m.rotation.y=s*(-.33+.14*k.glide)
        })
        const x=j?147:87,y=j?155:191
        p(5,[[-52,-22],[-13,99],[x,y],[52,-35],[-9,-135]],37,49,1)
        p(2,[[-48,-17],[-14,84],[x-8,y-6],[25,-6],[-8,-106]],43,26,3)
        p(1,[[x,y],[41,-24],[-3,-112]],47,23,9)
        p(4,[[x-9,y-15],[28,-27],[7,-46]],50,13,9)
        p(7,[[-26,-17],[-9,66],[x-23,y-35],[6,42]],47,10,7)
        done()
      }
    }
    cap.done();cuff.done();shin.done()
  }
}

function buildAccessories(index,bones){
  const {head,spine,limbs,hip}=bones
  const kit=panelSet(index)
  const {part,modules}=kit
  const fitted=wardrobe20(index,bones,kit)
  if(index>=25)return rig30(index,bones,kit)
  if(index>=18){
    flightPack(index,bones,part)
    return modules
  }
  if(index>=15){
    // Compact hardpoints. The helmet, face, neck and primary armour belong
    // to the same Titan rig. Nothing swings across the optics or the jaw.
    for(const limb of limbs){
      const s=limb.s
      if(index===15){
        // Stratos — nested carbon flight surfaces under a ceramic fairing.
        const {plate:p,done}=part(spine,s,[153,405,123],(m,s,k)=>{
          m.rotation.z=s*(-.23-1.11*k.glide-.21*k.hit)
          m.rotation.x=.14+.67*k.glide
          m.position.z=.123+.035*k.glide
        })
        p(1,[[-35,3],[24,87],[56,84],[63,-158],[22,-190],[-22,-99]],47,58,3)
        p(2,[[-24,32],[11,85],[48,86],[45,-149],[11,-160],[-19,-87]],52,31,3)
        for(let j=0;j<2;j++){
          const h=196-j*57,x=24+j*39,z=46-j*15
          p(5,[[x-22,-59],[x-8,h-43],[x+20,h],[x+37,8],[x+8,-120]],z,21,3)
          p(2,[[x-15,-5],[x-5,h-33],[x+14,h-7],[x+23,37],[x+9,-58]],z+2,12,4)
          p(4,[[x-5,56],[x+9,h-42],[x+6,21]],z+5,9,5)
          p(7,[[x+15,72],[x+17,h-21],[x+21,88]],z+8,7,7)
        }
        done()
        const cuff=part(limb.elbow,s,[61,-137,0],(m,s,k)=>m.rotation.x=-.13*k.hit-.15*k.glide)
        cuff.plate(2,[[-56,19],[-21,66],[48,127],[40,-129],[-17,-108]],21,42,3,0,1)
        cuff.plate(4,[[-20,-56],[33,99],[22,-48],[1,-74]],24,9,3,0,1)
        cuff.done()
      }else if(index===16){
        // Onyx — pivoted three-layer pauldrons and a flush turbine cap.
        const {plate:p,ring:r,done}=part(limb.guard,s,[42,0,1],(m,s,k)=>{
          m.rotation.z=s*(.023+.18*k.glide+.16*k.hit)
          m.position.y=.006+k.hit*.032
        })
        for(let j=0;j<3;j++){
          const y=78-j*59,w=117-j*6,x=56+j*7
          p(5,[[-w,y],[-50,y+41],[53,y+38],[w,y+7],[w-13,y-56],[32,y-80],[-w+12,y-50]],x,54,1,0,1)
          p(2,[[-w+5,y],[-43,y+38],[36,y+34],[w-3,y],[w-15,y-38],[18,y-60],[-w+19,y-40]],x+4,18,3,.04,1)
          p(j===2?9:3,[[-w+18,y-38],[18,y-58],[w-14,y-36],[w-18,y-44],[15,y-68],[-w+20,y-45]],x+8,16,5,0,1)
        }
        r(1,84,5,1,63,29,25,24,0,TAU,1)
        r(9,94,5,1,53,8,7,24,0,TAU,1)
        r(7,96,5,1,42,4,7,24,0,TAU,1)
        done()
        const back=part(spine,s,[136,353,142],(m,s,k)=>m.rotation.x=.13+.33*k.glide)
        back.plate(1,[[-45,-73],[-37,134],[22,136],[47,-37],[13,-89]],60,73,3)
        for(let j=0;j<6;j++){
          const y=99-j*23
          back.plate(3,[[-31,y-3],[24,y+17],[26,y+4],[-33,y-16]],68,25,9)
        }
        back.done()
      }else{
        // Helios — paired ceramic heat exchangers unfold behind the shoulders.
        const {plate:p,ring:r,done}=part(spine,s,[128,399,147],(m,s,k)=>{
          m.rotation.z=s*(-.09-.44*k.glide-.19*k.hit)
          m.rotation.x=.38*k.glide
        })
        p(2,[[-32,93],[21,124],[67,54],[55,-49],[1,-148],[-31,-58]],54,77,9)
        r(1,9,23,61,64,33,23,16)
        r(10,9,23,78,56,12,28,16)
        r(7,9,23,81,39,13,16,24)
        for(let j=0;j<6;j++){
          const a=j*PI/3
          r(4,9,23,85,54,16,9,5,a,.71)
          r(8,9,23,89,29,9,4,4,a,.57)
        }
        done()
        for(let i=0;i<2;i++){
          const panel=part(limb.elbow,s,[60,-122,i*41-20],(m,s,k)=>{
            m.rotation.z=s*(.07-.22*k.hit)
            m.rotation.x=(i?1:-1)*(.18+.21*k.glide+.24*k.hit)
          })
          panel.plate(i?9:2,[[-27,48],[17,93],[30,-47],[4,-143],[-20,-58]],24,35,3,0,1)
          panel.plate(4,[[-10,38],[10,56],[4,-98],[-5,-55]],27,8,10,0,1)
          panel.done()
        }
      }
    }
    return modules
  }
  const orbit=[4,11].includes(index)
  if(orbit){
    const rings=index===4?1:2
    for(let j=0;j<rings;j++){
      const {ring,plate,done}=part(spine,1,[0,461,257+j*37],(m,s,k)=>{
        m.rotation.z=(j?-1:1)*k.t*(index===4?.38:1.55)
        m.rotation.x=(j?-1:1)*(.08+.55*k.glide+.17*k.hit)
        m.scale.setScalar(1+.15*k.hit+.07*k.boost)
      })
      const r=index===4?367:310-j*70,n=index===4?6:3+j*2
      for(let i=0;i<n;i++){
        const a=i*TAU/n,w=TAU/n
        ring(5,0,0,0,r,26,23,19,a,w*.92)
        ring(4,0,0,4,r-3,13,6,18,a+.04,w*.78)
        ring(7,0,0,6,r-16,6,7,18,a+.035,w*.67)
        ring(7,0,0,-24,r-15,7,5,18,a+.025,w*.7)
        ring(9,0,0,11,r+6,37,44,4,a+.02,w*.08)
      }
      ring(2,0,0,0,67,61,44,8);ring(7,0,0,4,43,9,10,12)
      plate(8,[[0,18],[-18,0],[0,-18],[18,0]],5,5)
      done()
    }
  }
  for(const limb of limbs){
    const {s,guard,elbow,knee}=limb
    // Frames along the pectoral crease and core. Use the same light colour as
    // the nozzles, without masking the core or changing the shot origin.
    if(index>0&&!fitted)paired(spine,[0,369,-199],null,(P,R)=>{
      if([4,5,11,14].includes(index)){
        const n=index===5?10:index===14?8:28
        const flare=index===4?94:index===11?88:82
        P(9,[[47,36],[129,101],[185,90],[165,48],[80,11]],9,-18,3,.43)
        P(4,[[68,30],[139,83],[176,81],[83,22]],7,-12,3,.43)
        R(1,0,0,-13,flare,32,-27,n,-1.47,2.94)
        R(9,0,0,-17,flare-4,10,-10,n,-1.45,2.90)
        R(7,0,0,-18,flare-19,5,-12,n,-1.2,2.4)
        if(index===5||index===14){
          for(let j=0;j<3;j++){
            const x=89+j*17
            P(1,[[x,-28],[x+11,-26],[x+18,5],[x+7,6]],(x-91)*.43-6,-16,3,.36)
          }
        }
      }else if([2,8,12].includes(index)){
        P(5,[[48,-45],[80,-65],[151,-35],[188,42],[156,68],[75,29]],-3,-34,3,.36)
        P(index===2?3:2,[[61,-31],[86,-50],[150,-28],[175,34],[154,53],[88,22]],-11,-23,9,.36)
        for(let j=0;j<3;j++){
          const x=92+j*15
          P(1,[[x,-29+j*5],[x+9,-25+j*5],[x+28,23+j*7],[x+19,22+j*7]],-22+j*6,-10,5,.36)
          P(7,[[x,-22+j*5],[x+5,-20+j*5],[x+22,15+j*7],[x+17,12+j*7]],-25+j*6,-8,7,.36)
        }
      }else{
        const extra=index===9||index===13
        const l=index===10?171:195
        P(index===6?1:9,[[32,62],[l,124],[l-12,80],[72,11]],8,-29,3,.46)
        P(index===6?7:4,[[52,57],[l-7,112],[l-23,91],[76,34]],2,-23,4,.46)
        if(extra||index===7||index===10){
          for(let j=0;j<2;j++){
            const y=j*26
            P(extra?3:5,[[49,-26-y],[149,27-y],[128,-4-y],[30,-55-y]],-7+7*j,-29,9,.31)
            P(7,[[67,-24-y],[133,12-y],[99,-12-y],[56,-34-y]],-13+7*j,-18,7,.31)
          }
        }
      }
    })
    // Structures retract under acceleration and extend in hover or hard braking.
    function paired(j,at,drive,build){
      const p=part(j,s,at,drive)
      build(p.plate,p.ring)
      p.done()
    }
    const yaw=(m,s,k)=>m.rotation.set(.02-.18*k.glide,s*(-.11-.19*k.glide),s*(.23*k.hit-.1*k.boost))
    const fold=(m,s,k)=>m.rotation.set(-.07-.35*k.glide+.08*k.hit,-s*.2,s*(-.23+.46*k.glide+.24*k.hit))
    if([1,3,7,9,13].includes(index)){
      // Different airfoils, spans, camber and articulated hinges for each family.
      const count=({1:1,3:1,7:2,9:5,13:4})[index]
      for(let j=0;j<count;j++){
        const factor=count>1?j/(count-1):0
        const len=({1:315,3:565,7:438,9:447,13:320})[index]*(1-factor*.32)
        const broad=({1:55,3:104,7:72,9:41,13:54})[index]
        const sweep=({1:1.26,3:.47,7:.74,9:1.09,13:1.33})[index]
        paired(spine,[100,421-j*18,220+j*24],(m,s,k)=>{
          const fan=({1:.32,3:.27,7:.54,9:1.42,13:1.08})[index]
          m.rotation.set(-.2*k.glide+factor*.24,-s*(.34-.28*k.glide+.08*k.boost),s*(
            sweep-fan*factor*(.65+.42*k.glide)-k.glide*.37-k.boost*.27+k.hit*.18+
            k.glide*sin(k.t*(index===9?4.7:2)+j*.66)*(.028+.086*factor)))
        },(P,R)=>{
          const l=len,w=broad
          P(5,[[-50,-37],[l*.49,-w],[l*.96,-w*.27],[l,6],[l*.56,w*.61],[40,58],[-45,42]],0,25)
          if(index===3){
            P(2,[[0,-5],[l*.27,-171],[l*.68,-63],[l,8],[150,62]],9,18)
            P(4,[[46,8],[l*.26,-140],[l*.6,-58],[l*.8,-12],[l*.31,11]],14,6,9)
            P(5,[[l*.29,-107],[l*.57,-57],[l*.38,-48]],19,7,1)
          }else{
            P(2,[[-21,-26],[l*.47,-w*.85],[l*.91,-w*.24],[l+5,7],[l*.38,w*.61],[14,45]],7,18)
            P(j%2?4:9,[[l*.21,-w*.47],[l*.5,-w*.75],[l*.9,-w*.24],[l*.42,-w*.03]],12,9)
          }
          P(7,[[31,26],[l*.45,w*.56],[l+2,7],[l*.7,6],[l*.43,w*.34],[38,16]],14,10,7)
          P(4,[[0,10],[l*.44,w*.54],[l-17,7],[l*.53,w*.15]],-26,4)
          R(1,0,0,19,45,38,47,10);R(7,0,0,23,27,6,6,12)
        })
      }
    }
    if(index===6){
      for(let j=0;j<3;j++){
        paired(spine,[68+j*34,462-j*6,211+j*19],(m,s,k)=>{
          m.rotation.set(-.12-.56*k.glide+.09*sin(k.t*4-j),-s*.1,s*(.04+j*.15+.67*k.glide+.19*k.hit))
        },(P)=>{
          const l=529-j*79
          P(2,[[-45,-18],[20,-l],[54,-l+72],[50,-22],[0,43]],0,16,5)
          P(5,[[13,-l+78],[47,-l+102],[39,-70],[-7,-87]],7,9)
          P(7,[[33,-l+137],[43,-l+145],[34,-98],[25,-133]],11,6,7)
        })
      }
    }
    if(index===5||index===8){
      paired(spine,[110,396,239],yaw,(P,R)=>{
        const boiler=index===8
        const r=boiler?106:82
        P(1,[[-r,-117],[-r+8,-154],[45,-176],[r,-97],[r,124],[51,171],[-56,157],[-r,87]],83,138)
        P(2,[[-r+10,-97],[12,-151],[r-15,-113],[r-10,87],[27,119],[-r+9,86]],102,42)
        for(let j=0;j<(boiler?6:3);j++){
          const y=boiler?-93+j*29:-83+j*44
          P(0,[[-42,y],[-40,y+21],[56,y+25],[49,y+4]],107,8,1)
          P(7,[[-29,y+4],[-28,y+15],[37,y+18],[36,y+7]],111,7,7)
        }
        R(5,0,111,113,r*.65,r*.57,77,12)
        R(7,0,111,117,r*.48,9,11,18)
        R(3,0,-164,0,r*.91,r*.26,42,12,0,TAU,2)
        R(7,0,-193,0,r*.69,10,18,16,0,TAU,2)
      })
    }
    if(index===14){
      paired(spine,[261,520,227],(m,s,k)=>{
        m.rotation.set(.19+k.glide*.74,-s*.16,s*(3.25*k.t+2.7*k.boost+1.4*k.hit))
      },(P,R)=>{
        R(1,0,0,7,148,34,48,36);R(4,0,0,13,139,14,9,36);R(7,0,0,13,123,6,14,36)
        R(2,0,0,21,49,43,56,12);R(7,0,0,26,30,9,14,12)
        for(let j=0;j<9;j++){
          const a=j*TAU/9
          const polar=(r,b)=>[r*cos(a+b),r*sin(a+b)]
          P(j%2?2:9,[polar(32,0),polar(112,.25),polar(123,.62),polar(43,.28)],0,16)
        }
      })
      paired(spine,[140,432,201],null,P=>P(1,[[-42,-31],[116,39],[141,96],[63,119],[-47,40]],6,51))
    }

    if(index===10){
      // Three independent lames overlap as the arm rises.
      for(let j=0;j<3;j++){
        paired(guard,[54,55-j*61,0],(m,s,k)=>{
          m.rotation.z=s*(.12+j*.09+.18*k.hit+.21*k.glide)
        },P=>{
          const w=129-j*7
          P(5,[[-w,2],[-w+33,-71],[w-18,-75],[w,1],[w-22,27],[-w+11,27]],101,46,3,0,1)
          P(2,[[-w+3,4],[-w+30,-52],[w-21,-53],[w-12,7],[20,23]],112,17,5,0,1)
          P(4,[[-w+27,-42],[w-20,-45],[w-11,-32],[-w+23,-31]],116,7,9,0,1)
          P(2,[[0,31],[109,2],[97,-61],[6,-54]],-w,22,3,.18)
        })
      }
      paired(hip,[123,28,8],fold,P=>{
        P(2,[[-49,16],[-16,-218],[94,-259],[56,-5]],91,39,3,0,1)
        P(5,[[-27,-57],[-7,-170],[65,-204],[51,-84]],103,22,9,0,1)
      })
    }
    if(index===2||index===12){
      const large=index===12
      paired(guard,[36,0,0],(m,s,k)=>{
        m.rotation.z=s*(.06+.21*k.hit-.1*k.glide)
      },(P,R)=>{
        const h=large?155:121,r=large?172:147,y=large?130:104
        P(5,[[-100,74],[-44,127],[128,99],[h,35],[h,-119],[81,-162],[-67,-87]],r,2*r)
        for(const z of [-1,1]){
          P(2,[[-86,66],[-39,119],[115,90],[h-9,28],[h-14,-103],[63,-128],[-53,-85]],z*(r+4),z*30,3)
          const plate=large?9:4
          P(plate,[[0,82],[109,76],[h-23,27],[h-34,-39],[8,-35]],z*(r+11),z*26,1)
          P(5,[[-49,-75],[64,-121],[h-16,-100],[h-16,-53],[51,-72]],z*(r+12),z*24,3)
          P(large?9:3,[[-40,-75],[71,-111],[h-19,-90],[h-20,-76],[64,-91]],z*(r+17),z*14,5)
          P(3,[[-78,63],[-32,106],[h-32,83],[63,80],[-22,86]],z*(r+11),z*24,5)
          for(let j=0;j<3;j++){
            const x=18+26*j
            P(7,[[x,-16],[x+10,-16],[x+23,40],[x+13,40]],z*(r+18),z*20,7)
          }
        }
        R(1,h+1,-28,0,y,y-9,63,large?8:12,0,TAU,1)
        R(2,h+6,-28,0,y-18,39,20,large?8:12,0,TAU,1)
        R(7,h+14,-28,0,y-55,9,23,large?8:12,0,TAU,1)
        if(large){
          P(2,[[-137,-25],[-139,88],[-22,118],[112,92],[114,-36]],158,67,3,0,2)
          for(let j=0;j<5;j++){
            const z=-90+j*40
            P(1,[[7,z],[107,z-9],[107,z+11],[0,z+23]],161,9,3,0,2)
          }
        }
      })
    }
    // A hard visor and rim remain attached to the head through all turns.
    if([1,3,6,7,8,9,10,12,13,14].includes(index))paired(head,[0,0,0],null,(P,R)=>{
      if(index===10){
        P(9,[[0,170],[68,199],[196,315],[160,216],[34,145]],-137,-18,3,.32)
        P(4,[[25,167],[117,219],[157,269],[98,196]],-146,-8,4,.32)
        P(5,[[12,187],[106,123],[122,159],[38,229]],-114,-77,9,.57)
      }else if(index===1||index===3||index===7||index===9||index===13){
        const lift=({1:88,3:22,7:41,9:116,13:142})[index]
        const span=({1:91,3:157,7:186,9:107,13:65})[index]
        P(2,[[-41,83],[span,127+lift],[span*.6,163+lift],[-37,177]],110,36,3,.1,1)
        P(4,[[-22,104],[span*.83,151+lift],[-28,163]],115,16,5,.1,1)
        P(7,[[-14,115],[span*.6,142+lift],[-14,136]],119,12,7,.1,1)
        if(index===13)P(3,[[-2,210],[71,180],[53,317],[4,271]],-80,-63,4,.21)
      }else if(!fitted){
        P(1,[[0,92],[89,95],[105,153],[0,166]],-147,-65,3,.27)
        P(7,[[0,115],[94,126],[84,138],[0,126]],-152,-20,7,.27)
      }
      R(1,107,105,6,39,35,28,12,0,TAU,1)
      R(7,112,105,6,29,6,12,12,0,TAU,1)
    })
    if(!fitted&&(index===5||index===8||index===12))paired(head,[0,0,0],null,(P,R)=>{
      P(5,[[0,13],[53,13],[68,67],[2,89]],-152,-59,3,.22)
      R(1,69,55,-123,32,28,49,12,0,TAU,1)
      R(9,74,55,-123,24,7,14,12,0,TAU,1)
      for(let j=0;j<3;j++){
        const y=30+j*13
        P(1,[[2,y],[41,y],[43,y+8],[2,y+8]],-156,-18,5,.22)
      }
    })
    if(index>0)paired(elbow,[0,-118,0],(m,s,k)=>{
      m.rotation.z=s*(.06*k.glide+.17*k.hit)
      m.position.x=s*(.008*k.glide+.019*k.hit)
    },(P,R)=>{
      if(orbit||index===5||index===14){
        const n=index===14?8:22
        R(2,105,0,0,86,42,42,n,0,TAU,1)
        R(3,111,0,0,72,9,10,n,0,TAU,1)
        R(7,116,0,0,60,8,15,n,0,TAU,1)
        R(7,106,0,0,28,21,24,9,0,TAU,1)
      }else if([2,8,12].includes(index)){
        const h=index===12?150:120
        if(index===12){
          // Atlas has an offset, sprung cuff. The carriage spans the gap through extension.
          P(1,[[-48,55],[47,50],[55,-26],[23,-74],[-37,-63]],106,78,3,0,1)
          P(5,[[-56,26],[-47,65],[56,64],[56,5],[19,-27],[-49,-24]],98,34,3,0,1)
        }
        P(2,[[-90,42],[-41,118],[66,108],[107,45],[93,-73],[0,-151],[-83,-99]],h,57,3,0,1)
        P(5,[[-61,19],[-31,85],[54,67],[78,40],[41,-77],[0,-96],[-47,-55]],h+8,15,3,0,1)
        for(let j=0;j<4;j++){
          const y=-52+j*28
          P(7,[[-32,y],[48,y],[54,y+9],[-33,y+12]],h+13,11,7,0,1)
        }
      }else{
        const l=index===10?226:index===3?192:143
        P(2,[[-34,-127],[-62,29],[17,105],[109,l],[77,-14]],93,31,3,.22,1)
        P(4,[[-25,-88],[-44,23],[9,73],[67,l*.72],[41,3]],98,9,5,.22,1)
        P(7,[[34,-26],[73,l*.48],[58,l*.52],[15,3]],105,12,7,.22,1)
      }
    })
    if(index>0&&index!==4&&index!==11)paired(knee,[0,-190,0],null,(P,R)=>{
      const h=[1,3,7,13].includes(index)?189:113
      P(5,[[-43,-138],[-36,83],[29,120],[h,87],[73,-57]],92,39,3,.14,1)
      P(2,[[-32,-110],[-23,58],[11,101],[h-14,81],[63,-32]],97,12,3,.14,1)
      P(7,[[-15,-57],[h*.76,61],[h*.78,72],[11,13]],104,11,7,.14,1)
    })
  }
  return modules
}

// Arc patterns on active gauntlets. Flight exhaust is attached in hero.js.
const drives=[
  [3,0,.2,.11,11],[2,1.3,.04,.16,18],[6,0,.31,.23,7],
  [2,-.4,.15,.25,-11],[4,.3,.49,.19,7],[3,2,.22,.21,13],
  [1,.75,.19,.12,-13],[4,-1.7,.1,.11,23],[6,.2,.4,.14,-17],
  [5,2,.09,.13,11],[2,.06,.12,.41,18],[3,-2.5,.11,.21,-18],
  [8,0,.28,.14,6],[4,-.78,.13,.22,19],[7,.98,.12,.08,-24],
  [5,-2.14,.36,.086,26],[4,.74,.49,.30,-8],[8,1.07,.28,.126,15],
  [2,-.63,.32,.32,-7],[6,.16,.09,.38,9],[3,2.32,.08,.102,28],
  [4,-1.16,.41,.13,-13],[6,-.54,.48,.17,16],[8,1.91,.15,.092,-19],[3,-1.69,.23,.23,-12], [7,1.73,.11,.14,18], [5,-.32,.19,.32,-24]
]
function ribbonsGeometry(){
  const p=[],indices=[]
  for(let i=0;i<8;i++){
    for(let j=0;j<=32;j++){
      const n=p.length/3
      p.push(-1,j/32,i,1,j/32,i)
      if(j<32)indices.push(n,n+1,n+2,n+1,n+3,n+2)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setIndex(indices)
  return geo
}
function driveFx(rig){
  const geometry=ribbonsGeometry()
  const t={value:0},tint={value:new T.Color()},shape={value:new T.Vector4()},rate={value:1}
  function material(){
    const material=new T.ShaderMaterial({
      uniforms:{t,tint,shape,rate},
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
      vertexShader:`
       uniform vec4 shape;
       uniform float t,rate;
       varying vec3 v;
       void main(){
         float side=position.x, x=position.y, lane=position.z;
         float count=shape.x;
         float pulse=t*rate;
         vec3 p;
         float angle=(lane+x*.82)*6.283185/count+pulse*.41;
         float q=.5+.5*sin(pulse*.9+lane*2.);
         float taper=sin(x*3.141593);
         float drum=sin(angle*(2.+floor(count*.6))-pulse);
         float radius=.108*(.74+.28*q+.22*shape.z*drum)+side*(.012+.033*shape.w)*(.53+.47*taper);
         p=vec3(radius*cos(angle),radius*sin(angle),-.038-q*.037-.017*x*shape.y);
         v=vec3(side,.98+.91*q,.22+.78*taper);
         if(lane>=count)p=vec3(0.);
         gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
       }`,
       fragmentShader:`
         uniform vec3 tint;
         varying vec3 v;
         void main(){
           // Covered MSAA samples on narrow ribbons may extrapolate past
           // the edge. An additive plume must never subtract from the sky.
           float fade=max(0.,1.-v.x*v.x)*max(v.y,0.)*clamp(v.z,0.,1.);
           gl_FragColor=vec4(mix(tint,vec3(1.),.14*clamp(v.z,0.,1.)),fade);
         }`
    })
    material.name='Drive ribbons'
    return material
  }
  const arc=material()
  function attach(parent,material){
    const mesh=new T.Mesh(geometry,material)
    mesh.visible=false
    mesh.frustumCulled=false
    parent.add(mesh)
    return mesh
  }
  const hands=[]
  for(const palm of rig.palms)hands.push(attach(palm,arc))
  return {set(i){
    const [count,winding,wave,width,speed]=drives[i]
    tint.value.setHex(suits[i].color)
    shape.value.set(count,winding,wave,width)
    rate.value=speed
  },update(time,fire,left,dual,hit,fist){
    t.value=time
    for(let i=0;i<hands.length;i++){
      const m=hands[i]
      m.visible=fire>.04&&(dual||i===left)
      if(!m.visible)continue
      // The leading edge of a closed hand is the knuckle row. A palm
      // discharge keeps the original emitter origin and forward axis.
      if(fist){
        m.position.set(0,-.045,.025)
        m.rotation.x=-PI*.5
        m.scale.setScalar(.29+.21*fire+.21*hit)
      }else{
        m.position.set(0,0,0)
        m.rotation.x=0
        m.scale.setScalar(.28+.62*fire+.82*hit)
      }
      m.rotation.z=(i?-1:1)*time*rate.value*.18
    }
  }}
}

// A pose set per suit: left/right arm pitch, outward opening, elbow bend,
// knee differential, shoulder roll, oscillation, release arc and recoil.
// These describe a whole motion (wind-up, transfer, return) rather than a tint.
const movement=[
  [ .06, .04, .02, .04, .05, .02, 3.2, .08, .03],
  [-.17,-.22,-.16,-.10, .02,-.05, 6.8,-.12, .04],
  [ .35, .28, .09, .43, .16, .03, 2.8, .14, .16],
  [ .86,-.18,-.08, .09, .21, .19, 3.9, .18, .07],
  [ .23, .23, .36, .34, .18, .02, 3.5, .26, .08],
  [-.12,-.12, .23, .11, .26,-.04, 2.4,-.17, .11],
  [-.25, .46,-.05, .61, .22,-.23, 3.3, .11, .05],
  [ .02, .02, .55, .07, .08, .06, 5.3,-.25, .05],
  [ .38, .43, .01, .59, .12, .01, 4.5, .24, .20],
  [ .02, .14, .26, .16, .27, .14, 2.9,-.21, .07],
  [ .52,-.09, .04, .52, .33, .24, 4.4, .19, .09],
  [ .58, .63, .18, .07, .04,-.11, 6.1,-.28, .06],
  [ .12, .11, .11, .73, .14,-.03, 2.6,-.13, .22],
  [-.18, .42, .11, .03, .17,-.16, 5.6, .28, .08],
  [ .20,-.16, .29, .21, .32, .09, 6.8,-.14, .13],
  [-.23,-.24, .12, .14, .17,-.14, 7.7, .23, .046],
  [ .45, .29, .20, .58, .24, .08, 2.7,-.14, .154],
  [ .16, .46, .42, .25, .16,-.09, 4.1, .25, .088],
  [ .03, .04, .63, .18, .07, .01, 2.2,-.19, .053],
  [ .48, .55, .14, .62, .29, .06, 2.5, .15, .203],
  [-.11,-.18,-.07, .02, .12,-.07, 8.3, .11, .049],
  [ .19, .48, .24, .33, .28,-.15, 3.8,-.25, .122],
  [ .27, .09, .38, .11, .19, .13, 5.2, .22, .074],
  [ .31, .33, .19, .48, .11, .02, 4.7,-.09, .136],
  [ .64,-.22, .02, .22, .26, .21, 3.1,-.28, .065],
  [.17,.21,.65,.16,.13,.087,3.54,.21,.124], [.43,.56,.18,.41,.13,.18,4.35,-.18,.19]
]
export function suitRig(rig){
  const {spine,head,limbs}=rig
  const packages=new Map(),jets=driveFx(rig)
  const k={t:0,glide:0,boost:0,hit:0,rotor:0,brake:0}
  let idx=-1,parts=[],recovery=0,flight=0
  function set(index){
    if(idx===index)return
    for(const {mesh,parent} of parts)parent.remove(mesh)
    idx=index
    if(!packages.has(index))packages.set(index,buildAccessories(index,rig))
    parts=packages.get(index)
    for(const {mesh,parent} of parts)parent.add(mesh)
    recovery=flight=k.rotor=k.brake=0
    jets.set(index)
  }
  function pose(state,dt){
    if(idx<0)set(0)
    const {time:t=0,fly=0,speed=0,boost=0,phase=0,action='idle',fire=0}=state
    const [left,right,open,bend,knee,roll,freq,sweep,kick]=movement[idx]
    const posed=state.statue||state.showcase
    const inAir=posed?0:clip(+fly)
    const beat=sin(t*freq)
    const active=/^(pulse|beam|flame|salvo|chest|shock|fracture|punch|cross|uppercut|parry|kick|slam)$/.test(action)
    const contact=clip(phase)
    const wind=active?sin(PI*min(1,contact*2.7)):0
    const release=active?sin(PI*clip((contact-.21)/.79)):0
    const cycle=active?clip(max(wind,release)):0
    const fist=action==='punch'||action==='cross'||action==='uppercut'
    const solo=action==='pulse'||fist
    const palm=solo||/^(beam|flame|fracture|shock)$/.test(action)
    const attack=posed?0:max(fire,cycle)
    // The trigger alternates, but the melee clip determines which fist leads.
    const hand=fist?(action==='cross'?0:1):action==='parry'?1:action==='pulse'||fire?state.hand|0:0
    const strength=clip(.31+speed*.021+.33*boost)
    const ease=Math.min(.09,Math.max(0,dt||0))
    recovery=posed?0:max(attack,recovery*exp(-ease*16))
    flight=posed?0:flight+(inAir*strength-flight)*(1-exp(-ease*11))
    const clean=1-clip(max(recovery,state.dive||0,abs(sin((state.flip||0)*.5)),abs(sin((state.roll||0)*.5))))
    const sail=flight*clean*inAir*(action==='sweep'?1-clip(phase*6)*clip((1-phase)*9):1)
    k.t=t;k.glide=posed?(state.statue?.02:.13):flight;k.boost=boost;k.hit=recovery
    if(idx>=18){
      const braking=clip(max(state.arrest||0,abs(state.drift||0),state.airReturn||0))
      k.brake=posed?0:k.brake+(braking-k.brake)*(1-exp(-ease*16))
      // Integrate speed rather than multiplying the animation clock by it.
      if(idx===26)k.rotor=(k.rotor+ease*(.28+24*k.hit))%TAU
      if(idx===23)k.rotor=state.statue?0:(k.rotor+ease*(.52+flight*(3.25+3.1*boost)))%TAU
    }
    for(const {mesh,driver,s} of parts)driver?.(mesh,s,k,state)
    jets.update(t,palm||fire?recovery:0,hand,!solo,release,fist)
    if(posed)return
    // Keep the head aimed forward even as the torso banks and recoils.
    const recoil=kick*(release-.38*wind)
    const bank=sail*(roll+.23*open*beat)
    spine.rotation.z+=bank
    spine.rotation.y+=sweep*(hand===0?1:-1)*(.44*wind-.25*release)
    spine.rotation.x+=recoil
    head.rotation.z-=bank*.66
    head.rotation.x-=recoil*.53
    for(let i=0;i<limbs.length;i++){
      const {arm,thigh,knee:shin,elbow,wrist,s}=limbs[i]
      const flap=sin(freq*t+s*1.5)
      // Keep the emitted arc level. Each suit changes how the wrist locks,
      // which shoulder leads the opening and how the knees counterbalance.
      if(action==='sweep'&&idx!==0){
        const openArm=sin(PI*clip((contact-.062)/.165))
        const settle=sin(PI*clip((contact-.865)/.135))
        const spin=sin(PI*clip((contact-.18)/.714))
        const drive=i?right:left
        arm.rotation.x+=drive*(.37*openArm-.68*settle)
        arm.rotation.z+=s*(sweep*openArm+.73*open*settle)
        elbow.rotation.x+=bend*(.25*openArm+.64*settle)
        wrist.rotation.y+=s*(drive*settle+sweep*spin)
        wrist.rotation.z+=s*open*spin*sin(freq*contact*1.65)
        thigh.rotation.x+=knee*spin*(.38+s*.56)
        shin.rotation.x-=knee*spin*(.77+.28*sin(freq*contact+s))
      }
      const flex=sail*knee*(.41+.38*flap+.19*s)
      const wave=sail*(.07*beat+open*.26*flap)
      thigh.rotation.x+=flex
      shin.rotation.x-=flex*1.3
      arm.rotation.x+=sail*(i?right:left)+wave*.41
      arm.rotation.z+=s*(sail*open+wave)
      elbow.rotation.x+=bend*sail*(.89+.19*flap)
      if(attack>0){
        const amplitude=sweep*(wind-.48*release)
        const lead=hand===i?1:.6
        arm.rotation.z+=s*amplitude*lead
        arm.rotation.x+=recoil*lead
        elbow.rotation.x+=.62*wind*bend-.42*recoil
        wrist.rotation.y+=amplitude*.43*s

        // Per-drive sequencing. Vary the support arm and wrist path most so
        // the extended palm still tracks the crosshair at full extension.
        const returnArc=sin(PI*clip((contact-.53)/.47))
        const support=solo&&hand!==i?1:.19
        const follow=release*support,rev=wind*support
        switch(idx){
          case 0: elbow.rotation.x+=.19*rev;break
          case 1: arm.rotation.z-=s*.29*follow;elbow.rotation.x+=.43*rev;break
          case 2: arm.rotation.x+=.38*rev;elbow.rotation.x+=.5*follow;break
          case 3: arm.rotation.z+=s*(.53*rev-.18*follow);break
          case 4: wrist.rotation.z+=s*.78*cycle;arm.rotation.z+=s*.34*follow;break
          case 5: elbow.rotation.x+=.49*follow;arm.rotation.x-=.33*follow;break
          case 6: arm.rotation.x+=.64*rev;arm.rotation.z-=s*.23*follow;break
          case 7: arm.rotation.z+=s*.57*follow;elbow.rotation.x-=.12*rev;break
          case 8: elbow.rotation.x+=.64*rev+.25*returnArc;break
          case 9: arm.rotation.z+=s*.41*rev;wrist.rotation.z+=s*.66*release;break
          case 10: arm.rotation.x+=.64*rev-.36*follow;wrist.rotation.z+=s*.5*wind;break
          case 11: elbow.rotation.x+=.21*release*sin(TAU*contact*3);break
          case 12: arm.rotation.x+=.31*follow;elbow.rotation.x+=.7*rev+.41*follow;break
          case 13: wrist.rotation.y-=s*.57*wind;arm.rotation.z+=s*.41*follow;break
          case 15: arm.rotation.z+=s*.37*rev;elbow.rotation.x+=.22*returnArc;wrist.rotation.z-=s*.66*follow;break
          case 16: arm.rotation.x+=.34*rev;elbow.rotation.x+=.57*rev+.25*returnArc;wrist.rotation.z+=s*.18*follow;break
          case 17: arm.rotation.z+=s*(.55*follow-.34*rev);wrist.rotation.y+=s*.42*returnArc;break
          case 14: arm.rotation.z+=s*.22*follow*sin(2*TAU*contact);wrist.rotation.z+=1.2*s*release;break
          case 18: arm.rotation.z+=s*(.47*follow+.26*rev);elbow.rotation.x-=.15*follow;break
          case 19: arm.rotation.x+=.23*rev;elbow.rotation.x+=.64*rev+.34*follow;wrist.rotation.z+=s*.24*returnArc;break
          case 20: arm.rotation.x-=.42*follow;wrist.rotation.y+=s*(.35*wind-.21*returnArc);break
          case 21: arm.rotation.z+=s*(.39*rev-.18*follow);elbow.rotation.x+=.38*follow;break
          case 22: wrist.rotation.z+=s*(.43*wind-.52*release);arm.rotation.z+=s*.32*follow;break
          case 23: elbow.rotation.x+=.37*rev+.19*returnArc;wrist.rotation.z+=s*.56*cycle;break
          case 25: arm.rotation.z+=s*.32*follow;elbow.rotation.x-=.22*rev;break
          case 26: wrist.rotation.z+=s*.25*follow;arm.rotation.x+=.32*rev;break
          case 24: arm.rotation.z-=s*.29*rev;arm.rotation.x+=.54*follow;wrist.rotation.y-=s*.31*release;break
        }
      }
    }
  }
  return {set,pose}
}
