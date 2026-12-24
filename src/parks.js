import * as T from 'three'

const {PI,cos,sin,abs,max,min}=Math
const TAU=2*PI,V=T.Vector3
const stream=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)

// The park is a print on the existing bank, including court striping and
// gravel paths. A blast deforms those surfaces on the same grid as the road.
function print(){
  const canvas=document.createElement('canvas'),n=1024
  canvas.width=canvas.height=n
  const c=canvas.getContext('2d',{willReadFrequently:true}),r=stream(715048)
  c.translate(n*.5,n*.5);c.scale(n/76,n/76)
  const rect=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x,z,w,d)}
  const stroke=(color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  const ring=(x,z,r,color,w,a=0,b=TAU)=>{
    c.beginPath();c.arc(x,z,r,a,b)
    if(w)stroke(color,w)
    else {c.fillStyle=color;c.fill()}
  }
  const fade=(x,z,size,color)=>{
    const g=c.createRadialGradient(x,z,0,x,z,size)
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
    rect(x-size,z-size,size*2,size*2,g)
  }
  rect(-38,-38,76,76,'#668349')
  for(let i=-38;i<38;i+=4)rect(i,-38,2,76,'#bdcf7c24')
  for(let i=0;i<130;i++){
    const x=r()*76-38,z=r()*76-38
    fade(x,z,1.8+r()*7,r()<.5?'#b8b35656':'#1e553d76')
  }
  for(let i=0;i<10000;i++)
    rect(r()*76-38,r()*76-38,.05+r()*.38,.04+r()*.16,r()<.5?'#1e4b2d42':'#eec56647')
  c.lineCap=c.lineJoin='round'
  function walk(path,w,col){
    c.beginPath();path()
    stroke('#3a492b59',w+1.25);stroke('#786347',w+.42)
    stroke('#dbc8a3',w+.28);stroke(col,w)
  }
  walk(()=>{
    c.moveTo(-2,-24);c.bezierCurveTo(-12,-19,-10,-6,-22,-9)
    c.bezierCurveTo(-33,-12,-29,-29,-16,-26)
    c.bezierCurveTo(-9,-25,-7,-32,-4,-34)
  },1.64,'#b09a77')
  walk(()=>{
    c.moveTo(-34,17);c.lineTo(-16,21);c.lineTo(-1,15)
    c.moveTo(-22,34);c.lineTo(-20,21)
    c.moveTo(15,0);c.lineTo(15,-7)
    c.moveTo(0,21);c.lineTo(34,21)
    c.moveTo(21,34);c.lineTo(21,0)
  },2.1,'#b09a77')
  walk(()=>c.roundRect(-34,-34,68,68,8),2.52,'#ba966e')
  c.setLineDash([1.2,1.8]);stroke('#ffe2bb95',.12);c.setLineDash([])
  for(const [x,z,r] of [[-20,19,10.6],[21,21,9.3]]){
    ring(x,z,r+.27,'#69573e');ring(x,z,r+.17,'#d7c8a9')
    ring(x,z,r,'#bca682');ring(x,z,r-.6,'#7259427a',.19)
  }
  // Granite promenade and fan-paved plaza.
  for(let i=0;i<2;i++){
    c.rotate(PI*.5)
    walk(()=>{c.moveTo(0,-38);c.lineTo(0,38)},4.12,'#bcb197')
    for(let j=-38;j<=38;j+=.91){
      rect(-2,j,4,.036,'#674c3844')
      for(let k=0;k<4;k++)rect(-2+k,j,.94,.87,'rgba(82,62,47,'+r()*.12+')')
    }
    for(const s of [-1,1])rect(1.63*s-.084,-38,.17,76,'#856955')
  }
  c.rotate(PI)
  ring(0,0,10.8,'#685546')
  ring(0,0,10.65,'#d4c6a9')
  for(let i=0;i<64;i++){
    const a=TAU*i/64
    ring(0,0,8.35,i%8?'#baaa91':'#967960',3.66,a+.002,a+TAU/64-.002)
  }
  for(const radius of [7.4,8.4,9.4,10.12,10.39])ring(0,0,radius,'#786349',.092)
  // Stone edging around the flower beds.
  for(const [x,z,w,d] of beds){
    rect(x-w*.5-.19,z-d*.5-.19,w+.38,d+.38,'#b69c79')
    rect(x-w*.5,z-d*.5,w,d,'#514134')
  }
  // Rubberised two-tone basketball court.
  c.save();c.translate(17,-18)
  rect(-9,-13,18,26,'#d7b783');rect(-8.8,-12.8,17.6,25.6,'#3b7770')
  rect(-7.45,-11.8,14.9,23.6,'#365675')
  const chalk='#eee7d2'
  for(let i=0;i<2;i++){
    c.rotate(PI)
    rect(-2.39,-11.8,4.78,5.63,'#b95d41')
    c.lineWidth=.134;c.strokeStyle=chalk;c.strokeRect(-2.39,-11.8,4.78,5.63)
    ring(0,-6.17,1.88,chalk,.133)
    ring(0,-10.24,6.32,chalk,.123,0,PI)
    for(const x of [-6.32,6.32])rect(x-.061,-11.8,.122,1.56,chalk)
    ring(0,-10.24,1.26,chalk,.099,0,PI)
  }
  c.lineWidth=.15;c.strokeRect(-7.45,-11.8,14.9,23.6)
  rect(-7.47,-.073,14.94,.146,chalk)
  ring(0,0,1.85,chalk,.13)
  c.restore()
  const pixels=c.getImageData(0,0,n,n),bytes=pixels.data
  for(let i=0;i<bytes.length;i+=4){
    const value=(r()-.5)*24
    bytes[i]+=value;bytes[i+1]+=value;bytes[i+2]+=value
  }
  c.putImageData(pixels,0,0)
  const mat=new T.CanvasTexture(canvas)
  mat.colorSpace=T.SRGBColorSpace;mat.anisotropy=4
  return mat
}

