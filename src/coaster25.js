import * as T from 'three'

// Riptide. The banked, closed circuit is parameterized by distance. Sampling
// one timetable for both trains keeps the consist together even on the lift.
const {sin,cos,PI,abs,sqrt,min,max}=Math, TAU=PI*2
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=v(0,1,0),Z=v(0,0,1)
const wrap=(x,n)=>x-n*Math.floor(x/n)
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const at=(p,dx=0,dy=0,dz=0)=>v(p.x+dx,p.y+dy,p.z+dz)
const offset=(f,x,y,z=0)=>f.p.clone().addScaledVector(f.r,x).addScaledVector(f.u,y).addScaledVector(f.d,z)
function circuit(){
  const path=[
    [8,4,57,0],[-10,4,57,0],[-25,4,57,0],[-43,5,55,9],[-58,8,47,19],[-65,12,34,11],
    [-65,18,19,0],[-65,28,-1,0],[-65,38,-21,0],[-61,45,-36,8],[-53,50,-47,10],
    [-41,53,-53,5],[-29,50.2,-55,0],[-18,40,-55,0],[-5,21,-55,0],[6,10.5,-54,9],
    [20,6,-52,33],[37,8.2,-51,53],[51,15,-48,59],[63,22,-39,64],[66,25,-26,61],
    [61,23,-14,59],[51,17,-8,53],[38,10,-8,21],[25,6.6,-12,-12]
  ]
  // A splayed loop separates the entry and exit paths. The axis projected
  // into the normal plane stays continuous across both vertical tangents.
  const loopA=path.length
  for(let i=0;i<=28;i++){
    const t=i/28,a=t*TAU
    path.push([13-26*t-14.9*sin(a),5.8+15.95*(1-cos(a)),-14+15.6*t,0])
  }
  const loopB=path.length-1
  path.push([-24,8.9,3,-26],[-35,17,7,-54],[-41,24,16,-61],[-38,27,26,-55],
    [-29,23,32,-40],[-17,15,32,-18],[-3,7,28,2],[9,5,24,9],[22,7,19,14],
    [35,14,15,36],[50,19,17,54],[62,21,26,60],[64,17,39,55],[56,10,51,43],
    [44,5.9,56,17],[32,4,57,0],[20,4,57,0])
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>v(x,y,z)),true)
  const n=path.length*32
  const samples=[],dist=[0],clock=[0]
  for(let i=0;i<=n;i++){
    const j=i/32,s=j%1,a=Math.floor(j)%path.length,b=(a+1)%path.length
    const p=curve.getPoint(i/n)
    if(i)dist[i]=dist[i-1]+p.distanceTo(samples[i-1].p)
    samples.push({p,bank:(path[a][3]+(path[b][3]-path[a][3])*s)*PI/180})
  }
  const length=dist[n]
  for(let i=0;i<=n;i++){
    const f=samples[i]
    const d=samples[(i+1)%n].p.clone().sub(samples[(n+i-1)%n].p).normalize()
    const projected=Z.clone().negate().addScaledVector(d,d.z).normalize()
    const w=smooth(min(i/32-loopA+1,loopB+1-i/32))
    f.d=d;f.r=d.clone().cross(Y).normalize().lerp(projected,w).normalize().applyAxisAngle(d,f.bank)
    f.u=f.r.clone().cross(d).normalize()
    const h=f.p.y
    const released=smooth((i/32-10.7)/2.05)
    const brake=smooth((i/32-(path.length-7))/4.52)
    const roll=sqrt(max(0,2*9.81*(55.5-h-.023*max(0,dist[i]-dist[12*32]))))
    f.speed=(1-released* (1-brake))*6.2 + released*(1-brake)*roll
    if(i)clock[i]=clock[i-1]+2*(dist[i]-dist[i-1])/(f.speed+samples[i-1].speed)
  }
  const duration=clock[n]
  function index(a,x){
    let lo=0,hi=n
    while(hi-lo>1){
      const m=(lo+hi)>>1
      if(a[m]<=x)lo=m
      else hi=m
    }
    return lo
  }
  function travel(t){
    t=wrap(t,duration)
    const i=index(clock,t)
    return dist[i]+(dist[i+1]-dist[i])*(t-clock[i])/(clock[i+1]-clock[i])
  }
  function frame(s,f={p:v(),d:v(),r:v(),u:v()}){
    s=wrap(s,length)
    const i=index(dist,s),t=(s-dist[i])/(dist[i+1]-dist[i]),a=samples[i],b=samples[i+1]
    f.p.lerpVectors(a.p,b.p,t)
    f.d.lerpVectors(a.d,b.d,t).normalize()
    f.r.lerpVectors(a.r,b.r,t).normalize()
    f.u.crossVectors(f.r,f.d).normalize();f.r.crossVectors(f.d,f.u)
    f.loop=i>=32*loopA&&i<32*loopB
    f.lift=i>6*32&&i<11*32
    return f
  }
  return {length,duration,frame,travel,loopStart:dist[loopA*32],loopEnd:dist[loopB*32]}
}

