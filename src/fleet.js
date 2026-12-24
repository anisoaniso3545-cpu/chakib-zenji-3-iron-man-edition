import {instance,tint} from './instances31.js'
import {pushSphere} from './contacts27.js'
import * as T from 'three'
import {laneEnd} from './traffic23.js'
import {vehicles21,geometry21,materials21,aircraft21} from './vehicles21.js'

// All vehicle artwork is built in metres, nose toward +Z. Stitch the sheet
// metal and trim into indexed surfaces once per design, never per vehicle.
const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4,PI=Math.PI
const rubber=0x14191f,matte=0x2d353d,silver=0xb9c6cb,chrome=0xe5ebed,white=0xffffff,brass=0xbc864c
const up=new V(0,1,0),unit=new T.BoxGeometry()
const pipe=new T.CylinderGeometry(.5,.5,1,10),bulb=new T.SphereGeometry(.5,14,9)
const point=(x,y,z)=>new V(x,y,z)
function sheet(){
  const positions=[],indices=[],colors=[],tint=new T.Color(),wrapped=new M(),v=new V()
  function push(x,y,z){
    positions.push(x,y,z)
    colors.push(tint.r,tint.g,tint.b)
  }
  function transform(g,p,s,c,q){
    const base=positions.length/3,attr=g.attributes.position
    tint.set(c)
    wrapped.compose(p,q,s)
    for(let i=0;i<attr.count;i++){
      v.fromBufferAttribute(attr,i).applyMatrix4(wrapped)
      push(v.x,v.y,v.z)
    }
    for(const i of g.index.array)indices.push(i+base)
  }
  function solid(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    transform(g,point(x,y,z),point(w,h,d),c,new Q().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')))
  }
  const box=(...args)=>solid(unit,...args),oval=(...args)=>solid(bulb,...args)
  function bar(c,a,b,width,depth=width,round=false){
    const start=new V(...a),end=new V(...b),dir=end.clone().sub(start),length=dir.length()
    if(length<.00001)return
    transform(round?pipe:unit,start.lerp(end,.5),point(width,length,depth),c,new Q().setFromUnitVectors(up,dir.normalize()))
  }
  function stroke(c,points,width,depth=width,round=false){
    for(let i=1;i<points.length;i++)bar(c,points[i-1],points[i],width,depth,round)
  }
  // Sections run from tail to nose. Neighbours share normals within a
  // panel, while an adjacent strip has a sharp seam at its edge.
  function skin(c,rows,flip=false){
    const n=rows[0].length
    tint.set(c)
    for(let r=0;r<rows.length;r++){
      const row=rows[r],start=positions.length/3
      for(const p of row)push(...p)
      if(!r)continue
      for(let j=1;j<n;j++){
        const d=start+j,a=d-n-1,b=a+1,e=d-1
        if(flip)indices.push(a,e,b,b,e,d)
        else indices.push(a,b,e,b,d,e)
      }
    }
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setIndex(indices)
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }
  return {skin,solid,box,oval,bar,stroke,finish}
}

// Atlas is a compact trail wagon. Sable is a two-door fastback. Both
// share the road simulation but have their own profiles, cab and lighting.
export function roadModel(kind,fine=true){
  const authored=geometry21(kind,fine?0:2)
  if(authored)return authored
  const wagon=kind==='atlas'
  const paint=sheet(),trim=sheet(),glass=sheet(),lamps=sheet(),wheels=sheet()
  const dark=0x0d1520,glassBlue=0x173148
  const axle=1.44,r= wagon?.368:.345,arch=r+.047
  const tire=new T.CylinderGeometry(.5,.5,1,fine?22:9)
  const bodyTop=z=>wagon?1.048-.067*Math.max(0,z-.9):.903-.096*Math.max(0,z-.83)+.025*Math.max(0,-z-1.6)
  const half=z=>(wagon?.971:.983)-Math.max(0,Math.abs(z)-2.01)*(wagon?.18:.34)
  const zs=[-2.29,-2.16,-2.01,-.823,.83,2.01,2.21,2.29]
  for(const z of [-axle,axle]){
    const steps=fine?12:6
    for(let k=0;k<=steps;k++)zs.push(z+arch*Math.cos(k*PI/steps))
  }
  zs.sort((a,b)=>a-b)
  for(const s of [-1,1]){
    const side=zs.map(z=>{
      const w=half(z),h=bodyTop(z)
      const delta=Math.abs(Math.abs(z)-axle)
      const y=delta>arch+.00001?.203:r+Math.sqrt(Math.max(0,arch*arch-delta*delta))
      // Actual cutouts around the tire, with an inset inner lip.
      const strip=[[.745,y+.021],[w-.024,y],[w,y+.031],[w-.012,Math.max(h-.172,y+.034)],
        [w,h-.084],[w-.039,h-.036],[w-.162,h-.009],[0,h]]
      return strip.map(([x,t])=>[x*s,t,z])
    })
    paint.skin(white,side,s<0)
    for(const row of [side[0],side.at(-1)]){
      const z=row[0][2]
      paint.skin(white,[row,row.map(([x,y])=>[0,.21,z])],s*z<0)
    }
    trim.box(rubber,s*.919,.189,0,.115,.116,2.07)
    trim.box(wagon?0x757f84:0x343f42,s*.963,.181,0,.139,.043,2.09)
    if(fine){
      trim.box(silver,s*.987,.299,0,.015,.022,1.98)
      if(!wagon)trim.stroke(matte,[[s*.995,.45,-1.01],[s*.999,.343,-.68],[s*.998,.295,.82]],.032)
      for(const z of wagon?[-.71,.265]:[-.56]){
        trim.box(rubber,s*.979,bodyTop(z)-.176,z,.022,.045,.244)
        trim.box(wagon?silver:matte,s*.995,bodyTop(z)-.16,z,.027,.035,.192)
      }
      for(const z of wagon?[-.931,.042,.943]:[-.821,.928]){
        trim.stroke(matte,[[s*half(z),.231,z],[s*(half(z)-.011),bodyTop(z)-.17,z],[s*half(z),bodyTop(z)-.083,z],[s*(half(z)-.039),bodyTop(z)-.033,z]],.011)
      }
      trim.bar(rubber,[s*.838,bodyTop(.844),.859],[s*1.03,bodyTop(.844)+.106,.84],.056)
      paint.oval(white,s*1.027,bodyTop(.844)+.116,.864,.252,.117,.141,0,-s*.2)
      trim.oval(silver,s*1.027,bodyTop(.844)+.106,.811,.192,.088,.054)
    }
    // The rear and front wheel pairs share a mesh and independent axle transforms.
    const x=s*.893,z=-axle
    wheels.solid(tire,0x15191e,x,r,z,2*r,.242,2*r,0,0,PI/2)
    if(!fine){
      wheels.solid(tire,0x677076,s*1.018,r,z,.445,.012,.445,0,0,PI/2)
    }else{
      const rim= wagon?.21:.246
      wheels.solid(tire,0x363b40,s*1.016,r,z,rim*2+.071,.013,rim*2+.071,0,0,PI/2)
      wheels.solid(tire,silver,s*1.026,r,z,rim*2,.011,rim*2,0,0,PI/2)
      wheels.solid(tire,dark,s*1.031,r,z,rim*2-.031,.009,rim*2-.031,0,0,PI/2)
      wheels.solid(tire,wagon?matte:0x60666b,s*1.036,r,z,rim*1.35,.007,rim*1.35,0,0,PI/2)
      const spokes=wagon?6:5
      for(let i=0;i<spokes;i++){
        const a=i*2*PI/spokes,cos=Math.cos(a),sin=Math.sin(a)
        wheels.box(wagon?0xbfc6c9:chrome,s*1.047,r+cos*rim*.51,z+sin*rim*.51,.026,rim*.94,wagon?.058:.031,a)
        if(!wagon)wheels.box(silver,s*1.048,r+Math.cos(a+.24)*rim*.51,z+Math.sin(a+.24)*rim*.51,.019,rim*.94,.022,a+.24)
      }
      wheels.solid(pipe,wagon?brass:matte,s*1.061,r,z,.14,.037,.14,0,0,PI/2)
      wheels.solid(pipe,silver,s*1.08,r,z,.063,.011,.063,0,0,PI/2)
    }
    if(fine)for(const z of [-axle,axle]){
      if(!wagon)trim.box(0xd13320,s*1.042,r,z-.134,.016,.138,.059)
      const flare=zs.filter(u=>Math.abs(u-z)<arch+.0001)
      trim.stroke(wagon?matte:rubber,flare.map(u=>[s*(wagon?.985:.977),
        r+Math.sqrt(Math.max(0,arch*arch-(u-z)**2))+.012,u]),wagon?.084:.031)
      trim.solid(tire,rubber,s*.797,r+.037,z,2*r,.079,2*r,0,0,PI/2)
    }
  }
  trim.box(dark,0,.208,0,1.59,.138,4.35)
  // Daylight opening and the roof have different tapers. The outer line of
  // the glass sits just under the painted rail, without coplanar faces.
  const profile=wagon?
    [[-2.139,.847,1.075],[-1.88,.83,1.568],[-1.73,.815,1.615],[-.81,.806,1.642],[.493,.783,1.615],[.648,.785,1.577],[1.281,.853,1.035]]:
    [[-1.892,.823,.916],[-.934,.767,1.267],[-.691,.749,1.312],[-.226,.746,1.327],[.181,.742,1.299],[.354,.761,1.244],[1.326,.859,.867]]
  for(const s of [-1,1]){
    const cab=profile.map(([z,w,h])=>{
      const y=bodyTop(z)-.039
      return [[s*.867,y,z],[s*w,h-.074,z],[s*(w-.036),h-.022,z],[s*(w-.098),h,z],[0,h+.033,z]]
    })
    glass.skin(glassBlue,cab,s<0)
    const cap=cab.slice(1,6).map(row=>row.slice(1).map(([x,y,z],i)=>[i===3?0:x+s*.019,y+.025,z]))
    paint.skin(white,cap,s<0)
    for(const strip of [cap[0],cap.at(-1)])paint.skin(white,[strip,strip.map(([x,y,z])=>[x,y-.057,z])],strip[0][2]*s>0)
    paint.stroke(white,cab.map(row=>row[1]),wagon?.072:.049)
    trim.stroke(wagon?silver:matte,cab.map(row=>[s*.873,row[0][1]+.053,row[0][2]]),.029)
    for(const i of wagon?[2,3,4]:[2]){
      const [x,y,z]=cab[i][1]
      const shift=wagon&&i===2?-.155:0
      trim.bar(dark,[x+s*.021,y,z],[s*.867,bodyTop(z)-.008,z+shift],i===2?.109:.069)
    }
    if(wagon){
      trim.box(rubber,s*.646,1.748,-.546,.067,.067,2.19)
      trim.box(silver,s*.646,1.776,-.546,.059,.03,2.159)
      for(const z of [-1.52,-.72,.38])trim.box(matte,s*.646,1.71,z,.119,.092,.146)
    }
  }
  if(wagon){
    paint.box(white,0,1.595,-1.963,1.629,.061,.313,.163)
    trim.box(matte,0,.247,2.258,1.971,.197,.16)
    trim.box(silver,0,.192,2.346,1.119,.061,.02)
    trim.box(matte,0,.241,-2.258,1.941,.191,.167)
    trim.box(rubber,0,.745,2.292,1.252,.413,.096)
    trim.box(silver,0,.934,2.337,1.194,.042,.024)
    trim.box(matte,0,.395,2.298,1.087,.097,.034)
    for(let i=-5;i<=5;i++)trim.box(0x647078,.098*i,.724,2.339,.032,.272,.028)
    for(const s of [-1,1]){
      trim.box(rubber,s*.731,.776,2.301,.369,.315,.095)
      lamps.solid(pipe,0xedf8ff,s*.731,.779,2.356,.199,.02,.199,PI/2)
      lamps.box(0xff9a32,s*.887,.788,2.327,.049,.223,.071)
      trim.box(matte,s*.744,.423,2.301,.365,.127,.072)
      lamps.box(white,s*.744,.424,2.344,.141,.04,.019)
      trim.box(matte,s*.736,.789,-2.293,.331,.428,.071)
      lamps.box(0xfd2915,s*.736,.798,-2.335,.25,.331,.044)
      lamps.box(white,s*.736,.795,-2.36,.222,.056,.021)
    }
    lamps.box(0xf72219,0,1.601,-2.119,.634,.041,.039)
    trim.box(matte,0,.942,-2.299,1.283,.06,.02)
  }else{
    trim.box(rubber,0,.183,2.29,1.81,.082,.135)
    trim.box(rubber,0,.385,2.278,1.075,.266,.096)
    trim.box(rubber,0,.224,-2.263,1.769,.171,.128)
    trim.box(dark,0,.713,-2.294,1.763,.184,.078)
    lamps.box(0xf12821,0,.763,-2.338,1.655,.034,.04)
    for(let j=0;j<4;j++)trim.box(0x394550,0,.296+.055*j,2.336,.883,.014,.021)
    for(const s of [-1,1]){
      trim.box(rubber,s*.699,.361,2.304,.3,.189,.054)
      trim.box(dark,s*.611,.594,2.303,.55,.102,.069,0,0,.086*s)
      lamps.box(0xe2faff,s*.618,.622,2.346,.489,.03,.021,0,0,.086*s)
      for(let i=0;i<3;i++){
        lamps.box(white,s*(.694+i*.064),.587+i*.004,2.347,.022,.063,.027,0,0,-s*.46)
        lamps.box(0xef2212,s*(.626+i*.079),.694,-2.337,.047,.061,.032,0,0,s*.274)
      }
      trim.solid(pipe,matte,s*.661,.287,-2.328,.148,.158,.148,PI/2)
      trim.solid(pipe,dark,s*.661,.287,-2.411,.115,.012,.115,PI/2)
      trim.bar(dark,[s*.566,.878,-2.07],[s*.59,1.041,-2.127],.059)
      trim.box(matte,s*.651,.294,-.04,.037,.272,.24)
    }
    trim.box(0x242931,0,1.048,-2.114,1.722,.067,.173,-.11)
    paint.box(white,0,1.077,-2.152,1.713,.024,.062,-.11)
  }
  if(fine){
    for(const s of [-1,1]){
      paint.bar(white,[s*.544,bodyTop(1.229)-.01,1.229],[s*.444,bodyTop(2.233)-.006,2.233],.032)
      if(wagon)trim.box(matte,s*.382,.791,-2.305,.084,.085,.029)
      else trim.box(matte,s*.678,.421,2.346,.31,.014,.017)
    }
    if(wagon){
      trim.bar(rubber,[-.513,1.12,-2.16],[.197,1.19,-2.135],.039)
      trim.box(matte,0,.81,-2.292,.416,.073,.065)
      trim.box(chrome,0,.829,-2.328,.395,.035,.01)
    }
    for(let i=0;i<6;i++)trim.box(dark,-.147+i*.057,.506,-2.336,.026,.057,.015)
  }
  trim.box(matte,0,.504,-2.296,.492,.162,.055)
  lamps.box(0xefbb66,0,.505,-2.325,.407,.119,.012)
  trim.box(chrome,0,wagon?.748:.612,wagon?2.36:2.297,.113,.063,wagon?.044:.022,0,0,wagon?0:.785)
  return {paint:paint.finish(),trim:trim.finish(),glass:glass.finish(),lamps:lamps.finish(),wheels:wheels.finish()}
}

// Separate moving assemblies keep the fuselage a single rigid shell. The
// parametric surface is also used to fit each window and paint stripe.
export function helicopter(kind,glassMaterial){
  const authored=aircraft21(kind,glassMaterial)
  if(authored)return authored
  const rescue=kind==='rescue'
  const primary=rescue?0xe9e9df:0x193449,band=rescue?0xe64121:0xf4af4c
  const body=sheet(),windows=sheet(),blades=sheet(),tail=sheet(),lights=sheet()
  const profile=rescue?
    [[-2.85,.29,.26,.49],[-2.2,.65,.612,.249],[-1.55,.976,.851,.101],[-1.07,1.116,1.008,.014],
    [-.72,1.164,1.051,0],[.633,1.153,1.052,0],[1.235,1.09,1.018,-.015],[1.539,1.024,.966,-.041],
    [1.804,.932,.881,-.073],[2.102,.818,.759,-.141],[2.373,.694,.611,-.208],[2.611,.519,.442,-.254],
    [2.763,.331,.274,-.302],[2.842,.143,.125,-.314],[2.87,.004,.004,-.314]]:
    [[-2.48,.232,.207,.526],[-2.01,.538,.581,.261],[-1.483,.846,.762,.143],[-1.1,.932,.934,.028],
    [-.74,.978,.978,0],[.35,.992,.985,.004],[.901,.942,.944,-.014],[1.297,.858,.861,-.056],
    [1.675,.74,.744,-.1],[1.99,.599,.607,-.17],[2.22,.431,.466,-.21],[2.41,.215,.247,-.254],[2.501,.004,.004,-.24]]
  const scale=(x,k)=>Math.sign(x)*Math.abs(x)**k
  function cart([z,w,h,y],phi,side,out=0){
    const c=Math.cos(phi),a=Math.sin(phi),k=rescue?.78:.87
    return [side*(w+out)*scale(c,k),y+(h+out)*scale(a,k),z+out*Math.max(0,z-1)*.52]
  }
  function section(z){
    const i=profile.findIndex(p=>p[0]>=z)
    if(i===0)return profile[0]
    if(i<0)return profile.at(-1)
    const lo=profile[i-1],hi=profile[i],t=(z-lo[0])/(hi[0]-lo[0])
    return lo.map((v,j)=>v+(hi[j]-v)*t)
  }
  function arc(z,from,to,s,d=.019,n=8){
    const cut=section(z)
    return Array.from({length:n+1},(_,i)=>cart(cut,from+(to-from)*i/n,s,d))
  }
  function line(a,b,t,s,d=.019){
    return [section(a),...profile.filter(p=>p[0]>a&&p[0]<b),section(b)].map(p=>cart(p,t,s,d))
  }
  function patch(target,c,a,b,from,to,s,d=.021,n=6){
    const cuts=[a,...profile.filter(p=>p[0]>a&&p[0]<b).map(p=>p[0]),b]
    target.skin(c,cuts.map(z=>arc(z,from,to,s,d,n)),s<0)
  }
  for(const s of [-1,1]){
    body.skin(primary,profile.map(p=>arc(p[0],-PI/2,PI/2,s,0,24)),s<0)
    const end=profile.at(-1)[0]-.008
    patch(body,band,profile[0][0]+.018,end,-1.571,-.492,s,.016,9)
    patch(body,rescue?0x2a3943:silver,-2.14,end,-.506,-.453,s,.025,1)
    patch(body,band,-2.17,rescue?-1.253:-1.188,-.453,.899,s,.021,13)
    patch(body,band,-.844,.685,-.39,-.313,s,.025,1)
    const cab=rescue?1.442:1.174
    // Split wraparound windscreen, side quarterlights and sliding doors.
    for(const [a,b,lower,upper] of [
      [rescue?-1.16:-1.089,rescue?-.32:-.361,-.112,.549],
      [rescue?-.244:-.282,rescue?.428:.297,-.111,.549],
      [rescue?.579:.441,cab-.092,-.251,.669],
      [cab,end-.184,-.278,1.546]
    ]){
      patch(windows,0x183048,a,b,lower,upper,s,.047,b>2?15:8)
      for(const z of [a,b])body.stroke(rubber,arc(z,lower,upper,s,.052),.037)
      for(const phi of [lower,upper])body.stroke(rubber,line(a,b,phi,s,.059),.044)
    }
    const mid=rescue?.494:.372
    for(const z of [rescue?-1.222:-1.13,mid,cab-.05])body.stroke(matte,arc(z,-.851,.721,s,.032,12),.016)
    body.stroke(matte,line(-1.219,cab-.05,-.851,s,.035),.025)
    body.stroke(silver,line(-1.217,mid,.761,s,.049),.038)
    const w=rescue?1.164:.994
    for(const z of [mid-.239,mid+.219])body.box(rubber,s*(w-.027),-.369,z,.076,.057,.169)
    // An underslung step spans the cabin entrance on either side.
    body.bar(silver,[s*(w+.049),-1.071,-1.023],[s*(w+.049),-1.071,.577],.066,.066,true)
    for(const z of [-.94,.496])body.bar(matte,[s*(w+.049),-1.071,z],[s*(w-.32),-.756,z],.05)
    if(rescue){
      patch(body,primary,-1.979,-1.418,-.112,.167,s,.052,3)
      patch(body,primary,-1.809,-1.588,-.364,.426,s,.055,7)
      // Twin engine cowls, intake grilles and angled twin exhausts.
      body.oval(primary,s*.481,.924,-.903,.804,.993,2.638)
      body.oval(matte,s*.514,1.091,-.029,.595,.533,.845)
      for(let j=0;j<5;j++)body.box(silver,s*.518,.935+j*.065,.331,.53,.019,.027,.154)
      body.solid(pipe,matte,s*.58,1.074,-1.964,.537,.875,.522,PI/2,0,0)
      body.solid(pipe,0x09111a,s*.58,1.074,-2.403,.436,.027,.411,PI/2)
      for(let j=0;j<7;j++)body.box(matte,s*.885,.977,-1.436+j*.127,.037,.24,.062,.27)
      body.oval(band,s*.784,-.814,-1.45,.574,.344,1.488)
      for(const z of [-1.46,1.6]){
        const side=s*(z>0?.49:1.103)
        body.bar(matte,[s*.613,-.573,z*.875],[side,-1.415,z],.117,.117,true)
        body.bar(silver,[s*.547,-.722,z*.663],[side,-1.317,z],.071,.071,true)
        const r=z>0?.365:.501
        body.solid(new T.CylinderGeometry(.5,.5,1,18),rubber,side,-1.676+r/2,z,r,.165,r,0,0,PI/2)
        body.solid(pipe,silver,side+s*.085,-1.676+r/2,z,r*.55,.017,r*.55,0,0,PI/2)
      }
    }else{
      // Long overslung skids, rear footplates and broadcast camera.
      body.stroke(rubber,[[s*1.077,-1.341,-1.93],[s*1.077,-1.422,-1.671],[s*1.077,-1.422,1.322],
        [s*1.077,-1.355,1.642],[s*1.077,-1.223,1.77]],.097,.097,true)
      for(const z of [-1.114,.881])body.stroke(silver,[[s*.44,-.721,z],[s*.856,-1.037,z],[s*1.077,-1.446,z-.134]],.082,.082,true)
      body.oval(primary,s*.342,.932,-.833,.757,.611,2.026)
      body.oval(rubber,s*.527,.962,-.303,.435,.387,.868)
      for(let j=0;j<4;j++)body.box(silver,s*.63,.838+j*.063,-.056,.149,.02,.031,.173)
      body.solid(pipe,0x636468,s*.35,.946,-1.84,.319,.597,.319,PI/2)
      body.solid(pipe,rubber,s*.35,.946,-2.145,.25,.026,.25,PI/2)
    }
    body.bar(rubber,[s*w,-.478,.41],[s*(w+.331),-.252,.231],.038)
    lights.oval(s>0?0x65ff9a:0xff2e16,s*(w+.31),-.246,.245,.135,.117,.184)
  }
  if(rescue){
    body.oval(band,0,-.644,2.363,.624,.482,.593)
    body.oval(white,1.256,.781,-.44,.72,.306,1.142)
    body.solid(pipe,matte,1.456,.742,-.261,.216,.347,.216,PI/2)
    body.box(matte,1.481,.519,-.136,.09,.38,.102)
    body.solid(pipe,brass,1.478,.364,-.131,.166,.128,.181)
    lights.oval(white,0,-.722,2.551,.292,.191,.144)
  }else{
    body.box(rubber,0,-.877,1.65,.204,.31,.311)
    body.oval(matte,0,-1.13,1.654,.612,.602,.626)
    windows.solid(pipe,0x1d4858,0,-1.154,1.899,.303,.101,.303,PI/2)
    lights.oval(white,-.131,-.828,1.73,.125,.111,.152)
  }
  // Loft the tail through its upward bend, with a swept fin and tailplane.
  const length=rescue?7.413:6.37,tailY=rescue?1.231:1.046
  const boom=[[-length-.189,.119,.146,tailY],[-length+.65,.192,.204,tailY-.068],[-3.14,.323,.318,.549],[-1.426,.524,.479,.341]]
  for(const s of [-1,1]){
    const contour=(t,k)=>boom.map(p=>Array.from({length:10},(_,i)=>cart(p,t+(k-t)*i/9,s)))
    body.skin(primary,contour(-.304,PI/2),s<0)
    body.skin(band,contour(-PI/2,-.304),s<0)
    body.box(primary,s*.716,tailY-.124,-length+1.654,1.472,.075,.565,0,s*.119,-s*.052)
    body.box(band,s*1.397,tailY-.09,-length+1.558,.077,.423,.617,.232)
    for(let i=0;i<3;i++){
      const z=-length+1.72+i*.238
      const line=z=>{
        const [p,q]=boom.slice(1,3)
        const t=(z-p[0])/(q[0]-p[0])
        const section=p.map((v,j)=>v+(q[j]-v)*t)
        return Array.from({length:10},(_,i)=>cart(section,-.334+i*.194,s,.014))
      }
      body.skin(band,[line(z),line(z+.088)],s<0)
    }
  }
  body.box(primary,0,tailY+.312,-length+.105,.18,2.317,.697,-.33)
  body.box(band,0,tailY+1.174,-length-.186,.194,.524,.692,-.33)
  lights.oval(0xff4029,0,tailY+1.468,-length-.259,.146,.166,.143)
  body.solid(pipe,silver,0,tailY,-length,.257,.613,.257,0,0,PI/2)
  body.bar(matte,[0,1.043,.013],[0,1.806,.013],.208,.208,true)
  body.solid(pipe,matte,0,1.487,.013,.614,.156,.614)
  body.solid(pipe,silver,0,1.595,.013,.451,.065,.451)
  for(const s of [-1,1])body.bar(matte,[s*.279,1.058,.161],[s*.172,1.761,.308],.054)
  body.bar(matte,[0,.426,-1.619],[0,1.304,-1.619],.094,.094,true)
  lights.oval(0xff5943,0,1.304,-1.619,.18,.161,.161)
  const n=rescue?4:3,R=rescue?5.95:5.278
  blades.oval(matte,0,0,0,.681,.241,.681)
  for(let i=0;i<n;i++){
    const a=2*PI*i/n,cs=Math.cos(a),sn=Math.sin(a)
    blades.box(silver,sn*.458,0,cs*.458,.146,.094,.711,0,a)
    blades.box(matte,sn*(R*.5+.32),.036,cs*(R*.5+.32),.243,.047,R-.715,-.012,a,.033)
    blades.box(band,sn*(R-.172),.067,cs*(R-.172),.254,.054,.308,0,a)
    blades.box(white,sn*(R-.389),.066,cs*(R-.389),.251,.053,.077,0,a)
  }
  tail.solid(pipe,silver,0,0,0,.221,.106,.221,0,0,PI/2)
  for(let i=0;i<(rescue?4:2);i++){
    const a=i*(rescue?PI/2:PI),sn=Math.sin(a),cs=Math.cos(a)
    tail.box(rubber,0,.55*cs,.55*sn,.055,1.053,.127,a)
    tail.box(band,0,1.021*cs,1.021*sn,.062,.143,.147,a)
    tail.box(white,0,.891*cs,.891*sn,.067,.041,.141,a)
  }
  const root=new T.Group()
  root.name=rescue?'Harbor Rescue':'Skyline News'
  const enamel=new T.MeshStandardMaterial({roughness:.36,metalness:.21,vertexColors:true})
  const glazing=glassMaterial??new T.MeshStandardMaterial({roughness:.141,metalness:.29,vertexColors:true})
  function mesh(shape,material,name){
    const part=new T.Mesh(shape.finish(),material)
    part.name=name
    root.add(part)
    return part
  }
  mesh(body,enamel,'Fuselage')
  mesh(windows,glazing,'Panoramic cockpit')
  mesh(lights,new T.MeshBasicMaterial({vertexColors:true}),'Nav lights')
  const rotor=mesh(blades,enamel,'Main rotor'),fan=mesh(tail,enamel,'Tail rotor')
  rotor.position.set(0,1.85,.013)
  fan.position.set(.298,tailY,-length)
  return {root,rotor,fan}
}

// Preserve the street RNG and object IDs. Split the largest existing gaps
// on each loop, including the gap across its wrap seam. All cars in a lane
// share velocity so a new neighbour doesn't overtake or pass through one.
export function fillTraffic(cars,spawn){
  const lanes=new Map()
  for(const car of cars)if(car.moving){
    if(!lanes.has(car.z))lanes.set(car.z,{dir:Math.sign(car.speed),xs:[]})
    lanes.get(car.z).xs.push(car.x)
  }
  const palette={sable:[0x008e99,0xca402d,0x2965ad,0xe3e6ee],atlas:[0xee7920,0x506651,0xd3ddd7,0x38435a]}
  let n=0
  for(const [z,{dir,xs}] of lanes){
    for(let i=0;i<3;i++){
      xs.sort((a,b)=>a-b)
      let best=16,x=0
      for(let j=0;j<xs.length;j++){
        const span=(xs[j+1]??(xs[0]+2*laneEnd))-xs[j]
        if(span>best){best=span;x=xs[j]+span*.5}
      }
      if(best<=16)break
      if(x>=laneEnd)x-=2*laneEnd
      xs.push(x)
      const kind=n%2?'atlas':'sable'
      spawn(x,z,true,dir,true,palette[kind][(n>>1)%4],kind)
      n++
    }
  }
  return n
}

// Far traffic keeps silhouette, lighting, wheels and windows. Close vehicles
// additionally get spokes, flares, badges, handles and independent tire spin.
// No mesh allocations as vehicles cross the distance threshold.
function traffic(scene,group,cars,paint,glass){
  const list=cars.filter(c=>c.coach)
  const upgraded=vehicles21()
  function classic(){
    const panes=glass.clone()
    panes.onBeforeCompile=glass.onBeforeCompile
    panes.vertexColors=true
    const trim=new T.MeshStandardMaterial({roughness:.38,metalness:.23,vertexColors:true})
    return {paint,glass:panes,trim,lamps:new T.MeshBasicMaterial({vertexColors:true}),wheels:trim}
  }
  const surfaces=upgraded?materials21(paint,glass):classic()
  const batches=[],kinds={},palette=new Map()
  function makeBatch(kind,level,capacity){
    const layers={}
    const fine=level===0
    const model=geometry21(kind,level)??roadModel(kind,fine)
    for(const [part,geometry] of Object.entries(model)){
      const mat=part==='glass'&&fine&&upgraded?surfaces.clear:surfaces[part]
      const mesh=new T.InstancedMesh(geometry,mat,capacity*(part==='wheels'?2:1))
      mesh.name=kind+' · '+(fine?'local':level===1?'street':'traffic')+' · '+part
      mesh.frustumCulled=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.receiveShadow=part!=='lamps'
      mesh.count=0
      if(part==='paint'){
        mesh.setColorAt(0,new T.Color())
        mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      }
      group.add(mesh)
      layers[part]=mesh
    }
    // These parts always have the same number and order of instances. Keep
    // just one transform buffer for all four finishes, including GPU uploads.
    for(const mesh of [layers.trim,layers.lamps,layers.glass])mesh.instanceMatrix=layers.paint.instanceMatrix
    batches.push(layers)
    return layers
  }
  for(const kind of new Set(list.map(c=>c.coach))){
    const capacity=list.filter(c=>c.coach===kind).length
    kinds[kind]=[makeBatch(kind,0,capacity),upgraded?makeBatch(kind,1,capacity):null,makeBatch(kind,2,capacity)]
  }
  const right=new V(1,0,0),orientation=new Q(),angles=new T.Euler(),spin=new Q(),pose=new M(),wheels=new M(),move=new M()
  const frustum=new T.Frustum(),sphere=new T.Sphere(new V(),3.4),front=new M().makeTranslation(0,0,2.88)
  function upload(attribute,n){
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0,n*attribute.itemSize)
    attribute.needsUpdate=true
  }
  function draw(){
    const camera=scene.userData.crowdCamera
    if(camera){
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(pose.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    }
    for(const b of batches){
      b.paint.count=b.wheels.count=0
      if(b.taxi)b.taxi.count=0
    }
    for(const c of list){
      if(c.wreck||c.dead)continue
      sphere.center.set(c.x,c.y,c.z)
      if(camera&&!frustum.intersectsSphere(sphere))continue
      const d=camera?camera.position.distanceToSquared(sphere.center):Infinity
      const a=c.toss
      if(a){
        const alongX=c.w>c.d
        orientation.setFromEuler(angles.set(alongX?a.tilt:0,a.yaw||0,!alongX?a.tilt:0,'YXZ'))
        orientation.multiply(spin.setFromAxisAngle(up,c.heading))
        if(c.pitch)orientation.premultiply(spin.setFromAxisAngle(right,c.pitch))
        pose.makeRotationFromQuaternion(orientation).setPosition(c.x,c.y,c.z)
          .multiply(move.makeTranslation(0,-c.h*.5,0))
      }else pose.makeRotationY(c.heading).setPosition(c.x,c.y-c.h*.5,c.z)
      const level=upgraded?(d<42*42?0:d<100*100?1:2):d<88*88?0:2
      const b=kinds[c.coach][level]
      if(!palette.has(c.paint))palette.set(c.paint,new T.Color(c.paint))
      tint(b.paint,b.paint.count,palette.get(c.paint))
      instance(b.paint,b.paint.count++,pose)
      if(c.taxi&&b.taxi)instance(b.taxi,b.taxi.count++,pose)
      // Distant circular hubs have no spokes. Only the two close tiers
      // need the rotating axles about the true radius of each tire.
      if(upgraded&&level===2){
        instance(b.wheels,b.wheels.count++,pose)
        instance(b.wheels,b.wheels.count++,wheels.multiplyMatrices(pose,front))
      }else{
        const r=c.model==='atlas'?.368:.345
        wheels.copy(pose).multiply(move.makeTranslation(0,r,-1.44))
          .multiply(move.makeRotationX(c.turn)).multiply(move.makeTranslation(0,-r,1.44))
        instance(b.wheels,b.wheels.count++,wheels)
        // Offset parallel to the chassis, independent of the spin axis.
        for(let i=0;i<3;i++)wheels.elements[12+i]+=2.88*pose.elements[8+i]
        instance(b.wheels,b.wheels.count++,wheels)
      }
    }
    for(const b of batches){
      const n=b.paint.count
      b.trim.count=b.glass.count=b.lamps.count=n
      b.trim.visible=b.glass.visible=b.lamps.visible=b.paint.visible=b.wheels.visible=n>0
      if(b.taxi)b.taxi.visible=b.taxi.count>0
      if(!n)continue
      upload(b.paint.instanceMatrix,n)
      upload(b.paint.instanceColor,n)
      upload(b.wheels.instanceMatrix,n*2)
      if(b.taxi?.visible)upload(b.taxi.instanceMatrix,b.taxi.count)
    }
  }
  return {draw,list,custom:list.filter(c=>c.model)}
}

// One circuit follows the channel. The other follows the clear corridors of
// two avenues and turns offshore. Use arc length to keep a constant airspeed
// through the end turns and bank smoothly before each one.
function positionFlight(a,elapsed){
  const river=a.kind==='rescue',radius=river?44:52,length=river?1220:853
  const turn=radius*PI,leg=length+turn
  const d=((river?469:215)+elapsed*a.speed)%(leg*2)
  const half=d>=leg?-1:1,local=d%leg
  const angle=Math.max(0,local-length)/radius
  const x=half*(Math.min(length,local)-length/2+radius*Math.sin(angle))
  const z=half*radius*Math.cos(angle)
  const bank=.365*T.MathUtils.smoothstep(Math.min(local-length+17,leg-local+17),0,34)
  const ease=local<17?.365*T.MathUtils.smoothstep(17-local,0,34):bank
  const p=a.root.position,vel=a.velocity
  if(a.reserve){
    // Opposite bank, clear of the rescue lanes and the west flight deck.
    const t=elapsed*a.speed/318+.52
    p.set(318*Math.sin(t),133+14*Math.sin(t*2),-520+212*Math.cos(t))
    vel.set(Math.cos(t),28/318*Math.cos(2*t),-212/318*Math.sin(t))
  }else if(river){
    const wave=.5+.5*Math.cos(x*2*PI/416)
    p.set(x,61+30*wave*wave,z)
    vel.set(half*Math.cos(angle),0,-half*Math.sin(angle))
  }else{
    const along=x+443
    p.set(52-z,104+51*Math.exp(-((along-30)**2)/20500)+7*Math.sin(along*.019),along)
    vel.set(half*Math.sin(angle),0,half*Math.cos(angle))
  }
  vel.multiplyScalar(a.speed)
  a.root.rotation.set(.061+.013*Math.sin(elapsed*1.7),Math.atan2(vel.x,vel.z),a.reserve?-.205:-ease,'YXZ')
}

export function createFleet(scene,group,cars,bridges,added,paint,glass){
  const road=traffic(scene,group,cars,paint,glass)
  const windows=glass.clone()
  windows.vertexColors=true
  windows.onBeforeCompile=glass.onBeforeCompile
  const aircraft=['rescue','skyline','rescue'].map((kind,index)=>{
    const i=kind==='skyline',reserve=index===2
    const model=helicopter(kind,windows)
    group.add(model.root)
    if(model.preflight)(scene.userData.flightPrograms??=[]).push(model.preflight)
    const length=i?6.37:7.413
    const volumes=[[0,0,0,i?.982:1.123],[0,0,-1.13,.91],[0,-.045,1.12,i?.81:1.023],
      [0,-.2,i?1.84:2.069,i?.617:.752],[0,.336,-2.059,.586],
      [0,i?1.216:1.364,-length,.751],[0,.957,0,.62]]
    for(let j=2.76;j<length-.5;j+=.55)volumes.push([0,.447+j*.098,-j,.397])
    return {...model,kind,volumes,reserve,id:-40001-index,speed:reserve?26:i?21:23,velocity:new V(),age:0,health:0,rot:0,hit:0}
  })
  const axis=new V(),sphere=new T.Sphere(),beam=new T.Ray(),contact=new V()
  function volume(a,[x,y,z,r],margin){
    sphere.center.set(x,y,z).applyQuaternion(a.root.quaternion).add(a.root.position)
    sphere.radius=r+margin
    return sphere
  }
  function ray(origin,dir,maxDist,radius=0){
    let result=null
    beam.set(origin,dir)
    for(const a of aircraft){
      if(!a.root.visible||a.health<=0||beam.distanceSqToPoint(a.root.position)>(9+radius)**2||
        origin.distanceToSquared(a.root.position)>(maxDist+9+radius)**2)continue
      for(const hit of a.volumes){
        if(!beam.intersectSphere(volume(a,hit,radius),contact))continue
        const distance=origin.distanceTo(contact)
        if(distance>maxDist)continue
        const normal=axis.copy(contact).sub(sphere.center).normalize()
        if(normal.dot(dir)>=0)continue
        result={id:a.id,normal:normal.clone(),point:contact.clone(),distance}
        maxDist=distance
      }
    }
    return result
  }
  function damage(p,radius){
    let n=0
    for(const a of aircraft){
      if(!a.root.visible||a.health<=0||a.root.position.distanceToSquared(p)>(radius+9)**2)continue
      if(!a.volumes.some(v=>volume(a,v,radius+.025).containsPoint(p)))continue
      n++
      a.hit=1
      a.health=Math.max(0,a.health-Math.max(1,radius))
      if(!a.health){
        a.age=0
        a.velocity.multiplyScalar(.63)
        a.velocity.y=-2
        scene.userData.onWreck?.(p.clone(),a.root.position)
      }
    }
    return n
  }
  function down(a,dt,ground){
    const p=a.root.position,v=a.velocity
    if(!a.crashed){
      v.x*=Math.exp(-dt*.61)
      v.z*=Math.exp(-dt*.61)
      v.y-=dt*15.3
      p.addScaledVector(v,dt)
      a.root.rotation.y+=dt*Math.min(2,a.age*1.04)
      a.root.rotation.z=T.MathUtils.lerp(a.root.rotation.z,.24+.143*Math.cos(a.age*3),1-Math.exp(-4*dt))
      a.root.rotation.x=.175+.068*Math.sin(a.age*2)
      if(p.y>19)return
      let level=ground(p.x,p.z)
      if(Math.abs(p.z)<190&&Math.abs(p.x-Math.round(p.x/416)*416)<10){
        for(const b of bridges){
          if(b.dead||b.w!==20||Math.abs(b.x-p.x)>10||Math.abs(b.z-p.z)>b.d*.5)continue
          level=Math.max(level,b.y+1+b.slope*(p.z-b.z))
        }
      }
      if(p.y>level+1.5)return
      p.y=level+1.5
      a.crashed=true
      a.wet=level<=-4.9
      a.age=0
      const hit=new V(p.x,level,p.z)
      if(a.wet)scene.userData.onRiverImpact?.(hit,7,true)
      else scene.userData.onFloorImpact?.(hit,9,axis.set(v.x,0,v.z).normalize(),true,true)
      scene.userData.onBridgeImpact?.(hit,7,a.wet)
      a.rotor.visible=false
    }else{
      const duration=a.wet?3:12
      if(a.wet)p.y-=dt*1.88
      else a.root.scale.setScalar(1-T.MathUtils.smoothstep(a.age,9,duration))
      if(a.age>=duration)a.root.visible=false
    }
  }
  function update(dt,elapsed,ground){
    road.draw()
    for(const a of aircraft){
      if(a.reserve&&!scene.userData.classicFlight){a.root.visible=false;continue}
      if(!a.root.visible){
        if(!scene.userData.classicFlight)continue
        a.crashed=a.wet=false
        a.root.visible=a.rotor.visible=true
        a.health=4;a.age=a.hit=0
        a.root.scale.setScalar(1)
      }
      a.hit=Math.max(0,a.hit-dt*3)
      if(a.health){
        positionFlight(a,elapsed)
        a.root.rotation.z+=a.hit*.117
      }else{
        a.age+=dt
        down(a,dt,ground)
      }
      a.rot+=(a.health?1:a.crashed?0:Math.exp(-a.age*.31))*dt*(a.kind==='rescue'?22.4:28.2)
      a.rotor.rotation.y=a.rot
      a.fan.rotation.x=-a.rot*3.2
      a.detail?.(scene.userData.crowdCamera)
    }
  }
  function reset(){
    for(const a of aircraft){
      a.crashed=a.wet=false
      a.root.visible=a.rotor.visible=true
      a.health=4
      a.root.scale.setScalar(1)
      a.age=a.rot=a.hit=0
    }
    for(const car of road.list)car.turn=0
    update(0,0)
  }
  function stats(){
    return {added,total:cars.length,moving:cars.filter(c=>c.moving&&!c.wreck&&!c.toss&&!c.dead).length,
      vehicles:road.custom.filter(c=>!c.dead).map(c=>({id:c.id,kind:c.model,x:c.x,y:c.y,z:c.z,heading:c.heading,speed:c.moving&&!c.toss&&!c.wreck?(c.drive??c.speed):0,wreck:!!c.wreck})),
      helicopters:aircraft.filter(a=>!a.reserve||scene.userData.classicFlight).map(a=>({id:a.id,kind:a.kind,health:a.health,landed:a.crashed,visible:a.root.visible,position:a.root.position.toArray()}))}
  }
  reset()
  function separate(p,v){
    for(const a of aircraft){
      if(!a.root.visible||a.health<=0||p.distanceToSquared(a.root.position)>121)continue
      for(const h of a.volumes)pushSphere(p,v,volume(a,h,0))
    }
  }
  return {ray,damage,update,reset,stats,separate}
}