export function paintGardens(pavement,soil,parks){
  const map=print()
  for(const mat of [pavement,soil]){
    const before=mat.onBeforeCompile
    mat.onBeforeCompile=(shader,renderer)=>{
      before.call(mat,shader,renderer)
      shader.uniforms.gardens={value:map}
      shader.vertexShader='attribute vec2 gardenCoord; varying vec2 vGarden;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvGarden=gardenCoord;')
      shader.fragmentShader='uniform sampler2D gardens;varying vec2 vGarden;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`#include <map_fragment>
          if (all(lessThan(abs(vGarden-.5),vec2(.5)))) diffuseColor.rgb=texture2D(gardens,vGarden).rgb;`)
      if(mat===soil)shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        if (vRoad.y<-.01 && all(lessThan(abs(vGarden-.5),vec2(.5)))) {
          float p=sin(vRoad.x*2.44+cos(vRoad.z*4.12))+cos(vRoad.z*3.1+vRoad.y*11.);
          float grain=fract(sin(dot(floor(vRoad.xz*32.),vec2(2.07,4.183)))*2431.41);
          float ledge=smoothstep(.04,.71,-vRoad.y+p*.126);
          float strata=sin(vRoad.y*5.+p*1.15);
          vec3 loam=mix(vec3(.076,.044,.022),vec3(.237,.146,.082),.48+.19*p+.094*strata);
          diffuseColor.rgb=mix(diffuseColor.rgb,loam*(.72+grain*.61)*(.48+.62*smoothstep(-3.,-.3,vRoad.y)),ledge);
        }`)
    }
  }
  // Non-park blocks have zero UV. Distributing the six corners separately
  // lets adjacent blocks share a draw without interpolating across a street.
  return (g,x,z,intact,rows=7)=>{
    const pos=g.attributes.position
    const uv=new T.BufferAttribute(new Float32Array(pos.count*2),2)
    for(const p of parks){
      const stride=g.userData.verticesPerTile??6
      const offset=intact?stride*(Math.round((p.x+780)/104)+16*Math.round((p.z-z+(rows-1)*52)/104)):0
      if(intact?Math.sign(z)!==Math.sign(p.z):p.x!==x||p.z!==z)continue
      for(let i=offset;i<(intact?offset+stride:pos.count);i++){
        const dx=pos.getX(i)+x-p.x,dz=pos.getZ(i)+z-p.z
        uv.setXY(i,.5+(p.c*dx-p.s*dz)/76,.5-(p.s*dx+p.c*dz)/76)
      }
    }
    g.setAttribute('gardenCoord',uv)
  }
}

