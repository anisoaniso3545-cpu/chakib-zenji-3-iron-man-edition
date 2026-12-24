// Sundial, the waterfront observation wheel. Dimensions in metres. The rotor
// and the swinging components share a local frame, never world coordinates.
import * as T from 'three'

const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4
const {sin,cos,PI,sqrt,abs,min,max}=Math
const n=32, step=PI*2/n, omega=2*PI/112, radius=50.2, axisY=58
const up=new V(0,1,0),zAxis=new V(0,0,1),xAxis=new V(1,0,0),one=new V(1,1,1)
const signs=[-1,1]
const navy=0x143948,ink=0x132339,teal=0x147881,pearl=0xffefcf,blue=0x268ba1,
  cream=0xffdfaf,gold=0xf2a844,alloy=0xb3cbd2,iron=0x375364,red=0xc93b2a,
  heat=0xff9852,lemon=0xffde87,ice=0x77faff,white=0xfff3cf

// Bake the little parts directly into indexed, vertex-coloured geometry.
// A section of truss, a cabin etc. is built once, then instanced around the hub.
function workshop(){
  const cube=new T.BoxGeometry(),bulb=new T.OctahedronGeometry()
  const tubes=new Map(),tints=new Map()
  const at=new V(),scale=new V(),quat=new Q(),m=new M(),p=new V(),normal=new T.Matrix3(),dir=new V()
  function tube(sides,cap){
    const tag=sides*2+Number(cap)
    if(!tubes.has(tag))tubes.set(tag,new T.CylinderGeometry(.5,.5,1,sides,1,!cap))
    return tubes.get(tag)
  }
  return function batch(){
    const pos=[],ix=[],norm=[],col=[]
    function add(g,colour){
      m.compose(at,quat,scale)
      normal.getNormalMatrix(m)
      const a=g.attributes, start=pos.length/3
      if(!tints.has(colour))tints.set(colour,new T.Color(colour))
      const c=tints.get(colour)
      for(let i=0;i<a.position.count;i++){
        p.fromBufferAttribute(a.position,i).applyMatrix4(m)
        pos.push(p.x,p.y,p.z)
        p.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal)
        norm.push(p.x,p.y,p.z)
        col.push(c.r,c.g,c.b)
      }
      if(g.index){
        const index=g.index.array
        for(let i=0;i<index.length;i++)ix.push(start+index[i])
      }else for(let i=0;i<a.position.count;i++)ix.push(start+i)
    }
    function box(x,y,z,w,h,d,c,roll=0,yaw=0,pitch=0){
      at.set(x,y,z);scale.set(w,h,d)
      quat.setFromAxisAngle(zAxis,roll)
      if(yaw)quat.multiply(new Q().setFromAxisAngle(up,yaw))
      if(pitch)quat.multiply(new Q().setFromAxisAngle(xAxis,pitch))
      add(cube,c)
    }
    function rod(a,b,d,c,sides=0,cap=false){
      dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
      const len=dir.length()
      if(len<.00001)return
      at.fromArray(a).addScaledVector(dir,.5)
      quat.setFromUnitVectors(up,dir.divideScalar(len))
      scale.set(d,len,d)
      add(sides?tube(sides,cap):cube,c)
    }
    function jewel(x,y,z,d,c){
      at.set(x,y,z);scale.setScalar(d*.5);quat.identity();add(bulb,c)
    }
    function finish(){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
      g.setAttribute('color',new T.Float32BufferAttribute(col,3))
      g.setIndex(ix)
      g.computeBoundingSphere()
      return g
    }
    return {box,rod,jewel,finish,get count(){return ix.length}}
  }
}
function at(r,a,z){return [cos(a)*r,sin(a)*r,z]}