// Bake all like finishes into indexed batches. A set of contiguous vertex
// ranges preserves rigid joints for demolition without per-beam scene nodes.
const X=v(1), hot=0xff4c27, coral=0xb02118, sun=0xffb52b, zinc=0xfcebd1, mint=0x5bcfc4,
  teal=0x156578, navy=0x102e45, rubber=0x162330, steel=0x9ab3bc, concrete=0xa7a29a
const paint=new Map()
function batch(){
  let pos=[],normal=[],rgb=[],idx=[]
  const pt=v(),n=v(),a=v(),b=v(),c=v()
  function vertex(p,n,col){
    let tint=paint.get(col)
    if(!tint){tint=new T.Color(col);paint.set(col,tint)}
    pos.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);rgb.push(tint.r,tint.g,tint.b)
  }
  function face(p,u,w,col){
    const j=pos.length/3
    n.crossVectors(u,w).normalize()
    vertex(pt.copy(p).sub(u).sub(w),n,col)
    vertex(pt.addScaledVector(u,2),n,col)
    vertex(pt.addScaledVector(w,2),n,col)
    vertex(pt.addScaledVector(u,-2),n,col)
    idx.push(j,j+1,j+2,j,j+2,j+3)
  }
  const f=v()
  function box(p,width,height,depth,col,right=X,up=Y,back=Z){
    a.copy(right).multiplyScalar(width/2);b.copy(up).multiplyScalar(height/2);c.copy(back).multiplyScalar(depth/2)
    face(f.copy(p).add(c),a,b,col);face(f.copy(p).sub(c),b,a,col)
    face(f.copy(p).add(a),b,c,col);face(f.copy(p).sub(a),c,b,col)
    face(f.copy(p).add(b),c,a,col);face(f.copy(p).sub(b),a,c,col)
  }
  const side=v(),up=v(),axis=v(),p=v()
  function beam(A,B,width,col,height=width){
    axis.subVectors(B,A)
    const length=axis.length()
    if(length<.0001)return
    axis.multiplyScalar(1/length)
    side.crossVectors(abs(axis.y)>.97?Z:Y,axis).normalize();up.crossVectors(axis,side)
    box(p.lerpVectors(A,B,.5),width,height,length+min(width,height)*.36,col,side,up,axis)
  }
  function panel(A,B,C,D,col){
    const j=pos.length/3
    n.crossVectors(a.subVectors(B,A),b.subVectors(D,A)).normalize()
    vertex(A,n,col);vertex(B,n,col);vertex(C,n,col);vertex(D,n,col)
    idx.push(j,j+1,j+2,j,j+2,j+3)
  }
  function tube(frames,x,y,radius,col,sides){
    const j=pos.length/3
    for(let i=0;i<frames.length;i++){
      const frame=frames[i],center=offset(frame,x,y)
      for(let k=0;k<sides;k++){
        const angle=TAU*(k+.5)/sides
        n.copy(frame.r).multiplyScalar(cos(angle)).addScaledVector(frame.u,sin(angle))
        vertex(pt.copy(center).addScaledVector(n,radius),n,col)
        if(i){
          const h=j+(i-1)*sides,q=h+k,w=h+(k+1)%sides
          idx.push(q,q+sides,w+sides,q,w+sides,w)
        }
      }
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(idx);g.computeBoundingSphere()
    pos=normal=rgb=idx=null
    return g
  }
  return {box,beam,panel,tube,finish,count:()=>pos.length/3}
}

