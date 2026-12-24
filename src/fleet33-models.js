import * as T from 'three'
import {craft,poseCraft} from './fleet33-craft.js'
export const channelCount=20
const {PI,sin,cos,min,max}=Math
const TAU=2*PI
const carbon=0x3c393d,rubber=0x201e26,shale=0x98969a,silver=0xccc6bd,pearl=0xbcbcc1,
      brass=0x967c51,trim=0xe7d59b,core=0xfffbea,black=0x150f24
const palette={
 spear:[0x817765,0x60baff],blade:[0x76565d,0xc17bff],archer:[0x617071,0x5de6cf],
 bike:[0x9d3165,0xff418c],fighter:[0x4c3a72,0xaf82ff],capital:[0x60456d,0xff63b9]
}

// Each panel belongs to one rigid frame. Duplicate vertices only at material
// borders or hard edges so even the distant mesh keeps the plated silhouette.
export function kit33(kind,fine){
 const pos=[],norm=[],part=[],idx=[],tint=[]
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 const colors=new Map(),[dye,glow]=palette[kind]
 let bone=0
 const joint=i=>{bone=i}
 function panel(points,paint,light=0,metal=paint===rubber?.02:paint===pearl?.52:.9){
   a.fromArray(points[0]);b.fromArray(points[1]).sub(a);c.fromArray(points[2]).sub(a)
   b.cross(c)
   if(b.lengthSq()<1e-14)return
   b.normalize()
   let col=colors.get(paint)
   if(!col){col=new T.Color(paint);colors.set(paint,col)}
   const at=pos.length/3
   for(const p of points){
     pos.push(p[0],p[1],p[2]);norm.push(b.x,b.y,b.z)
     tint.push(col.r,col.g,col.b);part.push(bone,light,metal)
   }
   for(let j=2;j<points.length;j++)idx.push(at,at+j-1,at+j)
 }
 const sides=(count)=>fine?count:min(6,count)
 function wrap(rows,colors,light,caps){
   const n=rows[0].length
   for(let i=1;i<rows.length;i++){
     const x=rows[i-1],y=rows[i],mat=Array.isArray(colors)?colors[i-1]??colors[0]:colors
     for(let k=0;k<n;k++){
       const next=(k+1)%n
       panel([x[k],x[next],y[next],y[k]],mat,light)
     }
   }
   if(caps){
     panel(rows[0].slice().reverse(),Array.isArray(colors)?colors[0]:colors,light)
     panel(rows.at(-1),Array.isArray(colors)?colors.at(-1):colors,light)
   }
 }
 // Loft stations [axial position, half-width, half-depth, x offset, depth offset].
 function shell(alongZ,paint,stations,n=8,light=0,phase=.5){
   n=sides(n)
   const rows=[]
   for(const [u,w,h,x=0,v=0] of stations){
     const ring=[]
     for(let i=0;i<n;i++){
       const theta=(i+phase)*TAU/n
       ring.push(alongZ?[x+w*cos(theta),v+h*sin(theta),u]:[x+w*cos(theta),u,v-h*sin(theta)])
     }
     rows.push(ring)
   }
   wrap(rows,paint,light,true)
 }
 function bar(start,end,r,paint,r2=r,n=6,light=0){
   const d=new T.Vector3(...end).sub(new T.Vector3(...start)).normalize()
   const u=(Math.abs(d.y)<.96?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).cross(d).normalize()
   const v=d.clone().cross(u)
   n=sides(n)
   const rows=[[],[]]
   for(let i=0;i<n;i++){
     const t=(i+.5)*TAU/n
     const p=u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t))
     rows[0].push([start[0]+p.x*r,start[1]+p.y*r,start[2]+p.z*r])
     rows[1].push([end[0]+p.x*r2,end[1]+p.y*r2,end[2]+p.z*r2])
   }
   wrap(rows,paint,light,true)
 }
 function gem(center,w,h,d,paint,light=0,n=6){
   const [x,y,z]=center
   n=sides(n)
   const low=[x,y-h,z],high=[x,y+h,z]
   const ring=t=>[x+w*cos(t*TAU/n),y,z-d*sin(t*TAU/n)]
   for(let j=0;j<n;j++){
     const p=ring(j),q=ring(j+1)
     panel([low,q,p],paint,light)
     panel([p,q,high],paint,light)
   }
 }
 function crest(verts,depth,paint,edge,light=0){
   // A narrow bevel around a shield-shaped convex relief facing the camera.
   const middle=verts.reduce((m,p)=>m.map((v,k)=>v+p[k]/verts.length),[0,0,0])
   const lip=verts.map(p=>[p[0]*.78+middle[0]*.22,p[1]*.78+middle[1]*.22,p[2]-depth])
   const h=new T.Vector3().fromArray(verts[1]).sub(a.fromArray(verts[0])).cross(c.fromArray(verts[2]).sub(a))
   if(h.z>0){verts.reverse();lip.reverse()}
   for(let i=0;i<verts.length;i++){
     const n=(i+1)%verts.length
     panel([verts[i],verts[n],lip[n],lip[i]],edge,light)
   }
   panel(lip,paint,light)
   panel(verts.slice().reverse(),edge,light)
 }
 return {fine,pos,norm,part,tint,idx,dye,glow,bar,gem,crest,shell,joint,panel,
   plate:(p,r,n=8,l=0,z=.5)=>shell(false,p,r,n,l,z),pod:(p,r,n=8,l=0,z=.5)=>shell(true,p,r,n,l,z)}
}
export function buildUnit(kind,fine){
 const g=kit33(kind,fine)
 if(kind==='bike'||kind==='fighter'||kind==='capital')craft(g,kind)
 else infantry(g,kind)
 return g
}
export function poseUnit(b,u,t,death,step=t*8){
 if(u.kind==='bike'||u.kind==='fighter'||u.kind==='capital')poseCraft(b,u,t,death)
 else gait(b,u,t,death,step)
}
// Iridescent articulated armour. Sloped shell joints expose a contrasting
// inner membrane; the same shapes and pivots are used at both detail levels.
function infantry(g,kind){
 const {fine,plate,pod,crest,bar,gem,joint,dye,glow}=g
 const spear=kind==='spear',blade=kind==='blade',archer=kind==='archer'
 const weight=spear?1.09:blade?1:.91
 joint(1)
 plate([carbon,shale,rubber,carbon],[[1.04,.156,.14],[1.17,.302,.23],[1.31,.261,.211],[1.42,.19,.156],[1.78,.285,.18]])
 if(fine){
   for(let i=0;i<4;i++){
     const y=1.28+.087*i,r=.197+i*.009
     plate([shale,carbon],[[y,r,.163],[y+.028,r+.04,.198],[y+.09,r-.006,.181]])
     gem([0,y+.024,-.191],.068,.022,.011,trim,.32,4)
   }
 }
 plate([shale,carbon,dye,silver],[[1.51,.19,.174],[1.72,.347*weight,.254],[1.9,.45*weight,.261],[2.015,.3,.2],[2.057,.172,.158]],10)
 plate(carbon,[[1.98,.129,.15],[2.178,.128,.132]])
 crest([[0,1.51,-.246],[.157,1.287,-.216],[.116,.901,-.18],[0,.852,-.17],[-.116,.901,-.18],[-.157,1.287,-.216]],.057,dye,brass)
 if(fine){
   crest([[0,1.409,-.319],[.127,1.286,-.288],[.058,1.063,-.253],[0,1.018,-.249],[-.058,1.063,-.253],[-.127,1.286,-.288]],.016,shale,brass)
   for(let s of [-1,1]){
     bar([s*.085,1.86,-.287],[s*.288,1.981,-.213],.024,carbon,.036)
     for(let i=0;i<3;i++)gem([s*(.092+.048*i),1.914+.021*i,-.277+.014*i],.021,.021,.019,carbon,0,6)
     bar([s*.044,1.815,-.286],[s*.144,1.706,-.275],.022,shale,.018)
     bar([s*.138,1.705,-.264],[s*.397,1.864,-.139],.029,brass,.014)
   }
 }
 // Scalloped breast plates lock against a ribbed collar.
 for(const s of [-1,1]){
   const w=weight*s
   crest([[.017*w,1.81,-.254],[.133*w,2.025,-.18],[.415*w,1.93,-.068],[.346*w,1.795,-.179],[.118*w,1.655,-.228]],.06,pearl,brass)
   if(fine){
     for(let i=0;i<3;i++){
       const y=1.54-i*.09
       crest([[s*.018,y+.065,-.208],[s*(.312-i*.03),y+.19,-.141],[s*(.213-i*.016),y+.031,-.163],[s*.071,y-.042,-.193]],.026,i===0?dye:shale,silver)
     }
     bar([.109*w,1.83,-.282],[.302*w,1.929,-.205],.022,glow,.008,4,2.6)
     bar([s*.09,1.625,.178],[s*.164,1.952,.217],.035,brass,.045)
   }
   // Layered vanes stand proud behind the shoulders.
   bar([s*.145,1.74,.116],[s*.24,1.997,.225],.126,dye,.079)
   bar([s*.237,1.96,.205],[s*(blade?.42:.306),blade?2.18:2.124,.334],.083,brass,.009,5)
   bar([s*.13,1.866,.197],[s*.219,1.984,.284],.042,glow,.022,5,2)
 }
 gem([0,1.783,-.277],.058,.121,.052,brass,0,4)
 gem([0,1.785,-.33],.025,.039,.025,glow,3.8,4)
 gem([0,1.803,.207],.101,.208,.069,glow,2.2,4)
 joint(2)
 // A convex smoked face with a broken, luminous visor under a rearward crown.
 plate([rubber,black,shale,dye],[[2.053,.091,.083,0,-.116],[2.17,.168,.169,0,-.093],[2.324,.217,.228,0,-.056],[2.461,.183,.208,0,.03],[2.516,.082,.141,0,.079]],10)
 plate([brass,brass,shale,shale,shale,shale],[[2.309,.212,.242,0,-.064],[2.354,.219,.254,0,-.052],[2.401,.221,.249,0,-.031],[2.451,.199,.221,0,-.026],[2.491,.171,.187,0,-.018],[2.526,.117,.127,0,-.011],[2.544,.042,.053,0,-.003]],16)
 gem([0,2.307,-.298],.055,.084,.051,brass,0,4)
 for(const s of [-1,1]){
   bar([s*.033,2.288,-.29],[s*.171,2.344,-.212],.018,glow,.024,5,3.8)
   bar([s*.015,2.322,-.31],[s*.158,2.403,-.217],.046,brass,.041,6)
   bar([s*.158,2.403,-.217],[s*.198,2.493,.034],.044,brass,.025)
   bar([s*.184,2.425,-.041],[s*.133,2.555,.154],.041,brass,.017)
   if(fine){
     bar([s*.219,1.975,.014],[s*.173,2.318,-.019],.116,carbon,.076,8)
     for(let k=0;k<7;k++){
       const y=2.002+k*.04,x=s*(.213-k*.006)
       bar([x,y,.049],[x,y-.025,-.141],.053,k%2?carbon:brass,.046)
       bar([x+s*.025,y-.013,-.118],[x+s*.027,y-.026,-.143],.021,shale,.023,4)
     }
     for(let k=0;k<3;k++){
       const x=s*(.014+.03*k)
       bar([x,2.212,-.268+.011*k],[x*.74,2.064+k*.023,-.219],.018,shale,.007,4)
     }
   }
   bar([s*.152,2.284,-.206],[s*.068,2.051,-.231],.054,silver,.009,5)
   if(spear)bar([s*.167,2.38,-.049],[s*.127,2.567,.155],.059,brass,.014,6)
   else if(blade)bar([s*.17,2.32,-.019],[s*.374,2.415,.249],.083,dye,.01)
   else bar([s*.119,2.395,.05],[s*.096,2.589,.496],.114,pearl,.024)
   if(fine){
     bar([s*.156,2.207,-.21],[s*.079,2.128,-.233],.018,glow,.008,4,1.8)
     bar([s*.182,2.318,-.048],[s*.238,2.318,-.048],.089,dye,.078,8)
     bar([s*.235,2.318,-.048],[s*.246,2.318,-.048],.052,glow,.036,8,2)
     bar([s*.176,2.39,.161],[s*.166,2.241,.214],.039,carbon,.009,6)
   }
 }
 bar([0,2.328,-.324],[0,2.422,-.234],.027,trim,.006,5)
 for(const s of [1,-1]){
   const i=s===1?3:10
   joint(i)
   const x=.53*s
   gem([.427*s,1.91,.014],.183,.18,.19,rubber)
   bar([.43*s,1.921,.026],[x,1.492,.053],.149,carbon,.101)
   plate([shale,dye,brass,pearl],[[1.768,.106,.141,x],[1.879,.194*weight,.229,.503*s],[1.975,.185,.213,.477*s],[2.004,.175,.21,.468*s],[2.078,.093,.149,.438*s]],8)
   bar([x,1.88,-.204],[.651*s,1.973,-.098],.024,glow,.017,4,2.3)
   if(fine){
     bar([.505*s,1.771,.042],[x,1.566,.05],.146,dye,.112)
     bar([.629*s,1.71,.05],[.619*s,1.565,.045],.024,silver,.014)
     if(spear)bar([.565*s,1.879,.046],[.641*s,2.011,.141],.101,pearl,.041)
   }
   joint(i+1)
   gem([x,1.485,.052],.132,.136,.129,rubber)
   bar([x,1.485,.052],[x,1.364,-.374],.1,shale,.068)
   pod([brass,dye,silver],[[ -.343,.085,.095,x,1.376],[-.273,.108,.122,x,1.392],[-.109,.147,.148,x,1.439],[.046,.117,.127,x,1.485]])
   if(fine){
     bar([x+.122*s,1.472,.016],[x+.094*s,1.423,-.295],.023,glow,.007,4,3.1)
     bar([x,1.47,.012],[x+.121*s,1.504,.235],.071,pearl,.005)
     bar([x+.11*s,1.485,.052],[x+.149*s,1.485,.052],.057,brass,.044,8)
   }
   joint(i+2)
   gem([x,1.353,-.411],.106,.108,.137,carbon)
   if(fine)for(let k=-1;k<=1;k++)bar([x+.058*s,1.398+k*.044,-.392],[x+.054*s,1.361+k*.044,-.516],.027,silver,.018,5)
   // Class reads through silhouette, held-pose timing and a shared energy dye.
   if(spear&&s===1){
     bar([x,.312,-.075],[x,2.383,-.777],.03,shale,.045)
     bar([x,2.252,-.73],[x,2.582,-.845],.081,brass,.049)
     bar([x,2.45,-.8],[x,2.962,-.978],.058,glow,.006,5,4)
     for(const a of [-1,1]){
       bar([x,2.381,-.758],[x+a*.147,2.541,-.819],.04,pearl,.061,5)
       bar([x+a*.147,2.541,-.819],[x+a*.052,2.889,-.95],.061,dye,.006,5)
     }
     bar([x,.269,-.079],[x,.432,-.114],.053,glow,.028,5,2.1)
   }else if(blade){
     bar([x,1.325,-.41],[x+s*.21,1.431,-.707],.083,brass,.085,6)
     bar([x+s*.172,1.42,-.661],[x+s*.296,1.748,-1.419],.117,silver,.014,5)
     bar([x+s*.226,1.362,-.652],[x+s*.32,1.747,-1.441],.028,glow,.005,7,3.8)
   }else if(archer&&s===-1){
     gem([x,1.359,-.542],.079,.146,.11,glow,3)
     for(const a of [-1,1]){
       bar([x,1.354,-.499],[x,1.354+a*.306,-.695],.049,brass,.075)
       bar([x,1.354+a*.306,-.695],[x,1.354+a*.69,-.445],.075,pearl,.035)
       bar([x,1.354+a*.69,-.445],[x,1.354+a*.89,-.511],.053,dye,.005)
       bar([x,1.354,-.54],[x,1.354+a*.826,-.497],.012,glow,.007,4,2.7)
     }
   }
   joint(i+3)
   bar([s*.162,1.143,.016],[s*.214,.681,-.077],.151,rubber,.121)
   plate([carbon,dye,shale],[[.695,.104,.121,s*.212,-.08],[.789,.13,.159,s*.208,-.059],[1.023,.166,.183,s*.172,-.016],[1.129,.156,.159,s*.162]],8)
   if(fine){
     for(let k=0;k<3;k++)bar([s*.273,1.02-k*.066,-.137],[s*.139,.982-k*.066,-.18],.043,brass,.034,5)
     bar([s*.298,1.087,-.03],[s*.317,.79,-.077],.06,pearl,.032)
     bar([s*.302,1.031,-.109],[s*.298,.828,-.155],.022,brass,.01,4)
   }
   joint(i+4)
   gem([s*.217,.667,-.06],.138,.147,.147,rubber)
   if(fine){
     plate([brass,pearl,pearl,pearl,brass],[
      [.524,.049,.051,s*.234,-.125],[.58,.089,.073,s*.228,-.135],
      [.641,.123,.082,s*.218,-.141],[.711,.128,.093,s*.213,-.139],
      [.767,.091,.072,s*.208,-.139],[.799,.056,.031,s*.206,-.115]
     ],10)
     for(let k=0;k<4;k++){
       const y=.224+k*.055
       bar([s*.291,y,.129],[s*.271,y+.043,.157],.088,carbon,.096)
     }
     bar([s*.296,.602,-.152],[s*.328,.718,-.162],.046,brass,.058)
     bar([s*.326,.636,-.16],[s*.349,.711,-.154],.023,dye,.036)
     bar([s*.298,.241,-.056],[s*.234,.513,-.131],.076,brass,.086)
   }else gem([s*.217,.682,-.174],.126,.165,.082,pearl)
   plate([carbon,dye,silver],[[.17,.071,.089,s*.296,.049],[.31,.09,.133,s*.277,.062],[.535,.136,.16,s*.24,.01],[.616,.121,.121,s*.223,-.053]],8)
   bar([s*.24,.561,-.139],[s*.298,.245,-.069],.032,glow,.012,4,2.7)
   if(fine)bar([s*.232,.542,.084],[s*.311,.4,.304],.071,brass,.005)
   joint(i+5)
   pod([silver,shale,carbon],[[-.272,.077,.034,s*.301,.047],[-.143,.126,.069,s*.298,.07],[.052,.114,.139,s*.291,.141],[.154,.089,.059,s*.292,.08]])
   if(fine)for(const a of [-1,1])bar([s*.301+a*.062,.078,-.143],[s*.307+a*.086,.035,-.34],.041,brass,.016,5)
   joint(i+6)
   bar([s*.203,1.253,.025],[s*.365,.9,.163],.116,dye,.059)
   if(fine){
     bar([s*.223,1.244,.028],[s*.428,.898,.171],.069,silver,.024,5)
     bar([s*.289,1.186,-.017],[s*.387,.98,.088],.019,glow,.009,4,1.5)
   }
 }
}