// Local origins near the centres of mass allow the rim bays to shear away
// independently from the longer spokes if a support is lost.
function rim(b,l,detail){
  const pt=(r,j,z)=>[cos(step*j)*r-47,sin(step*j)*r,z]
  for(const s of signs){
    // Clear the loading path under the front trim. The 50.2 m hinge radius
    // and the rear silhouette stay the same on both levels of detail.
    const z=2.37*s,lip=s>0?51:51.75
    for(const [r,w,c] of [[43.4,.51,pearl],[50.2,.72,teal],[lip,.39,red]]){
      const k=detail?3:1
      for(let i=0;i<k;i++)b.rod(pt(r,i/k-.5,z),pt(r,(i+1)/k-.5,z),w,c)
    }
    for(const j of signs){
      b.rod(pt(43.4,0,z),pt(50.2,j*.5,z),.31,pearl)
      b.rod(pt(43.4,j*.5,z),pt(50.2,0,z),.245,gold)
      if(detail){
        b.rod(pt(50.2,j*.5,z),pt(lip,0,z),.205,cream)
        b.rod(pt(43.4,j*.5,z),pt(lip,j*.5,z),.179,teal)
        b.rod(pt(50.2,j*.5,z),pt(s>0?51.75:51,j*.5,-z),.18,pearl)
      }
      l.rod(pt(lip+.02,0,z+s*.24),pt(lip+.02,j*.5,z+s*.24),.176,lemon)
      l.rod(pt(43.43,j*.5,z+s*.3),pt(50.2,0,z+s*.3),.181,ice)
      if(detail)for(let k=1;k<=3;k++){
        l.jewel(...pt(50.22,j*k/7,z+s*.43),.324,white)
      }
    }
    b.rod(pt(43.4,0,z),pt(lip,0,z),.31,red)
    if(detail){
      b.rod([3.2,0,z],[3.2,0,3.04*s],1.61,navy,10,true)
      b.rod([3.2,0,3.03*s],[3.2,0,3.16*s],1.26,gold,10,true)
      l.rod([3.2,0,3.17*s],[3.2,0,3.23*s],.83,white,8,true)
    }
  }
  b.rod([3.2,0,-2.61],[3.2,0,2.61],.68,alloy,detail?10:4)
  if(detail){
    b.rod(pt(43.4,0,-2.42),pt(43.4,0,2.42),.34,teal)
    for(const s of signs)b.rod(pt(43.4,-.5,s*2.35),pt(43.4,.5,-s*2.35),.14,alloy)
  }
}
function spokes(b,l,detail){
  const pt=(r,j,z)=>[cos(step*j)*r-25,sin(step*j)*r,z]
  for(const s of signs){
    b.rod(pt(4.4,0,s*4.04),pt(43.6,0,s*2.37),detail?.30:.39,pearl,detail?5:0)
    if(detail)b.rod(pt(5,-.35,s*3.92),pt(43.42,.5,-s*2.37),.171,alloy)
    b.rod(pt(9,0,s*3.87),pt(30,-.5,s*3.1),.266,teal)
    b.rod(pt(9,0,s*3.87),pt(30,.5,s*3.1),.266,teal)
    l.rod(pt(9,0,s*4.15),pt(22,0,s*3.66),.23,heat)
    if(detail){
      for(const r of [12,22,30,38]){
        const z=s*(4.24-r*.043)
        b.rod(pt(r,-.5,z),pt(r,.5,z),r===30?.27:.157,r===30?gold:cream)
      }
      for(const side of signs){
        b.rod(pt(30,side*.5,s*3.12),pt(43.42,0,s*2.37),.16,teal)
        l.rod(pt(30,side*.5,s*3.29),pt(35,side*.32,s*3.08),.139,ice)
      }
    }
  }
}
function hub(b,l,detail){
  b.rod([0,0,-6.76],[0,0,6.76],6.9,teal,20)
  for(const s of signs){
    const disc=(from,to,r,c)=>b.rod([0,0,from*s],[0,0,to*s],r,c,detail?40:18,true)
    disc(3.55,4.35,13.05,red)
    disc(5.96,6.66,17.4,gold)
    disc(6.6,6.94,16.68,teal)
    disc(6.92,7.18,14.55,navy)
    disc(7.16,7.48,6.22,gold)
    disc(7.47,7.65,5.50,red)
    for(let i=0;i<16;i+=detail?1:2){
      const a=i*step*2,r=i%2?7.34:10.81
      for(const j of signs){
        const p=at(2.84,a+j*.24,s*7.31),q=at(r,a,s*7.31)
        b.rod(p,q,.535,gold)
        l.rod([p[0],p[1],s*7.62],[q[0],q[1],s*7.62],.285,i%2?heat:lemon)
      }
      if(detail)for(let j=0;j<3;j++)l.jewel(...at(7.88,a+step*2*j/3,s*7.18),.405,white)
    }
    for(let i=0;i<4;i++){
      const a=i*PI/2
      l.rod(at(.15,a,s*7.74),at(2.35,a,s*7.74),.63,white)
      for(const j of signs)l.rod(at(1.02,a+PI*.25*j,s*7.74),at(2.36,a,s*7.74),.31,lemon)
    }
  }
}
const legL=Math.hypot(26,axisY-1.42,12-5.4)
function leg(b,l,detail){
  b.box(0,0,0,1.43,legL,1.68,teal)
  for(const s of signs){
    b.box(.73*s,0,0,.276,legL,2.03,navy)
    b.box(0,0,.85*s,1.35,legL,.16,blue)
    l.box(0,0,.947*s,.24,legL-.4,.054,lemon)
    if(detail){
      b.box(.906*s,0,0,.135,legL,.37,gold)
      if(s===1)for(let i=1;i<=8;i++){
        const y=legL*(i/9-.5)
        b.box(0,y,0,1.97,.41,2.19,gold)
        b.box(0,y-.3,0,1.94,.27,2.15,navy)
      }
    }
  }
}