function coach(){
  const cart=batch()
  const b=(x,y,z,w,h,d,c)=>cart.box(v(x,y,z),w,h,d,c)
  // Local -Z points down the track. Under-rail guide blocks, scalloped nose,
  // two padded bucket seats and individual lap bars.
  b(0,.29,0,1.9,.26,2.44,navy)
  b(0,.57,0,2.15,.42,2.61,sun)
  b(0,.81,.19,1.97,.16,1.93,navy)
  // Swept hood panels and a contrasting center stripe read from the POV seat.
  const contour=[[-1.385,.615,.83],[-1.312,.95,.975],[-1.176,1.161,1.046],
    [-.943,1.295,1.079],[-.784,1.27,1.064],[-.756,.784,1.039]]
  for(let i=1;i<contour.length;i++){
    const [z,y,w]=contour[i-1],[Z,Y,W]=contour[i]
    const rim=[-1,-.84,-.318,-.246,.246,.318,.84,1]
    for(let k=1;k<rim.length;k++){
      const left=rim[k-1],right=rim[k]
      cart.panel(v(w*left,y,z),v(W*left,Y,Z),v(W*right,Y,Z),v(w*right,y,z),
        [coral,hot,zinc,sun,zinc,hot,coral][k-1])
    }
    for(const s of [-1,1]){
      const a=v(s*w,.66,z),b=v(s*w,y,z),c=v(s*W,Y,Z),d=v(s*W,.66,Z)
      if(s>0)cart.panel(a,b,c,d,coral)
      else cart.panel(a,d,c,b,coral)
    }
  }
  b(0,1.133,-.747,.84,.186,.043,navy)
  b(0,.438,-1.294,1.633,.107,.099,steel)
  b(0,.47,-1.35,.67,.129,.062,navy)
  b(0,.39,1.32,.37,.14,.41,steel)
  for(const s of [-1,1]){
    b(s*1.028,.938,.145,.154,.47,2.09,hot)
    b(s*1.019,1.175,.04,.205,.081,1.77,zinc)
    b(s*.681,.702,-1.395,.365,.122,.058,mint)
    b(s*.369,1.128,-.721,.043,.088,.022,0xd4eec2)
    b(s*.41,1.223,-.604,.691,.104,.062,steel)
    b(s*.41,1.223,-.582,.41,.122,.074,rubber)
    for(const u of [-1,1])b(s*.41+u*.318,1.223,-.673,.044,.062,.157,steel)
    b(s*.777,1.414,.616,.176,.577,.298,teal)
    b(s*1.113,.78,-.108,.036,.097,1.91,zinc)
    b(s*.48,1.002,.385,.817,.22,.85,rubber)
    b(s*.48,1.385,.78,.797,.976,.25,navy)
    b(s*.48,1.778,.69,.527,.47,.248,teal)
    b(s*.48,1.19,-.003,.732,.112,.129,zinc)
    b(s*.48,.86,-.138,.118,.637,.123,steel)
    for(const z of [-.9,.9]){
      b(s*.87,.17,z,.279,.255,.458,rubber)
      b(s*1.067,-.007,z,.143,.51,.306,steel)
      b(s*.944,-.24,z,.258,.058,.237,navy)
    }
  }
  return cart.finish()
}