// Twenty-eight trees keep the original generator's object ids and random
// stream. Their new sites flank entrances and leave the court and paths open.
const forest=[
  [-29,-22],[-30,-14],[-25,-6],[-20,-21],[-16,-16],[-16,-30],[-8,-27],[-7,-9],[-6,-15],
  [5,-29],[5,-15],[30,-26],[30,-14],[29,-6],
  [-30,5],[-21,6],[-11,6],[-7,12],[-31,27],[-10,29],[-6,21],
  [5,17],[9,27],[16,30],[27,29],[30,12],[13,7],[30,6]
]
const beds=[
  [5.15,10.4,2.25,8.2],[-5.15,-10.4,2.25,8.2],
  [10.4,5.15,8.2,2.25],[-10.4,-5.15,8.2,2.25],
  [-6,31,5.2,1.4],[6,-31,5.2,1.4],
  [-30,10.6,1.75,7.4],[30,-20,1.75,7.4],
  [13,13.3,9.6,1.92],[29,27.1,5.1,2.07]
]
export function parkPlan(x,z,index){
  const quarter=(index+2)%4
  const c=Math.round(cos(quarter*PI*.5)),s=Math.round(sin(quarter*PI*.5))
  return {x,z,c,s,quarter}
}
export function parkTree(park,i){
  const [u,v]=forest[i],k=(i+park.x*7+park.z*31)*1.391
  return {x:park.x+u*park.c+v*park.s+.49*cos(k),z:park.z+v*park.c-u*park.s+.61*sin(k),
    bloom:i===6||i===15||i===24||i===25}
}