function pod(b,l,detail,paint){
  // Two-piece yoke hangs off the rotating pin. The enamel band is the only
  // instance-tinted part, so the handrails and panoramic glass stay neutral.
  if(!detail){
    b.box(0,0,0,4.05,2.38,3.05,0x325a76)
    paint.box(0,-.8,0,4.14,.86,3.13,0xffffff)
    paint.box(0,1.08,0,4.15,.28,3.13,0xffffff)
    b.box(0,1.53,0,.4,.86,2.27,navy)
    return
  }
  // The doorway faces the platform. Keep its threshold below the seat pans.
  // Local seat coordinates are used by the passenger rig on the same rotor.
  b.box(0,-1.13,0,3.45,.19,2.58,ink)
  b.box(0,-1.01,0,3.75,.195,2.77,gold)
  b.box(0,-.899,0,3.82,.098,2.94,alloy)
  b.box(0,-.945,1.51,1.8,.12,.19,navy)
  b.box(0,-.88,1.54,1.8,.035,.15,gold)
  paint.box(0,-.643,-1.389,3.81,.42,.15,0xffffff)
  b.box(0,-.396,-1.389,3.86,.089,.2,pearl)
  b.box(0,.01,-1.4,3.87,.057,.091,iron)
  b.box(0,.952,0,3.91,.094,3.013,ink)
  paint.box(0,1.053,0,4.065,.149,3.118,0xffffff)
  b.box(0,1.157,0,3.8,.14,2.881,cream)
  for(const s of signs){
    b.box(0,1.53,1.255*s,.179,.86,.21,iron)
    b.box(0,1.928,1.255*s,.58,.54,.31,gold)
    b.box(0,1.23,s*1.25,2.08,.124,.23,ink)
    l.box(0,1.047,1.565*s,3.77,.066,.059,white)
    for(const j of signs){
      b.rod([0,1.941,1.25*s],[j*.956,1.255,1.25*s],.105,navy)
      b.box(1.87*j,.223,1.409*s,.186,1.401,.174,cream)
      b.box(1.87*j,-.362,1.409*s,.208,.18,.193,gold)
    }
    // Corner rails, enamel cheek panels and bronze handles flanking the door.
    paint.box(1.87*s,-.643,0,.142,.42,2.745,0xffffff)
    b.box(1.878*s,-.395,0,.195,.09,2.80,pearl)
    b.box(1.87*s,.035,0,.078,.073,2.78,alloy)
    b.box(1.871*s,.241,-.26,.108,1.295,.129,iron)
    paint.box(1.401*s,-.643,1.394,1.019,.42,.168,0xffffff)
    b.box(1.394*s,-.395,1.413,1.047,.09,.188,pearl)
    b.box(1.405*s,.014,1.413,.958,.075,.111,alloy)
    b.box(1.409*s,-.648,1.487,.751,.223,.071,navy)
    l.box(1.409*s,-.65,1.532,.598,.103,.044,lemon)
    b.box(.954*s,.206,1.411,.105,1.439,.104,navy)
    b.rod([.954*s,-.22,1.526],[.954*s,.445,1.526],.071,gold,6)
    for(const h of [-.22,.445])b.box(.954*s,h,1.466,.07,.07,.161,pearl)
    // Two individual padded lounge seats with inset backs and arm rests.
    const x=s*.64
    b.box(x,-.676,-.38,.66,.348,.501,iron)
    b.box(x,-.495,-.388,.995,.092,.606,gold)
    b.box(x,-.415,-.38,.966,.13,.586,0x087b84)
    b.box(x,-.085,-.764,.996,.82,.16,navy,0,0,-.1)
    b.box(x,-.058,-.695,.885,.675,.137,0x198b88,0,0,-.1)
    b.box(x,.311,-.774,.806,.176,.185,cream)
    b.box(s*1.146,-.346,-.398,.079,.379,.08,iron)
    b.box(s*1.146,-.159,-.383,.102,.069,.546,gold)
  }
  b.box(0,-.346,-.398,.085,.379,.08,iron)
  b.box(0,-.159,-.383,.122,.069,.546,gold)
}