const rot=new T.Euler(0,0,0,'YXZ'),pivot=new T.Vector3()
const {smoothstep}=T.MathUtils
export function bend(m,parent,x,y,z,rx=0,ry=0,rz=0){
 m.makeRotationFromEuler(rot.set(rx,ry,rz,'YXZ'))
 pivot.set(x,y,z).applyMatrix4(m)
 m.setPosition(x-pivot.x,y-pivot.y,z-pivot.z)
 if(parent)m.premultiply(parent)
 return m
}
const legA=Math.hypot(.476,.076),legB=Math.hypot(.487,.109)
const bindA=Math.atan2(.076,.476),bindB=Math.atan2(-.109,.487)
function gait(b,u,t,death,step){
 const seed=u.seed||0
 const run=smoothstep(Math.abs(u.speed||0),0,3.8)*(1-death)*(1-smoothstep(u.attack||0,0,.24))
 const breath=sin(t*3.1+seed)
 const a=u.attack||0,pain=u.flash||0
 const thrust=smoothstep(a,.21,.49)*(1-smoothstep(a,.54,.91))
 const wind=smoothstep(a,0,.24)*(1-smoothstep(a,.27,.46))
 const aim=smoothstep(a,.02,.28)*(1-smoothstep(a,.58,1))
 const fall=smoothstep(death,0,.85)
 const spear=u.kind==='spear',blade=u.kind==='blade'
 const drive=sin(step)*run*(1-thrust*.6)
 const twist=spear?.42*(thrust-wind):blade?.58*(sin(2*PI*a))*aim:.51*aim
 const lean=-.19*run-.28*thrust+.09*wind+.04*breath+.34*pain-.84*fall
 const bounce=run*(.054*Math.abs(cos(step))-.161)-.114*thrust-.58*fall
 b[0].makeTranslation(.042*drive,bounce,.08*wind-.21*thrust)
 bend(b[1],b[0],0,1.19,0,lean,twist+.25*drive,-.07*drive-.31*fall)
 bend(b[2],b[1],0,2.14,-.035,(u.pitch||0)*.62-lean*.75-.34*fall,.087*sin(t*1.67+seed)-.76*twist-.25*drive,.085*pain)
 for(let s=1;s>=-1;s-=2){
   const i=s===1?3:10,x=.53*s
   let arm=-.42*s*drive+.05*breath-.12*run,y=.12*s,wrist=0,elbow=.13+.22*run
   if(spear&&s===1){
     arm=.54*arm+1.06*thrust-.54*wind
     elbow-=1.12*thrust+.32*wind
     wrist=(-1.28-lean)*thrust-.58*wind-.36*run-arm-elbow
     y-=.43*thrust
   }else if(blade){
     const phase=s>0?a:a-.13
     const cross=smoothstep(phase,.29,.51)*(1-smoothstep(phase,.6,.87))
     const pull=smoothstep(phase,0,.21)*(1-smoothstep(phase,.26,.42))
     arm+=.88*pull+.96*cross
     y+=s*(-.84*pull+1.18*cross)
     elbow-=.56*cross
     wrist=.07-.39*cross-.32*pull
   }else if(!spear){
     arm+=s===1?.59*aim:1.123*aim
     y+=s===1?.85*aim:.51*aim
     elbow+=s===1?.29*aim-.3*thrust:-1.01*aim
     wrist=-arm-elbow+(s===-1?-.22*(1-aim):0)
   }else arm+=.45*wind-.57*thrust
   bend(b[i],b[1],.421*s,1.91,.013,arm-.41*fall,y,s*(.092+.18*pain+.05*breath))
   bend(b[i+1],b[i],x,1.485,.052,elbow-.92*fall)
   bend(b[i+2],b[i+1],x,1.353,-.411,wrist,0,s*.044*breath+(spear&&s===1?-.22*(1-thrust):0))
   const kick=max(0,s*cos(step))*run
   // Two-link solve in the sagittal plane. Sinusoidal advance, then a flat
   // stance while the other heel clears the road. Bind-pose angles differ.
   const dz=-.033+.476*drive*s+.292*thrust*s+.089*fall
   const dy=.963+bounce-.217*kick*kick
   const d=min(Math.sqrt(dy*dy+dz*dz),legA+legB-.0001)
   const hip=Math.atan2(dz,dy)+Math.acos((legA*legA+d*d-legB*legB)/(2*legA*d))-bindA
   const knee=bindA-bindB-Math.acos((d*d-legA*legA-legB*legB)/(2*legA*legB))
   bend(b[i+3],b[0],s*.162,1.143,.016,hip)
   bend(b[i+4],b[i+3],s*.216,.667,-.06,knee)
   bend(b[i+5],b[i+4],s*.29,.18,.049,-hip-knee+.16*kick*kick)
   bend(b[i+6],b[0],s*.201,1.26,.025,min(-.03,.31*hip)-.17*run-.12*thrust,0,s*(.035*breath+.11*run))
 }
}