function depot(solid,detail,light,part){
  const b=(x,y,z,w,h,d,c)=>solid.box(v(x,y,z),w,h,d,c)
  const trim=(x,y,z,w,h,d,c)=>detail.box(v(x,y,z),w,h,d,c)
  const glow=(x,y,z,w,h,d,c)=>light.box(v(x,y,z),w,h,d,c)
  b(0,1.26,57,38,2.52,10.06,navy)
  b(0,2.71,57,39,.415,10.61,teal)
  for(const s of [-1,1]){
    for(let j=0;j<8;j++){
      const px=s*(4.8+.51*j)
      trim(px,1.38,62.087,.31,2.15,.079,j%2?teal:0x124359)
      trim(s*(14.1+.61*j),1.393,62.07,.514,2.164,.106,j%2?0x14586c:teal)
    }
    trim(s*16.288,.237,62.133,5.434,.209,.204,sun)
    glow(s*16.113,2.283,62.165,4.78,.075,.097,0xff7846)
    for(const x of [6.8,15.2,17.4]){
      trim(x*s,1.544,62.213,.456,.41,.26,navy)
      glow(x*s,1.553,62.354,.3,.245,.066,0xffc153)
    }
  }
  part('platform')
  for(const s of [-1,1]){
    b(0,3.54,57+s*3.32,38,1.14,3.62,mint)
    b(0,4.369,57+s*3.366,39,.643,3.865,zinc)
    trim(0,4.68,57+s*1.72,39,.033,.405,sun)
    for(let j=0;j<36;j++){
      trim(-19+j*1.08,4.692,57+s*3.59,.024,.016,3.184,steel)
      trim(-19+j*1.08,4.708,57+s*1.72,.389,.034,.213,navy)
      glow(-19+j*1.08,4.422,57+s*5.331,.414,.082,.043,0xffcb70)
    }
    b(0,8.35,57+2.75*s,40,.28,5.51,hot)
    b(0,8.07,57+5.366*s,40,.5,.317,coral)
    glow(0,8.156,57+5.544*s,39.46,.08,.048,0xffcb70)
    for(let i=-18;i<=18;i+=6){
      b(i,6.45,57+s*4.29,.237,3.842,.237,teal)
      trim(i,5.2,57+s*4.29,.31,.945,.31,navy)
      for(const q of [-1,1])detail.beam(v(i,6.86,57+s*4.29),v(i+1.29*q,8.21,57+s*4.29),.175,zinc)
    }
    for(let x=-19;x<=19;x+=1){
      if(s>0&&abs(abs(x)-11)<2.21)continue
      trim(x,5.24,57+s*5.07,.062,1.12,.062,teal)
      if(s>0&&abs(abs(x)-11)<3.05)continue
      if(x<19)for(const y of [5.14,5.78])trim(x+.5,y,57+s*5.07,1.04,.062,.07,teal)
    }
    for(let x=-16.5;x<18;x+=3){
      trim(x,7.99,57+s*2.39,2.097,.199,.39,navy)
      glow(x,7.877,57+s*2.39,1.89,.072,.237,0xffefb7)
    }
    const x=s*11
    for(let i=0;i<23;i++){
      const h=(23-i)*4.69/23
      b(x,h/2,62.43+i*.34,4.18,h,.35,i%2?teal:0x276d78)
      trim(x,h,62.43+i*.34,4.2,.063,.364,zinc)
    }
    for(const dir of [-1,1]){
      const ax=x+dir*2.078
      for(let j=0;j<=22;j+=2){
        const y=(23-j)*4.69/23
        trim(ax,y+.52,62.43+j*.34,.068,1.07,.068,navy)
      }
      detail.beam(v(ax,5.79,62.3),v(ax,1.23,69.99),.106,sun)
    }
    // Kiosk with striped awning and ticket booth.
    b(s*2.21,1.48,62.11,4.32,2.887,.91,teal)
    trim(s*2.21,1.767,62.63,3.575,1.48,.136,navy)
    trim(s*2.21,.988,62.771,3.93,.155,.61,zinc)
    trim(s*2.21,1.785,62.76,.085,1.427,.057,sun)
    for(const u of [-1,1]){
      trim(s*2.21+u*1.788,1.76,62.749,.072,1.54,.089,zinc)
      trim(s*2.21+u*.867,1.839,62.738,1.51,1.136,.055,0x184659)
      glow(s*2.21+u*.867,2.216,62.789,1.23,.043,.047,0xffcf6c)
      trim(s*2.21+u*.867,1.621,62.777,.522,.32,.067,navy)
    }
    for(let j=0;j<7;j++)trim(s*(j+.5)*.711,3.085,62.71,.712,.288,1.886,j%2?zinc:hot)
  }
  part('platform')
  b(0,8.74,57,40,.531,5.49,coral)
  b(0,9.12,57,40,.36,3.87,hot)
  b(0,9.36,57,40,.168,1.75,zinc)
  for(let j=0;j<=38;j++){
    trim(-19+j,8.528,57,.079,.062,10.952,coral)
    trim(-19+j,9.451,57,.093,.055,1.77,sun)
  }
  part('canopy')
  // Backlit geometric lettering, readable from the main promenade.
  b(0,10.08,62.02,23.41,4.294,.441,navy)
  for(const s of [-1,1]){
    b(0,10.08+s*2.147,62.1,23.45,.164,.49,sun)
    b(s*11.721,10.08,62.1,.177,4.284,.49,sun)
    for(let i=0;i<3;i++){
      const w=2.8-i*.66
      b(s*(11.79+w/2),10.93-i*.761,62.11,w,.43,.39,coral)
      glow(s*(11.79+w/2),10.96-i*.761,62.327,w,.098,.058,0xffc15e)
    }
    for(let j=0;j<33;j++)glow(-11.14+j*.697,10.08+s*1.825,62.276,.116,.116,.104,0xffbd63)
  }
  const glyphs={
    R:[[0,0,0,1,.76,1,1,.85,1,.65,.76,.53,0,.53],[.5,.53,1,0]],
    I:[[0,0,1,0],[.5,0,.5,1],[0,1,1,1]],
    P:[[0,0,0,1,.77,1,1,.85,1,.65,.77,.49,0,.49]],
    T:[[0,1,1,1],[.5,1,.5,0]],
    D:[[0,0,0,1,.66,1,1,.799,1,.228,.66,0,0,0]],
    E:[[1,0,0,0,0,1,1,1],[0,.5,.77,.5]]
  }
  for(const [i,ch] of [...'RIPTIDE'].entries()){
    const at=(x,y,z)=>v(-10.14+i*3.018+x*1.916+.234*y,8.804+2.52*y,z)
    for(const stroke of glyphs[ch])for(let j=2;j<stroke.length;j+=2){
      const line=(m,w,z,col)=>m.beam(at(stroke[j-2],stroke[j-1],z),at(stroke[j],stroke[j+1],z),w,col)
      line(solid,.437,62.411,teal);line(light,.25,62.599,0x6dffe6)
    }
  }
}