function terminal(b,l,detail){
  // Raised loading deck at +4.2 with open stair access from the midway.
  b.box(0,1.97,0,27.56,3.94,7.88,teal)
  b.box(0,3.92,0,28,.55,8.05,navy)
  b.box(0,4.139,0,28,.12,8.13,alloy)
  b.box(0,3.59,0,28,.18,8,gold)
  for(const s of signs){
    for(const j of signs){
      b.box(26*s,.59,12*j,5.9,1.18,5.5,0xa0a5a3)
      b.box(26*s,1.17,12*j,4.88,.45,4.54,navy)
      b.box(26*s,1.53,12*j,3.9,.45,3.63,gold)
      b.box(26*s,1.92,12*j,3.18,.54,3.28,teal)
      if(detail)for(const edge of signs){
        b.box(26*s+1.85*edge,1.51,12*j,.415,.24,3.97,iron)
        for(let i=-1;i<=1;i++)b.jewel(26*s+1.85*edge,1.675,12*j+1.42*i,.32,alloy)
      }
    }
    b.box(5.68*s,5.32,4,.558,6.54,.56,navy)
    b.box(5.68*s,5.61,4.292,.218,5.75,.084,gold)
    l.box(5.68*s,5.79,4.342,.087,4.86,.054,lemon)
    for(let i=0;i<3;i++){
      const x=s*(7.01+i*2.52)
      b.box(x,2.146,3.971,2.261,2.47,.112,navy)
      b.box(x,2.438,4.061,1.975,1.539,.082,0x466176)
      b.box(x,1.557,4.141,2.16,.135,.441,gold)
      l.box(x,3.167,4.122,1.959,.089,.058,lemon)
      if(detail){
        b.box(x,2.459,4.139,.076,1.41,.039,iron)
        b.box(x,2.905,4.147,1.95,.072,.062,alloy)
      }
    }
    b.box(9.8*s,3.437,4.41,8,.154,.82,red)
    b.box(9.8*s,3.365,4.814,8,.096,.078,cream)
    if(detail){
      // Alternating enamel slats over the ticket windows, with brass nosings.
      for(let i=0;i<16;i++){
        const x=s*(6.05+i*.5),colour=i%2?cream:red
        b.box(x,3.349,4.963,.493,.215,.302,colour)
        b.box(x,3.524,4.473,.491,.054,.941,colour)
      }
      for(let i=0;i<3;i++){
        const x=s*(7.01+i*2.52)
        b.box(x,.956,4.049,2.073,.85,.155,iron)
        b.box(x,.97,4.14,1.937,.698,.064,teal)
        b.box(x,1.666,4.161,.492,.173,.155,ink)
        b.box(x,1.847,4.137,.615,.054,.103,gold)
        b.box(x,2.819,4.16,.975,.262,.064,navy)
        l.box(x,2.82,4.21,.747,.098,.046,white)
      }
      b.box(9.8*s,.269,4.049,8.11,.326,.168,navy)
      for(let i=0;i<4;i++)b.box(s*(5.782+i*2.527),1.811,4.108,.134,2.97,.146,gold)
    }
    // Decorative flanking wings on the marquee.
    for(let i=0;i<3;i++){
      const w=4.7-i*.87,x=(7.012+w/2)*s,y=8.762-i*.428
      b.box(x,y,4.041,w,.41,.517,teal)
      l.box(x,y,4.307,w-.12,.135,.051,i===1?lemon:ice)
    }
  }
  b.box(0,8.37,4.035,14.61,1.953,.565,navy)
  b.box(0,8.388,4.314,14.13,1.756,.132,red)
  b.box(0,8.391,4.393,13.66,1.536,.151,navy)
  for(const s of signs){
    b.box(0,8.392+.923*s,4.351,14.74,.116,.147,gold)
    l.box(0,8.392+.797*s,4.485,13.93,.085,.064,lemon)
  }
  // Stroke lettering on the entrance fascia stays legible at pedestrian height.
  const glyphs=[
    [1,1,.19,1,0,.82,0,.65,.16,.5,.84,.5,1,.35,1,.16,.82,0,0,0],
    [0,1,0,.21,.23,0,.77,0,1,.21,1,1],
    [0,0,0,1,1,0,1,1],
    [0,0,0,1,.68,1,1,.731,1,.269,.68,0,0,0],
    [.5,0,.5,1],
    [0,0,.5,1,1,0],
    [0,1,0,0,1,0]
  ]
  if(detail){
    glyphs.forEach((g,i)=>{
      const x=(i-3)*1.69-.553+(i===4?0:i<4?.117:-.117)
      for(let j=2;j<g.length;j+=2){
        l.rod([x+g[j-2]*1.106,7.878+g[j-1]*1.033,4.581],[x+g[j]*1.106,7.878+g[j+1]*1.033,4.581],.177,white)
      }
    })
    l.box(3.263,8.266,4.58,.71,.152,.158,white)
    for(const s of signs)for(let i=0;i<34;i++)l.jewel(-6.919+.42*i,8.39+s*.989,4.481,.127,white)
  }
  // Boarding bridge. At the bottom the cabin has 42 cm of vertical
  // clearance over the main deck. The raised edge ends just outside its path.
  const pitch=Math.atan(.48/2),run=Math.hypot(.48,2)
  b.box(0,4.44-.093*cos(pitch),3-.093*sin(pitch),8.8,.186,run,0x819ca4,0,0,pitch)
  b.box(0,4.44,1.818,8.8,.48,.394,navy)
  b.box(0,4.674,1.79,8.79,.019,.283,gold)
  if(detail){
    for(const s of signs){
      b.box(4.21*s,4.452,3,.134,.023,run,gold,0,0,pitch)
      b.box(.108*s,4.452,3,.071,.02,run,pearl,0,0,pitch)
      for(let j=0;j<6;j++){
        const z=2.25+j*.295,y=4.68-(z-2)*.24
        b.box(2.2*s,y+.009,z,3.71,.016,.047,iron,0,0,pitch)
      }
      b.rod([4.304*s,5.286,4.003],[4.304*s,5.764,2.0],.097,gold)
      for(const z of [2,3,4])b.box(4.304*s,4.741+(4-z)*.24,z,.095,1.109,.095,navy)
      l.box(2.19*s,4.698,1.844,3.408,.024,.071,lemon)
    }
  }
  // A 1:3 flight with intermediate steps, nosings and inset bronze rails.
  for(let i=0;i<(detail?24:6);i++){
    const count=detail?24:6,h=4.2*(1-i/count),z=4+(i+.5)*13/count
    b.box(0,.5*h,z,10,h,13/count+.004,i%2?0xa9aea9:0xb1b5b2)
    if(detail)b.box(0,h-.065,z+6.5/count,9.997,.059,.034,0xe6be71)
  }
  for(const s of signs){
    for(const x of [4.78*s,.13*s]){
      for(let i=0;i<=(detail?8:2);i++){
        const u=i/(detail?8:2)
        b.box(x,4.2*(1-u)+.55,4+12.987*u,.104,1.1,.104,navy)
      }
      b.rod([x,5.31,4],[x,1.123,17],.126,gold)
      if(detail)b.rod([x,4.857,4],[x,.671,17],.073,teal)
    }
    if(detail)for(const j of signs){
      const x0=s*(j>0?5.8:0),x1=13.79*s
      for(let i=0;i<=12;i++)b.box(x0+(x1-x0)*i/12,4.738,3.85*j,.089,1.09,.089,navy)
      for(const h of [4.815,5.261])b.rod([x0,h,j*3.851],[x1,h,j*3.851],.099,h>5?gold:teal)
    }
  }
}