// One shared mesh per level of detail. A hit removes only that object's
// triangle range on this block. Other parks keep using the pristine index.
function model(detail) {
  const pos=[],normal=[],rgb=[],idx=[],list=[]
  const coord=new V(),n=new V(),quat=new T.Quaternion(),m=new T.Matrix4(),rot=new T.Euler(),tint=new T.Color()
  const cube=new T.BoxGeometry(),stone=new T.IcosahedronGeometry(.5,0)
  const pole=new T.CylinderGeometry(.5,.5,1,detail?9:5)
  const pillar=new T.CylinderGeometry(.5,.5,1,detail?32:12)
  const roof=new T.CylinderGeometry(.11,.5,1,8)
  const steel=0x20343c,brass=0xb48043,oak=0x9d5730,slate=0x695a4c,cream=0xe6d6ad
  const rand=stream(1773)
  let solids
  function shape(geo,x,y,z,w,h,d,paint,yaw=0,tilt=0,roll=0,liquid=0){
    const from=pos.length/3,attr=geo.attributes
    // Keep individual supports separate for camera and pilot clearance.
    // Spray and pool water catch no solid-body motion.
    const hull=detail&&(liquid===0||liquid===3)?new T.Box3():null
    m.compose(coord.set(x,y,z),quat.setFromEuler(rot.set(tilt,yaw,roll,'YXZ')),n.set(w,h,d))
    tint.setHex(paint)
    for(let i=0;i<attr.position.count;i++){
      coord.fromBufferAttribute(attr.position,i).applyMatrix4(m)
      if(hull)hull.expandByPoint(coord)
      n.fromBufferAttribute(attr.normal,i);n.set(n.x/w,n.y/h,n.z/d).normalize().applyQuaternion(quat)
      pos.push(coord.x,coord.y,coord.z);normal.push(n.x,n.y,n.z)
      const light=n.y<-.01?.65:1
      rgb.push(light*tint.r,light*tint.g,light*tint.b,liquid)
    }
    if(hull)solids.push(hull)
    if(geo.index)for(const v of geo.index.array)idx.push(from+v)
    else for(let j=0;j<attr.position.count;j++)idx.push(from+j)
  }
  const b=(...a)=>shape(cube,...a)
  const tube=(x,y,z,w,h,color,geo=pole,water=0)=>shape(geo,x,y,z,w,h,w,color,0,0,0,water)
  function member(kind,x,y,z,w,h,d,color,fn){
    const first=idx.length
    solids=[]
    fn()
    const box=new T.Box3(new V(x-w/2,y-h/2,z-d/2),new V(x+w/2,y+h/2,z+d/2))
    for(const hull of solids)box.union(hull)
    list.push({kind,x,y,z,w,h,d,color,first,end:idx.length,box,solids})
  }
  // Travertine coping in independent blocks. A breach empties the pool.
  for(let i=0;i<20;i++){
    const a=TAU*i/20,x=5.61*sin(a),z=5.61*cos(a),col=i%2?0xcbb999:0xdbcab0
    member('rim',x,.36,z,1.05+abs(cos(a)),.72,1.05+abs(sin(a)),col,()=>{
      b(x,.286,z,1.83,.572,.69,col,a)
      if(detail){
        b(x,.085,z,1.91,.17,.97,slate,a)
        b(x,.61,z,1.87,.17,.87,cream,a)
        b(x,.454,z,1.837,.045,.71,brass,a)
      }
    })
  }
  member('pool',0,.19,0,10.64,.38,10.64,0xa9dfe4,()=>{
    tube(0,.19,0,10.76,.38,0x328c9b,pillar,1)
  })
  member('fountain',0,1.95,0,3.8,3.9,3.8,0x627c6d,()=>{
    tube(0,.38,0,3.73,.76,slate,pillar)
    tube(0,1.28,0,1.33,1.62,0x477060,pole)
    for(const [w,y] of [[3.92,1.93],[2.22,3.21]]){
      tube(0,y,0,w,.26,0x558d7d,pillar)
      if(detail){
        tube(0,y-.16,0,w*.74,.19,0x38594b,pillar)
        tube(0,y+.142,0,w+.01,.057,brass,pillar)
      }
    }
    tube(0,2.68,0,.68,1.3,0x507360)
    tube(0,3.58,0,.27,.68,brass)
  })
  member('spray',0,0,0,0,0,0,0xb5e0dc,()=>{
    tube(0,4.52,0,.204,1.69,0xbfe9fc,pole,2)
    if(!detail)return
    for(let j=0;j<16;j++){
      const a=TAU*j/16,c=cos(a),s=sin(a)
      // Thin jets converge on the first tier.
      if(j%2===0)for(let k=0;k<8;k++){
        const f=k/8,g=f+.125,r=4.72-3.66*f,R=4.72-3.66*g
        const y=.38+f*(7.68-5.8*f),Y=.38+g*(7.68-5.8*g)
        const len=Math.hypot(R-r,Y-y)
        shape(cube,(r+R)*s*.5,(y+Y)*.5,(r+R)*c*.5,.087,len+.025,.087,0xa8eafa,
          a,Math.atan2(R-r,Y-y),0,2)
        shape(stone,r*s,y+.03,r*c,.167,.18,.186,0xd4faff,0,0,0,2)
      }
      const r=j%2===0?1.95:1.04
      shape(cube,r*s,r>1.5?1.19:2.55,r*c,.106,1.56,.075,0x8dd6df,a,0,0,2)
      shape(stone,s*.27,5.08+.22*sin(j*6.8),c*.27,.226,.59,.22,0xc0f4fc,0,0,0,2)
    }
  })
  // Court lines are marked on the ground, so craters cut the paint.
  const hoop=new T.TorusGeometry(.24,.027,4,14)
  for(const s of [-1,1]){
    const z=-18+12.02*s
    member('basket',17,1.97,z-.79*s,2.2,3.94,1.96,steel,()=>{
      b(17,1.61,z,.21,3.22,.21,steel)
      b(17,3.21,z-.69*s,.158,.15,1.5,steel)
      b(17,3.52,z-1.44*s,1.89,1.17,.145,0xe8eadf)
      if(detail){
        b(17,.68,z,.36,1.36,.34,0xcc5936)
        for(const y of [3.15,3.65])b(17,y,z-1.53*s,.65,.056,.031,0x912915)
        for(const k of [-.3,.3])b(17+k,3.4,z-1.53*s,.056,.5,.031,0x912915)
        shape(hoop,17,3.08,z-1.78*s,1,1,1,0xe54221,0,PI*.5)
        for(let i=0;i<8;i++){
          const a=i/8*TAU;b(17+.192*sin(a),2.88,z-1.78*s+.192*cos(a),.019,.41,.019,0xeeeecc,a,.19)
        }
      }
    })
    for(let i=-1;i<=1;i++){
      const x=17+i*5.8,z=-18+s*12.82
      member('backstop',x,1.53,z,5.82,3.06,.15,steel,()=>{
        b(x,2.99,z,5.81,.074,.074,steel)
        for(const side of [-1,1])b(x+side*2.85,1.54,z,.083,3.08,.083,steel)
        if(detail){
          for(let k=1;k<24;k++)b(x+(k-12)*.235,1.5,z,.026,2.98,.026,0x495c58)
          for(let k=1;k<8;k++)b(x,k*.36,z,5.68,.026,.026,0x495c58)
        }
      })
    }
  }
  // Cedar pergola, flowering climbers and a row of stone planters.
  for(const s of [-1,1]){
    member('pergola',21+s*3.1,1.8,21,6.2,3.6,6.65,oak,()=>{
      for(const h of [-1,1]){
        const x=21+s*5.37,z=21+h*2.41
        b(x,1.65,z,.362,3.3,.362,oak)
        b(x,.31,z,.86,.62,.86,slate)
        b(21+s*3.1,3.18,z,6.17,.29,.24,oak)
        if(detail){
          b(x,2.78,z,.188,1.21,.167,oak,0,0,-s*.75)
          for(let i=0;i<6;i++)shape(stone,x+.27*cos(i*1.77),i*.51+.64,z+.31*sin(i*1.77),.74,.94,.76,i%3?0x4f792c:0x9b69af,i)
        }
      }
      for(let j=0;j<10;j++){
        const x=21+s*(.31+j*.62)
        b(x,3.45,21,.19,.24,6.6,0xc68749)
        if(detail&&j%3)shape(stone,x,3.57,21+cos(j*1.5)*1.8,1.66,.61,3.77,j%2?0x6a8e3f:0x567838,j*.37)
      }
    })
  }
  // Open-air café, parasols with scalloped piping, tables and stools.
  for(const u of [-1,1])for(const v of [-1,1]){
    const x=-20+u*4.35,z=19+v*4.15,col=u===v?0xce542f:0xf2bc59
    member('cafe',x,1.59,z,5.74,3.18,5.74,col,()=>{
      shape(roof,x,2.72,z,5.8,.89,5.8,col)
      tube(x,1.33,z,.112,2.65,steel)
      tube(x,.79,z,2.23,.155,oak)
      if(!detail)return
      tube(x,.243,z,.49,.5,steel)
      tube(x,3.19,z,.66,.15,cream)
      for(let i=0;i<8;i++){
        const a=TAU*(i+.5)/8
        b(x+2.67*sin(a),2.206,z+2.67*cos(a),2.217,.16,.069,cream,a)
        b(x+1.635*sin(a),2.731,z+1.635*cos(a),.08,.048,2.306,cream,a,.389)
        if(i%2===0)continue
        const X=x+1.614*sin(a),Z=z+1.614*cos(a)
        tube(X,.46,Z,.72,.127,oak)
        tube(X,.197,Z,.17,.41,steel)
      }
    })
  }
  // Benches on curved plaza, paths and in the shade of the pergola.
  function bench(x,z,yaw){
    const s=sin(yaw),c=cos(yaw)
    member('bench',x,.516,z,abs(c)*2.65+abs(s)*.86,1.03,abs(s)*2.65+abs(c)*.86,oak,()=>{
      b(x,.48,z,2.57,.14,.67,oak,yaw)
      b(x+s*.31,.819,z+c*.31,2.57,.416,.086,0xbe7741,yaw,-.115)
      if(!detail)return
      for(const a of [-1,1]){
        b(x+a*c,.245,z-a*s,.096,.49,.58,steel,yaw)
        b(x+s*.353+a*c,.72,z+c*.353-a*s,.075,.648,.085,steel,yaw)
      }
      b(x+s*.31,.799,z+c*.31,2.57,.046,.138,0x673b24,yaw)
    })
  }
  for(const s of [-1,1])for(const h of [-1,1]){
    bench(7*s,7*h,Math.atan2(s,h))
    bench(2.626*s,24*h,PI*.5*s)
    bench(21+s*2.7,21+h*1.62,h>0?0:PI)
  }
  for(const [x,z] of [[-12,-19],[-21,-17],[-25,-28],[-29,-28],[-19,-29],[8,16],[11,25]]){
    member('rock',x,.682,z,3.53,1.52,3.06,0x8a8275,()=>{
      shape(stone,x,.41,z,4.15,2.32,3.1,0x968577,x*.45,.09)
      if(detail)shape(stone,x+1.36,.24,z+.5,1.61,1.45,1.86,0x635f55,z)
    })
  }
  for(const [i,[x,z,w,d]] of beds.entries()){
    member('flowers',x,.453,z,w,.906,d,0x5a892e,()=>{
      b(x,.33,z,w,.615,d,0x496b36)
      b(x,.123,z,w+.27,.25,d+.27,0xaa9575)
      if(!detail)return
      for(let j=0;j<26;j++){
        const X=x+(rand()-.5)*w*.97,Z=z+(rand()-.5)*d*.97
        shape(stone,X,.641+rand()*.16,Z,.744,.44,.725,[0x658032,0x789048,0x405a25][j%3],j)
        shape(stone,X,.914+rand()*.14,Z,.405,.223,.384,[0xffc239,0xec6d64,0xffeee0,0xc38ddb][(i+j%2)%4],j)
      }
    })
  }
  for(const [x,z] of [[3,11],[-3,-11],[11,-3],[-11,3],[3,32],[-3,-32],[32,-3],[-32,3],[13,26],[-23,-24],[-10,19],[27,-26]]){
    member('lantern',x,1.86,z,.69,3.72,.69,steel,()=>{
      b(x,1.64,z,.125,3.28,.125,steel)
      tube(x,3.366,z,.48,.514,0xffde9e,pole,3)
      if(detail){
        tube(x,.29,z,.44,.58,steel)
        tube(x,3.056,z,.61,.151,brass)
        shape(roof,x,3.71,z,.809,.23,.809,steel)
        for(const s of [-1,1])b(x+s*.202,3.336,z,.063,.52,.064,steel)
      }
    })
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  geometry.setAttribute('tint',new T.Float32BufferAttribute(rgb,4))
  geometry.setIndex(idx);geometry.computeBoundingSphere()
  return {list,geometry}
}

function gardenMaterial(){
  const mat=new T.MeshLambertMaterial()
  mat.userData.seconds={value:0}
  mat.onBeforeCompile=shader=>{
    shader.uniforms.seconds=mat.userData.seconds
    shader.vertexShader='attribute vec4 tint;varying vec4 vPigment;varying vec3 vLocal;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vPigment=tint;vLocal=position;`)
    shader.fragmentShader='uniform float seconds;varying vec4 vPigment;varying vec3 vLocal;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=vPigment.rgb;
        if (vPigment.a>.5 && vPigment.a<1.5){
          float r=length(vLocal.xz);
          float drift=sin(seconds*2.7+vLocal.z*4.)+.7*sin(seconds*2.+vLocal.x*8.);
          float foam=pow(max(0.,cos(29.*r-4.9*seconds+drift)),6.);
          diffuseColor.rgb+=vec3(.27,.58,.54)*foam*(.18+.58*smoothstep(3.,4.7,r));
          diffuseColor.rgb*=.5+.47*smoothstep(1.7,2.4,r);
        }`)
      .replace('#include <opaque_fragment>',`
        if(vPigment.a>2.5)outgoingLight+=vec3(.93,.65,.29);
        else if(vPigment.a>1.5)outgoingLight+=vec3(.61,.96,1.)*(.44+.4*sin(24.*vLocal.y+3.*length(vLocal.xz)-seconds*9.));
        #include <opaque_fragment>`)
  }
  return mat
}

export function createGardens(scene,group,parks,objects){
  const high=model(true),low=model(false),mat=gardenMaterial()
  const pieces=high.list,random=stream(39387)
  const sites=parks.map(p=>{
    const root=new T.LOD()
    root.name='Garden '+p.x+' '+p.z
    root.rotation.y=p.quarter*PI*.5;root.position.set(p.x,0,p.z)
    for(const level of [high,low]){
      const mesh=new T.Mesh(level.geometry,mat)
      mesh.castShadow=mesh.receiveShadow=true
      root.addLevel(mesh,level===high?0:170,.12)
    }
    group.add(root)
    return {p,root,dead:new Set(),trunks:[]}
  })
  for(const tree of objects){
    if(!tree.garden)continue
    const site=sites.find(({p})=>abs(p.x-tree.x)<38&&abs(p.z-tree.z)<38),p=site.p
    const dx=tree.x-p.x,dz=tree.z-p.z,x=p.c*dx-p.s*dz,z=p.s*dx+p.c*dz
    const bounds=new T.Box3(new V(x-.17,0,z-.17),new V(x+.17,tree.h*.58,z+.17))
    site.trunks.push({tree,bounds})
  }
  let broken=0,trees=0,nextSoil=0
  const transform=new T.Object3D(),color=new T.Color()
  const chips=new T.InstancedMesh(new T.IcosahedronGeometry(.5,0),new T.MeshLambertMaterial(),352)
  chips.setColorAt(0,color)
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chips.name='Garden fragments';chips.count=0;chips.frustumCulled=false;chips.visible=false
  chips.receiveShadow=true;group.add(chips)
  const loose=[]
  let cursor=0
  function toss(x,y,z,paint,w,h,d,vx,vy,vz,lifetime){
    const piece={x,y,z,paint,w,h,d,vx,vy,vz,yaw:TAU*random(),spin:(random()-.5)*8,age:0,lifetime}
    if(loose.length<chips.instanceMatrix.count)loose.push(piece)
    else loose[cursor++%chips.instanceMatrix.count]=piece
  }
  function fell(obj,origin,dir){
    trees++
    let dx=obj.x-origin.x,dz=obj.z-origin.z
    if(dx*dx+dz*dz<.1){dx=dir?.x||.15;dz=dir?.z||.9}
    const a=Math.atan2(dx,dz)
    for(let i=0;i<11;i++){
      const bark=i<4,angle=a+(random()-.5)*3.2,v=1+random()*5,w=.52+random()*1.32
      toss(obj.x+sin(angle),obj.h*(bark?.13+i*.14:.5+random()*.46),obj.z+cos(angle),
        bark?0x583920:(i%2?0x629443:0x435e2c),bark?obj.h*.33:w,bark?.31:.67*w,bark?.36:.81*w,
        sin(angle)*v,2+random()*3.5,cos(angle)*v,bark?12:5+random()*3)
    }
  }
  function remove(site,i){
    if(site.dead.has(i))return false
    site.dead.add(i)
    for(let k=0;k<2;k++){
      const level=k===0?high:low,m=site.root.levels[k].object
      const {first,end}=level.list[i]
      if(first===end)continue
      if(m.geometry===level.geometry){
        // Share vertex data and bounding volume. Fork the index on first hit.
        const g=new T.BufferGeometry()
        g.attributes=level.geometry.attributes
        g.boundingSphere=level.geometry.boundingSphere
        g.setIndex(level.geometry.index.clone())
        m.geometry=g
      }
      const index=m.geometry.index
      index.array.fill(0,first,end)
      index.needsUpdate=true
    }
    broken++
    return true
  }
  const pool=pieces.findIndex(o=>o.kind==='pool'),spray=pieces.findIndex(o=>o.kind==='spray')
  function shatter(site,i,x,z){
    const o=pieces[i],{p}=site
    if(!remove(site,i))return 0
    if(o.kind==='rim'||o.kind==='pool')remove(site,pool)
    if(o.kind==='rim'||o.kind==='pool'||o.kind==='fountain')remove(site,spray)
    const num=o.kind==='pool'?12:o.kind==='fountain'?20:o.kind==='rim'?4:6
    for(let j=0;j<num;j++){
      const u=o.x+o.w*(random()-.5),v=o.z+o.d*(random()-.5)
      const yaw=Math.atan2(u-x,v-z)+(random()-.5)*1.6+p.quarter*PI*.5
      const speed=1+random()*7,w=.28+random()*.77
      const timber=['pergola','bench','basket','backstop'].includes(o.kind)
      const paint=o.kind==='rim'&&j%2?0x847361:o.color
      toss(p.x+p.c*u+p.s*v,o.y+o.h*(random()-.5),p.z+p.c*v-p.s*u,paint,
        timber?w*2.4:w,timber?.18:.44*w,timber?.23:.77*w,
        speed*sin(yaw),1+random()*6,speed*cos(yaw),o.kind==='pool'?1.1:7+random()*5)
    }
    return 1
  }
  function damage(point,radius){
    if(point.y>radius+4.4||point.y< -radius)return 0
    let count=0
    for(const site of sites){
      const {p}=site,dx=point.x-p.x,dz=point.z-p.z
      if(abs(dx)>radius+37||abs(dz)>radius+37)continue
      const x=p.c*dx-p.s*dz,z=p.s*dx+p.c*dz
      if(abs(dx)<38&&abs(dz)<38&&abs(point.y)<radius&&(radius>=8||point.y<=.08)&&
          mat.userData.seconds.value>=nextSoil){
        nextSoil=mat.userData.seconds.value+.11
        const size=Math.sqrt(radius*radius-point.y*point.y)
        for(let j=0;j<min(28,size*3.8);j++){
          const theta=j*2.4,r=size*(.41+random()*.55)
          const X=point.x+r*cos(theta),Z=point.z+r*sin(theta)
          const y=scene.userData.ground?.(X,Z)??0
          const w=.41+random()*.87,v=2+random()*5
          toss(X,y,Z,j%3===0?0x576a3b:0x755034,w,.47*w,.812*w,
            v*cos(theta),1.2+random()*6,v*sin(theta),6+random()*4)
        }
      }
      for(let i=0;i<pieces.length;i++){
        const o=pieces[i]
        if(o.kind==='spray'||site.dead.has(i))continue
        const a=max(0,abs(o.x-x)-o.w*.5),b=max(0,abs(o.y-point.y)-o.h*.5),c=max(0,abs(o.z-z)-o.d*.5)
        if(a*a+b*b+c*c<=radius*radius)count+=shatter(site,i,x,z)
      }
    }
    return count
  }
  const cast=new T.Ray(),hit=new V(),block=new T.Box3()
  const v0=new V(),v1=new V(),v2=new V(),surface=new V()
  const coords=high.geometry.attributes.position,order=high.geometry.index.array
  const sweep=new T.Box3()
  function ray(origin,dir,maxDist,radius){
    let result=null
    function solid(box,p,id,kind){
      sweep.copy(box).expandByScalar(radius)
      if(!cast.intersectBox(sweep,hit))return
      const distance=hit.distanceTo(cast.origin)
      if(distance>maxDist)return
      surface.set(0,0,0)
      for(const axis of ['y','x','z']){
        if(abs(hit[axis]-sweep.min[axis])<1e-6){surface[axis]=-1;break}
        if(abs(hit[axis]-sweep.max[axis])<1e-6){surface[axis]=1;break}
      }
      if(surface.dot(cast.direction)>=0)return
      const normal=new V(p.c*surface.x+p.s*surface.z,surface.y,p.c*surface.z-p.s*surface.x)
      maxDist=distance
      result={id,point:origin.clone().addScaledVector(dir,distance),normal,distance,garden:kind}
    }
    for(const [k,site] of sites.entries()){
      const {p}=site,dx=origin.x-p.x,dz=origin.z-p.z
      if(abs(dx)>maxDist+37+radius||abs(dz)>maxDist+37+radius)continue
      cast.origin.set(p.c*dx-p.s*dz,origin.y,p.s*dx+p.c*dz)
      cast.direction.set(p.c*dir.x-p.s*dir.z,dir.y,p.s*dir.x+p.c*dir.z)
      block.min.set(-36-radius,-radius,-36-radius);block.max.set(36+radius,8+radius,36+radius)
      if(!cast.intersectsBox(block))continue
      if(radius>0)for(const {tree,bounds} of site.trunks){
        if(!tree.dead)solid(bounds,p,tree.id,'tree')
      }
      for(let i=0;i<pieces.length;i++){
        const o=pieces[i]
        if(o.kind==='spray'||site.dead.has(i))continue
        if(radius>0){
          if(!cast.intersectsBox(sweep.copy(o.box).expandByScalar(radius)))continue
          for(const hull of o.solids)solid(hull,p,-30000-k*pieces.length-i,o.kind)
          continue
        }
        if(!cast.intersectBox(o.box,hit))continue
        // Beams can pass through the open pergola and gaps in a backstop.
        // Only test triangles of the few objects admitted by the broad phase.
        for(let j=o.first;j<o.end;j+=3){
          v0.fromBufferAttribute(coords,order[j]);v1.fromBufferAttribute(coords,order[j+1]);v2.fromBufferAttribute(coords,order[j+2])
          if(!cast.intersectTriangle(v0,v1,v2,true,hit))continue
          const distance=hit.distanceTo(cast.origin)
          if(distance>maxDist)continue
          T.Triangle.getNormal(v0,v1,v2,surface)
          const normal=new V(p.c*surface.x+p.s*surface.z,surface.y,p.c*surface.z-p.s*surface.x)
          maxDist=distance
          result={id:-30000-k*pieces.length-i,point:origin.clone().addScaledVector(dir,distance),normal,distance,garden:o.kind}
        }
      }
    }
    return result
  }
  function update(dt,ground){
    mat.userData.seconds.value+=dt
    if(!loose.length)return
    for(let i=loose.length-1;i>=0;i--){
      const e=loose[i]
      e.age+=dt
      if(e.age>=e.lifetime){
        const end=loose.pop()
        if(i<loose.length)loose[i]=end
        continue
      }
      const fade=min(1,(e.lifetime-e.age)*1.3)
      e.x+=e.vx*dt;e.z+=e.vz*dt
      const floor=ground(e.x,e.z)+e.h*.31*fade
      e.vy-=dt*20;e.y+=e.vy*dt
      if(e.y<=floor){
        e.y=floor;e.vy=e.vy< -2?-e.vy*.31:0
        e.vx*=.52;e.vz*=.52;e.spin*=.48
      }
      e.yaw+=dt*e.spin
    }
    for(let i=0;i<loose.length;i++){
      const e=loose[i],fade=min(1,(e.lifetime-e.age)*1.3)
      transform.position.set(e.x,e.y,e.z)
      transform.rotation.set(.16*e.spin,e.yaw,.27*e.spin)
      transform.scale.set(e.w*fade,e.h*fade,e.d*fade)
      transform.updateMatrix()
      chips.setMatrixAt(i,transform.matrix)
      chips.setColorAt(i,color.setHex(e.paint))
    }
    chips.count=loose.length;chips.visible=chips.count>0
    chips.instanceMatrix.needsUpdate=true
    if(chips.instanceColor)chips.instanceColor.needsUpdate=true
  }
  function reset(){
    for(const site of sites){
      if(!site.dead.size)continue
      site.dead.clear()
      for(let k=0;k<2;k++){
        const index=site.root.levels[k].object.geometry.index
        const original=k===0?high.geometry.index:low.geometry.index
        if(index!==original){index.array.set(original.array);index.needsUpdate=true}
      }
    }
    loose.length=cursor=chips.count=broken=trees=nextSoil=0;chips.visible=false
  }
  return {damage,ray,fell,update,reset,stats:()=>({broken,trees,loose:loose.length,sites:sites.length,props:pieces.length})}
}