export function makeCoaster(group){
  const route=circuit()
  const solid=batch(),detail=batch(),light=batch(),batches=[solid,detail,light]
  const supports=[],station={x:0,z:57,w:39,d:10.6,h:4.69}
  const starts=[],pieces=[]
  function part(axis){
    const a=starts.slice()
    for(let i=0;i<3;i++)starts[i]=batches[i].count()
    if(a.length&&starts.some((end,k)=>end>a[k]))pieces.push({a,b:starts.slice(),axis})
  }
  const spans=Math.ceil(route.length/9.3),span=route.length/spans
  const frames=Array.from({length:spans*6},(_,i)=>route.frame(i*span/6))
  const points=frames.map(f=>f.p)
  const steelBlue=0x2b8691
  const point=v(),line=new T.Line3()
  function clear(a,b,padding=2.16){
    line.set(a,b)
    for(const f of frames){
      if(f.p.y>max(a.y,b.y)+2.5)continue
      line.closestPointToPoint(f.p,true,point)
      const dx=point.x-f.p.x,dy=point.y-f.p.y,dz=point.z-f.p.z
      if(abs(dx)>4||abs(dy)>4||abs(dz)>4)continue
      const u=f.u
      if(dx*u.x+dy*u.y+dz*u.z<-.83)continue
      if(dx*dx+dy*dy+dz*dz<padding*padding)return false
    }
    return true
  }
  function stand(apex,side,wide,tall){
    const bases=[],h=apex.y
    for(const k of [-1,1]){
      const foot=v(apex.x,.37,apex.z).addScaledVector(side,k*wide)
      if(!clear(foot,apex))continue
      bases.push(foot)
      const w=tall?.631:.465
      solid.box(at(foot,0,-.074),2.073,.59,2.073,concrete)
      detail.box(at(foot,0,.282),1.607,.13,1.607,navy)
      solid.beam(foot,apex,w,tall?steelBlue:teal)
      const brace=apex.clone().lerp(foot,.145)
      detail.beam(brace,apex,w+.12,navy)
      detail.beam(foot,foot.clone().lerp(apex,min(.22,1.34/h)),w+.215,navy)
      for(const x of [-.57,.57])for(const z of [-.57,.57])
        detail.box(at(foot,x,.365,z),.14,.167,.14,zinc)
      supports.push({a:foot,b:apex,r:w*.676})
    }
    if(bases.length===2&&h>8){
      const [left,right]=bases
      const levels=Math.ceil(h/9)
      for(let j=0;j<levels-1;j++){
        const a=left.clone().lerp(apex,(j+.04)/levels)
        const b=right.clone().lerp(apex,(j+1)/levels)
        const c=left.clone().lerp(apex,(j+1)/levels)
        if(clear(a,b))detail.beam(a,b,.173,teal)
        detail.beam(c,b,.217,navy)
      }
    }
  }
  part()
  for(let i=0;i<spans;i++){
    const strip=frames.slice(i*6,i*6+6)
    strip.push(frames[(i+1)*6%frames.length])
    const f=strip[0]
    solid.tube(strip,0,-.829,.518,coral,7)
    for(const s of [-1,1]){
      solid.tube(strip,.793*s,-.012,.154,hot,6)
      light.tube(strip,.526*s,-.792,.105,0xffb248,4)
      detail.tube(strip,.793*s,.108,.056,0xffce68,5)
    }
    for(let j=0;j<6;j++){
      const m=strip[j],p=offset(m,0,-.846)
      for(const s of [-1,1]){
        const rim=offset(m,s*.798,-.126)
        detail.beam(p,rim,.158,hot,.184)
        if(j%2===0)detail.beam(p,offset(strip[j+1],s*.81,-.166),.104,hot)
      }
      if(m.lift){
        detail.beam(offset(m,1.45,-.152),offset(strip[j+1],1.45,-.152),.86,teal,.109)
        detail.beam(offset(m,1.89,-.06),offset(m,.978,-.06),.336,steel,.105)
        detail.beam(offset(m,1.91,-.22),offset(m,1.91,1.1),.093,teal)
        detail.beam(offset(m,1.91,1.062),offset(strip[j+1],1.91,1.062),.083,sun)
      }
    }
    part('rail')
    if(!f.loop&&!(abs(f.p.x)<21&&f.p.z>51)){
      const apex=offset(f,0,-1.03)
      const side=v(f.r.x,0,f.r.z).normalize()
      stand(apex,side,min(6.11,1.37+apex.y*.105),apex.y>19)
      part(side)
    }
  }
  for(const s of [-1,1]){
    const f=route.frame(T.MathUtils.lerp(route.loopStart,route.loopEnd,s<0?.263:.737))
    const apex=offset(f,0,-1.011)
    stand(apex,Z,5.64,true)
    part(Z)
  }
  depot(solid,detail,light,part);part('marquee')
  const panels=new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.43})
  const lit=new T.MeshBasicMaterial({vertexColors:true})
  const meshes=batches.map((b,i)=>{
    const g=b.finish()
    const m=new T.Mesh(g,i===2?lit:panels)
    m.name=['Riptide / structure','Riptide / trusses','Riptide / lights'][i]
    m.castShadow=i===0;m.receiveShadow=i!==2;group.add(m)
    return m
  })
  const cars=new T.InstancedMesh(coach(),panels,12)
  cars.name='Riptide / two trains'
  cars.instanceMatrix.setUsage(T.DynamicDrawUsage)
  cars.boundingSphere=new T.Sphere(v(0,27,0),103)
  cars.castShadow=true;cars.receiveShadow=true
  group.add(cars)

  // The train at the other end of the circuit keeps moving during boarding.
  // Time zero is departure. Only the flat track at the depot is eased.
  const dwell=10,period=route.duration+dwell
  function travelTime(t){
    if(t>=route.duration)return 0
    const ease=x=>x*x*(2-x)
    if(t<1.6)return 1.6*ease(t/1.6)
    if(t>route.duration-1.6)return route.duration-1.6*ease((route.duration-t)/1.6)
    return t
  }
  let time=0,broken=false,fall=0,lag=0,original,settled=false
  const bases=Array.from({length:12},()=>route.frame(0))
  const matrix=new T.Matrix4(),back=v()
  const tr=new T.Quaternion(),direction=v(),axis=v(),bounds=new T.Box3(),spin=new T.Matrix4()
  function pose(train=0,car=0){
    const f=bases[train*6+car]
    return {position:offset(f,0,1.825,.482),forward:f.d.clone(),up:f.u.clone(),right:f.r.clone()}
  }
  function advance(){
    for(let i=0;i<2;i++){
      const t=travelTime(wrap(time+i*period*.5,period))
      // Stop with all six cars inside the station, then recover the existing
      // timetable before the lift so the loop retains its original velocity.
      const offset=16/6.2*(1-smooth(t/11)+smooth((t-route.duration+11)/11))
      const s=route.travel(t+offset)
      for(let j=0;j<6;j++){
        const f=route.frame(s-j*2.961,bases[i*6+j])
        matrix.makeBasis(f.r,f.u,back.copy(f.d).negate()).setPosition(f.p)
        cars.setMatrixAt(i*6+j,matrix)
      }
    }
    cars.instanceMatrix.needsUpdate=true
  }
  function collapse(){
    if(broken)return false
    broken=true
    // Snapshot once. Every section rotates as a rigid body, including its
    // truss and illuminated rails. Reset reinstates the exact same geometry.
    if(!original){
      original=meshes.map(m=>{
        const {position,normal}=m.geometry.attributes
        m.geometry.boundingSphere=new T.Sphere(v(0,29,0),116)
        return {position:position.array.slice(),normal:normal.array.slice()}
      })
      for(const [i,p] of pieces.entries()){
        bounds.makeEmpty()
        for(let k=0;k<3;k++){
          const src=original[k].position
          for(let j=p.a[k]*3;j<p.b[k]*3;j+=3)bounds.expandByPoint(point.fromArray(src,j))
        }
        p.center=bounds.getCenter(v())
        p.delay=.119*(1+sin(i*1.76))+.013*(i%9)
        p.duration=.55+sqrt(max(0,p.center.y-.5)/7.32)
        const kind=p.axis
        if(typeof kind==='string'){
          if(kind==='rail'){
            p.axis=axis.set(sin(i*3+.4),0,cos(i*.87)).normalize().clone()
            p.tilt=.28+.64*cos(i*3.1)
          }else{
            p.axis=X
            p.tilt=kind==='marquee'?1.26:kind==='canopy'?.112:0
          }
          p.move=kind==='platform'?0:kind==='rail'?.046:.056
        }else{
          // Fold a whole bent around the line joining its two footings.
          p.axis=kind
          p.tilt=1.54+.026*cos(i*1.72)
          p.move=.218
        }
      }
    }
    return true
  }
  function tumble(dt){
    if(settled)return
    const before=fall
    fall+=dt;settled=true
    for(const p of pieces){
      if(before>=p.duration+p.delay)continue
      const t=T.MathUtils.clamp((fall-p.delay)/p.duration,0,1)
      if(t<1)settled=false
      if(t<=0)continue
      const center=p.center
      tr.setFromAxisAngle(p.axis,p.tilt*(.26*t+.74*t*t))
      // First find the lowest point of the rotated section. Keep every
      // vertex on or above the promenade throughout the fall.
      let low=Infinity
      for(let k=0;k<3;k++){
        const src=original[k].position
        for(let j=p.a[k]*3;j<p.b[k]*3;j+=3)
          low=min(low,point.fromArray(src,j).sub(center).applyQuaternion(tr).y)
      }
      direction.set(center.x*(1-t*t*p.move),max(-low+.037,center.y*(1-t*t)),center.z*(1-t*t*p.move))
      for(let k=0;k<3;k++){
        const {position,normal}=meshes[k].geometry.attributes
        const src=original[k]
        for(let j=p.a[k]*3;j<p.b[k]*3;j+=3){
          point.fromArray(src.position,j).sub(center).applyQuaternion(tr).add(direction).toArray(position.array,j)
          point.fromArray(src.normal,j).applyQuaternion(tr).toArray(normal.array,j)
        }
      }
    }
    for(const m of meshes){
      m.geometry.attributes.position.needsUpdate=true
      m.geometry.attributes.normal.needsUpdate=true
    }
    for(const [i,f] of bases.entries()){
      const t=min(1,fall/(.29+sqrt(f.p.y/8.5)))
      direction.copy(f.p).addScaledVector(f.d,t*4.92)
      matrix.makeBasis(f.r,f.u,back.copy(f.d).negate()).multiply(spin.makeRotationZ((.73+i*.084)*t))
      const q=matrix.elements,geo=cars.geometry.attributes.position
      let low=Infinity
      for(let j=0;j<geo.count;j++)low=min(low,q[1]*geo.getX(j)+q[5]*geo.getY(j)+q[9]*geo.getZ(j))
      direction.y=max(-low+.045,direction.y-9.23*fall*fall)
      cars.setMatrixAt(i,matrix.setPosition(direction))
    }
    cars.instanceMatrix.needsUpdate=true
  }
  function update(dt=0,night=0,near=true){
    time=wrap(time+dt,period);lag+=dt
    meshes[1].visible=near
    meshes[2].visible=!broken&&(near||night>.21)
    meshes[0].castShadow=cars.castShadow=near
    lit.color.setScalar(.68+2.67*night)
    if(near||lag>=.111||!dt){
      if(broken)tumble(lag)
      else advance()
      lag=0
    }
  }
  function reset(){
    if(broken){
      meshes.forEach((m,k)=>{
        const {position,normal}=m.geometry.attributes
        position.array.set(original[k].position);normal.array.set(original[k].normal)
        position.needsUpdate=normal.needsUpdate=true
      })
    }
    broken=settled=false;meshes[2].visible=true
    fall=time=lag=0
    advance()
  }
  reset()
  function seat(index,out){
    const f=bases[index>>1]
    out.forward.copy(f.d);out.up.copy(f.u);out.right.copy(f.r)
    out.position.copy(f.p).addScaledVector(f.r,index%2?.48:-.48).addScaledVector(f.u,1.112).addScaledVector(f.d,-.36)
    return out
  }
  return {trim:meshes.slice(1),update,reset,collapse,pose,seat,matrixAt:(i,m)=>cars.getMatrixAt(i,m),points,supports,station,dwell,duration:period,run:route.duration,length:route.length,
    get broken(){return broken},get settled(){return settled},get time(){return time}}
}