export function makeWheel(group){
  const root=new T.Group()
  root.name='Sundial'
  group.add(root)
  const metal=new T.MeshStandardMaterial({roughness:.425,metalness:.32,vertexColors:true})
  const lights=new T.MeshBasicMaterial({vertexColors:true})
  const make=workshop()
  const nearLayer=new T.Group(),farLayer=new T.Group()
  nearLayer.name='Sundial midway';farLayer.name='Sundial skyline'
  root.add(nearLayer,farLayer)
  const capsuleColours=[0xde4334,0x24adae,0xffac27,0xd95134,0x347baa,0xf7ba4f,0x21a89a,0xff6d33]
  const shards=[]
  // All LOD variants of a component share one instance matrix stream.
  function part(label,build,num,tint=false){
    const sections=[]
    let matrices=null,glow=null
    const bound=new T.Sphere(new V(0,axisY,0),86)
    for(const detail of [true,false]){
      const b=make(),l=make(),paint=tint?make():null
      build(b,l,detail,paint)
      const add=(a,mat,role)=>{
        if(!a?.count)return
        const mesh=new T.InstancedMesh(a.finish(),mat,num)
        mesh.name=label+role
        mesh.receiveShadow=mat===metal
        mesh.castShadow=detail&&mat===metal&&(build===terminal||build===leg||build===hub)
        if(detail)sections.push(mesh.geometry.attributes.position.array)
        mesh.boundingSphere=bound
        if(matrices)mesh.instanceMatrix=matrices
        else matrices=mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        if(a===paint)for(let i=0;i<num;i++)mesh.setColorAt(i,new T.Color(capsuleColours[i%capsuleColours.length]))
        if(a===l&&num===n){
          if(!glow){
            for(let i=0;i<num;i++)mesh.setColorAt(i,new T.Color(1,1,1))
            glow=mesh.instanceColor.setUsage(T.DynamicDrawUsage)
          }else mesh.instanceColor=glow
        }
        ;(detail?nearLayer:farLayer).add(mesh)
      }
      add(b,metal,' frame')
      if(detail||build!==terminal&&build!==leg)add(l,lights,' bulbs')
      add(paint,metal,' enamel')
    }
    const a={matrices,glow,sections}
    shards.push(a)
    return a
  }
  const deck=part('Station',terminal,1),legs=part('Leg',leg,4),sun=part('Medallion',hub,1)
  const rays=part('Truss',spokes,n),ring=part('Rim',rim,n),pods=part('Cabin',pod,n,true)
  const cabins=Array.from({length:n},()=>new V())
  const m=new M(),q=new Q(),p=new V(),colour=new T.Color()
  function set(part,index){
    m.compose(p,q,one).toArray(part.matrices.array,16*index)
  }
  const feet=[]
  for(const s of signs)for(const j of signs)feet.push([26*s,1.42,12*j])
  function supports(t){
    for(let i=0;i<4;i++){
      const [x,y,z]=feet[i],age=max(0,t-i*.08)
      const a=age?min(1,age*age*.19):0
      const d=Math.hypot(x,6.6)
      const tilt=(1-a)*Math.atan2(d,axisY-y)+a*PI*.5
      const side=(1-a)*Math.atan2(6.6,26)-a*.048
      const dx=-Math.sign(x)*sin(tilt)*cos(side)
      const dz=-Math.sign(z)*sin(tilt)*sin(side)
      p.set(dx,cos(tilt),dz)
      q.setFromUnitVectors(up,p)
      p.multiplyScalar(.5*legL)
      p.x+=x;p.y+=y-.383*a;p.z+=z
      set(legs,i)
    }
    legs.matrices.needsUpdate=true
  }
  // Start each rigid part in its exact current pose. A sheared rim coasts a
  // little further along its tangent while the detached cars fall vertically.
  const breaks=[]
  function loosen(part,i,x,z,to,delay){
    m.fromArray(part.matrices.array,16*i)
    const start=new V(),from=new Q(),s=new V()
    m.decompose(start,from,s)
    // A counterweight and axle do not rest at the same height as a flat
    // truss. Project the vertices once along the final gravity vector.
    const e=m.makeRotationFromQuaternion(to).elements
    let floor=0
    for(const a of part.sections){
      for(let j=0;j<a.length;j+=3)floor=max(floor,-e[1]*a[j]-e[5]*a[j+1]-e[9]*a[j+2])
    }
    const travel=sqrt(2*max(.01,start.y-floor)/9.81)
    breaks.push({part,i,start,from,to,x,z,delay,floor,travel})
  }
  function fall(t){
    if(state==='falling')supports(t-supportStart)
    for(const a of breaks){
      if(t<a.delay)continue
      const f=max(0,t-a.delay),u=min(1,f/a.travel),blend=u*u*(3-2*u)
      const past=f-a.travel
      // Ballistic impact and rebound. Each hit retains just 14% of normal speed.
      const hop=.14*a.travel,after=max(0,past-hop*2)
      const h=past<0?a.start.y-4.905*f*f:
        a.floor+4.905*(max(0,past*(2*hop-past))+max(0,after*(.28*hop-after)))
      const slide=1-(1-u)*(1-u)
      q.slerpQuaternions(a.from,a.to,blend)
      p.set(a.start.x+(a.x-a.start.x)*slide,h,a.start.z+(a.z-a.start.z)*slide)
      set(a.part,a.i)
      if(a.part===pods)cabins[a.i].copy(p)
    }
    if(state==='falling'&&t-supportStart>=6.8)state='down' 
  }
  let time=0,spin=0,age=0,state='intact',lastNear=true,lastNight=0
  const missing=new Set(),wear=new Map()
  let supportStart=0
  function shed(i){
      if(missing.has(i))return
      missing.add(i)
      const a=i*step+spin
      // Slightly different impulses at each joint keep a section and its car
      // close together without leaving a row of perfectly spaced wrecks.
      const s=cos(a)>0?1:-1
      const noise=sin(23.769*i+2.01),wave=cos(17.37*i+1.97)
      const rotation=(s<0?PI:0)
      const tilt=noise*.202, lane=sin(a)>0?-1:1
      const target=(z,y,x)=>new Q().setFromEuler(new T.Euler(x,y,z,'YXZ'))
      const base=47*cos(a)
      loosen(rays,i,s*(17+9*abs(cos(a))),lane*(9+3.1*noise),
        target(rotation+.052*wave,tilt,.25*noise),.194+.135*noise)
      loosen(ring,i,base+noise*2.7,lane*(9+4.1*noise),
        target(a+noise*.63,tilt,PI*.5+.147*wave),.196+wave*.167)
      const edge=abs(base)<9&&lane>0?19.1:14+4.2*wave
      loosen(pods,i,base+noise*4.77,lane*edge,
        target(.26*noise,2.4*wave,lane*(i%3?PI*.5+.17*wave:.18*wave)),.25+.21*noise)
      for(let j=breaks.length-3;j<breaks.length;j++)breaks[j].delay+=age
  }
  function sector(x,y){
    return (n*2+Math.round((Math.atan2(y-axisY,x)-spin)/step))%n
  }
  function damage(hit,r){
    if(state==='falling'||state==='down')return false
    const {x,y}=hit,rad=Math.hypot(x,y-axisY)
    const core=rad<12||rad<44&&y<axisY
    const i=core?-1:sector(x,y),load=(wear.get(i)||0)+r*r
    wear.set(i,load)
    if(load<(core?215:54))return false
    if(core)return collapse()
    state='partial'
    for(let j=-Math.min(3,Math.floor(r/9));j<=Math.min(3,Math.floor(r/9));j++)shed((i+j+n)%n)
    if(missing.size>=18)collapse()
    return true
  }
  function collapse(){
    if(state==='falling'||state==='down')return false
    state='falling';supportStart=age
    for(let i=0;i<n;i++)shed(i)
    loosen(sun,0,-1,-9,new Q().setFromAxisAngle(xAxis,1.546),age+.21)
    return true
  }
  function rotor(){
    for(let i=0;i<n;i++){
      const a=step*i+spin,x=cos(a),y=sin(a)
      q.setFromAxisAngle(zAxis,a)
      p.set(25*x,axisY+25*y,0);set(rays,i)
      p.set(47*x,axisY+47*y,0);set(ring,i)
      p.set(radius*x,axisY+radius*y-1.96,0)
      q.identity();set(pods,i)
      cabins[i].copy(p)
    }
  }
  function illumination(night){
    const powered=state==='intact'?1:max(0,1-age*1.3)
    lights.color.setScalar(.135+powered*(.78+1.37*night))
    const b=.14+.46*night
    for(let i=0;i<n;i++){
      const a=i*step
      const wave=(.5+.5*cos(a*4-time*1.15))**2
      const pulse=(.5+.5*cos(a*8+time*1.51))**3
      colour.setRGB(1-b*wave*.71,1-b*.46+b*wave*.77,1-b+b*wave)
      ring.glow.setXYZ(i,colour.r,colour.g,colour.b)
      rays.glow.setXYZ(i,1-b+b*pulse,1-b+b*pulse,1-b+b*pulse)
    }
    ring.glow.needsUpdate=true;rays.glow.needsUpdate=true
  }
  function update(dt,night=0,near=true){
    lastNear=!!near;lastNight=night
    nearLayer.visible=lastNear;farLayer.visible=!lastNear
    if(state==='down')return
    time+=dt
    if(state==='falling'||state==='partial'){
      age+=dt;fall(age)
      sun.matrices.needsUpdate=true
    }else{
      spin=(time*omega)%(2*PI)
      rotor()
    }
    rays.matrices.needsUpdate=true;ring.matrices.needsUpdate=true;pods.matrices.needsUpdate=true
    illumination(night)
  }
  function reset(){
    time=age=spin=0;state='intact'
    breaks.length=0;wear.clear();missing.clear();supportStart=0
    q.identity();p.set(0,0,0);set(deck,0)
    p.set(0,axisY,0);set(sun,0)
    supports(0)
    for(const a of shards)a.matrices.needsUpdate=true
    update(0,lastNight,lastNear)
  }
  reset()
  return {update,collapse,damage,sector,missing,reset,cabins,get time(){return time},get state(){return state}}
}
