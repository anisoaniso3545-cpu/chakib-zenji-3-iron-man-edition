import * as T from 'three'
const {sin,cos,min,max,PI}=Math
const twist=new T.Euler(0,0,0,'YXZ'),shift=new T.Vector3(),world=new T.Matrix4()
const times=new WeakMap(),masks=new WeakMap()
const {smoothstep}=T.MathUtils
// The sockets and visual rig share their spline. Body hit tests read this
// without per-frame allocations or a GPU readback.
const station=i=>i===0?-30.75:-24.25+(i-1)*5.8
function vertebra(m,i,t){
 const v=i/11,amp=v*(.49+.51*v),q=t*1.6-4.8*v,r=t*1.35-7.1*v+.4
 const x=8.4*amp*sin(q),y=4.2*amp*cos(r)
 const dx=8.4*((.49+1.02*v)*sin(q)-4.8*amp*cos(q))/64
 const dy=4.2*((.49+1.02*v)*cos(r)+7.1*amp*sin(r))/64
 const z=station(i),rx=-Math.atan(dy),ry=Math.atan(dx)
 m.makeRotationFromEuler(twist.set(rx,ry,.116*sin(q)*v,'YXZ'))
 shift.set(0,0,z).applyMatrix4(m)
 return m.setPosition(x-shift.x,y-shift.y,z-shift.z)
}
function socket(u,i,x,y,z,out){
 vertebra(world,i,times.get(u)??(u.seed||0))
 return out.set(x,y,z).applyMatrix4(world)
    .applyEuler(twist.set(u.pitch||0,u.yaw||0,u.roll||0,'YXZ')).add(u.pos)
}
export function fleetSpine33(u,index,out=new T.Vector3()){
 const k=min(11,max(0,index))
 return socket(u,k,0,0,station(k),out)
}
export function fleetBay33(u,side=1,index=0,out=new T.Vector3()){
 const k=min(2,max(0,index))
 return socket(u,3+k*2,(side<0?-1:1)*(9-k*.58),-1.6,station(3+k*2),out)
}
function pivot(m,parent,x,y,z,rx=0,ry=0,rz=0){
 m.makeRotationFromEuler(twist.set(rx,ry,rz,'YXZ'))
 shift.set(x,y,z).applyMatrix4(m)
 m.setPosition(x-shift.x,y-shift.y,z-shift.z)
 return m.premultiply(parent)
}
// The same thresholds are consulted by the live rig, hit tests and wreck simulation.
export function gone34(u,k){
 const d=u.damage||0
 return k===14?d>=.34:k===13?d>=.63:k===17?d>=.75:k===18?d>=.88:false
}
export function poseCraft(b,u,t,death){
 const f=t+(u.seed||0),a=u.attack||0,pulse=sin(PI*a),hit=u.flash||0
 if(u.kind==='capital'){
   times.set(u,f)
   const damage=u.damage||0
   let state=masks.get(u)
   if(!state||t<state.t||damage<state.last){
     state={t,last:0,cap:null,veil:null}
     masks.set(u,state)
   }
   if(damage>=.34)state.cap??=t
   if(damage>=.63)state.veil??=t
   state.last=damage;state.t=t
   for(let i=0;i<12;i++)vertebra(b[i],i,f)
   const roar=state.veil===null?0:max(0,sin(min(PI,(t-state.veil)*2.65)))
   const mouth=max(.04+.037*sin(f*3),.54*pulse*pulse,.66*roar,.28*hit,.71*death)
   pivot(b[12],b[0],0,-2.16,-29,-mouth)
   b[13].copy(b[0]);b[14].copy(b[0])
   for(let i=0;i<4;i++){
     const side=i%2?1:-1,k=i<2?2:4
     pivot(b[15+i],b[k],6*side,0,station(k),0,side*(.053*sin(f*2-k)-.12*death),side*(.16*cos(f*1.7-k*.57)+.06-death*.89))
   }
   for(let i=13;i<=18;i++)if(gone34(u,i))b[i].makeScale(0,0,0)
 }else{
   b[0].makeTranslation(0,.045*sin(f*5.3),0)
   for(let j=1;j<=3;j++){
     const z=j===1?-.61:1.04
     pivot(b[j],b[0],0,.22,z,-.11*sin(f*4+j)-.19*pulse+.26*hit,.14*cos(f*2+j),.07*cos(f*5))
   }
   for(let s=-1;s<=1;s+=2){
     const x=u.kind==='bike'?.41:1.42
     pivot(b[s===1?4:5],b[0],s*x,0,.2,0,s*.035*sin(f*3),s*(.12*cos(f*2.7)+.4*death))
   }
   b[6].copy(b[0]).scale(shift.set(1,1,1+.12*sin(33*f)+.09*pulse))
 }
}
const bone=0xbfc4c8,skull=0x9ca5b1,hide=0x594a50,ash=0x6a6771,fang=0x68636a
const pitch=0x11121d,voidBlue=0x090814,graphite=0x32313a,steel=0x595860,pewter=0x86828a
const gold=0xb49b65,brass=0x81693f,edge=0xd4c395,bronze=0x7d7155,iris=0x91a0ff,plasma=0x875aff,lens=0xff4933
const widths=[5.3,6.8,7.6,7.5,7.2,6.7,6.4,6,5.6,5.1,4.7,3.8]
// Hollow fluted plates lofted around a partial arc, with a folded rim. The
// bare strips between them are flexible organic tissue and recessed bay doors.
function shell(g,rows,col,n,start=-1.42,end=1.42){
 const ring=rows.map(([z,w,h,y,flare=0])=>{
   const strip=[]
   for(let j=0;j<=n;j++){
     const a=start+(end-start)*j/n
     strip.push([w*sin(a),y+h*cos(a),z+flare*Math.abs(sin(a))])
   }
   return strip
 })
 for(let i=0;i<rows.length;i++){
   const p=ring[i],q=ring[(i+1)%rows.length],color=col[i]??col[0]
   for(let j=0;j<n;j++)g.panel([p[j],q[j],q[j+1],p[j+1]],color)
 }
 for(let j of [0,n]){
   const lid=ring.map(row=>row[j])
   g.panel(j===0?lid.reverse():lid,col[1])
 }
}
// Sculpted cheek foils, dihedral wing sections, and closed dorsal spines.
// Stations contain centre, width and thickness, and optionally bank offset.
// The tangent runs along the station axis. A small ridge splits the broad face.
function foil(g,rows,axis,a,b,c){
 const profiles=[]
 const u=(axis+1)%3,v=(axis+2)%3
 for(const [x,y,z,w,h,bank=0] of rows){
   const ring=[]
   for(const [i,j] of [[1,0],[.82,.64],[.08,1],[-.81,.49],[-1,0],[-.78,-.43],[.06,-.66],[.82,-.51]]){
     const p=[x,y,z]
     p[u]+=i*w;p[v]+=j*h+bank*i
     ring.push(p)
   }
   profiles.push(ring)
 }
 for(let k=1;k<profiles.length;k++){
   const p=profiles[k-1],q=profiles[k]
   for(let j=0;j<8;j++){
     const next=(j+1)%8
     g.panel([p[j],p[next],q[next],q[j]],j===1||j===2?a:j===5||j===6?b:c)
   }
 }
 g.panel(profiles[0].slice().reverse(),c)
 g.panel(profiles.at(-1),c)
}
function helm(g,s){
 const {bar,gem}=g
 // Layered bone appears through the arches of the parted war mask.
 foil(g,[
  [s*1.21,-.74,-37.72,.35,.32,-s*.07],
  [s*1.85,-.37,-37.06,.53,.6,-s*.31],
  [s*2.39,.24,-35.52,.62,.65,-s*.41],
  [s*3.11,.84,-33.16,.54,.79,-s*.37],
  [s*3.49,1.37,-31.63,.43,.63,-s*.32],
  [s*3.86,1.59,-30.33,.16,.27,-s*.22]
 ],2,bone,hide,skull)
 foil(g,[
  [s*1.52,-1.47,-37.38,.22,.21],
  [s*2.19,-1.66,-36.51,.49,.21],
  [s*2.58,-1.26,-34.54,.48,.33],
  [s*3.37,-.92,-32.84,.53,.41],
  [s*3.78,.41,-30,.49,.53],
  [s*4.43,1.05,-28.6,.33,.41]
 ],2,skull,hide,bone)
 for(let i=0;i<4;i++){
   const x=(2.29+.277*i)*s,z=-36.16+i*1.33
   gem([x,.223+i*.444,z],.28,.19,.32,graphite)
   gem([x+s*.093,.263+i*.444,z],.18,.19,.22,pitch)
   bar([s*(3.92+i*.316),-.19,-29.3+i*1.76],[s*(4.17+i*.345),-.28,-29.3+i*1.76],.42,brass,.39,8)
   bar([s*(4.15+i*.345),-.28,-29.3+i*1.76],[s*(4.23+i*.345),-.3,-29.3+i*1.76],.268,pitch,.24,8)
 }
 g.joint(14)
 foil(g,[
  [s*1.21,-.49,-37.87,.31,.33],
  [s*1.89,-.14,-37.36,.63,.61,-s*.24],
  [s*2.7,.32,-35.56,.84,1.11,-s*.31],
  [s*3.03,1.14,-33.86,.88,1.09,-s*.15],
  [s*3.48,2.13,-31.79,.65,.79,-s*.44],
  [s*4.31,2.81,-29.39,.36,.77,-s*.21],
  [s*4.45,3.54,-28.41,.054,.084]
 ],2,gold,bronze,brass)
 foil(g,[
  [s*2.85,-2.61,-34.81,.12,.19],
  [s*2.78,-.36,-35.6,1.27,.69],
  [s*2.61,.91,-35.55,1.31,.53],
  [s*2.28,1.76,-34.36,1.17,.41],
  [s*1.81,2.01,-32.85,.29,.28]
 ],1,brass,gold,edge)
 bar([s*2.41,.75,-35.66],[s*3.45,2.46,-30.16],.33,bronze,.33)
 bar([s*2.41,.88,-35.71],[s*3.45,2.59,-30.16],.187,edge,.19)
 g.joint(0)
}
function wing(g,s,z,L){
 const p=(u,y,v,w,h,d)=>[s*(6+u*L),y,z+v,w,h,d]
 const rows=[p(-.12,-.1,.4,1.47,3.41,.2),p(.14,-.96,.38,1.43,3.87,.65),
   p(.32,-1.24,.51,1.25,4.14,.42),p(.57,-1.43,1.18,.91,3.14,.33),
   p(.82,-1.82,2.41,.63,2.59,.41),p(.96,-2.09,3.71,.51,2.05,.44),
   p(1,-2.51,5.46,.21,.53,.23)]
 foil(g,s<0?rows.reverse():rows,0,pewter,bronze,edge)
 for(let k=0;k<3;k++){
   const m=1-k*.13
   const fins=[p(-.07,-1.04-k*.47,.11+k*2.11,.81,1.9),
     p(.25*m,-1.56-k*.52,1.17+k*2.11,.82,1.94),
     p(.56*m,-2.21-k*.38,1.14+k*2.14,.53,1.93),
     p(.87*m,-2.39-k*.34,3.96+k*1.98,.37,.88),
     p(.99*m,-2.69-k*.3,5.71+k*1.76,.12,.16)]
   foil(g,s<0?fins.reverse():fins,0,steel,graphite,pewter)
 }
}

function head(g){
 const {fine,gem,bar,pod,joint,plate}=g
 joint(0)
 // The luminous palate is visible when the lower jaw opens.
 pod([ash,bone,skull,hide,steel],[[-38,.48,.46,0,-1.95],[-37.68,1.58,1.21,0,-1.57],[-36.23,2.38,1.89,0,-1.09],[-32,3.36,2.51,0,-.17],[-29,4.54,3.56,0,.49],[-23,5.9,5.33,0,.47]],16)
 pod([pitch,hide,pitch],[[-37.7,1.21,.13,0,-2.26],[-35,2.61,.71,0,-2.14],[-30,3.4,1.91,0,-1.84],[-26,4.51,2.59,0,-.83]],12)
 pod(plasma,[[-33,.75,.9,0,-2.58],[-31,1.86,1.89,0,-2.11]],10,1.8)
 for(let s of [-1,1]){
   if(fine)helm(g,s)
   bar([s*1.94,-1.22,-36.92],[s*3.47,.58,-30.37],.53,hide,.73)
   if(!fine)bar([s*1.81,-.48,-36.84],[s*3.31,1.04,-30.37],.66,bone,.85)
   bar([s*2.15,-1.16,-36.87],[s*3.41,.4,-31.74],.36,voidBlue,.46)
   gem([s*2.58,-.54,-35.13],.49,.38,.72,lens,3.4,8)
   if(!fine)bar([s*2.18,-.46,-36.36],[s*3.45,.98,-31.67],.35,skull,.49,9)
   if(!fine)bar([s*2.14,-1.55,-36.21],[s*3.96,-.44,-30.47],.27,bone,.51,8)
   bar([s*3.13,-2.02,-32.82],[s*4.12,-.99,-29.46],.39,brass,.8,8)
   bar([s*3.27,-1.94,-32.81],[s*4.21,-.92,-29.46],.21,edge,.49)
   for(let j=0;j<(fine?8:4);j++){
     const v=j/(fine?8:4),x=s*(4.04+v*1.78),z=-29.8+v*6.28
     bar([x*.97,2.03,z],[x*1.059,-1.15,z+.73],.29,graphite,.443)
     bar([x*1.05,-1.13,z+.58],[x*.75,-4.42,z+1.6],.44,pewter,.28)
     if(fine){
       bar([x*1.065,-1.11,z+.57],[x*1.079,-1.11,z+.57],.31,bronze,.33,9)
       bar([x*.99,1.94,z],[x*1.119,2.66,z+.83],.31,iris,.065,5,1.9)
     }
   }
   if(fine){
     for(let j=0;j<4;j++)gem([s*(1.68+j*.33),.16+j*.317,-35.83+j*1.187],.23,.17,.26,graphite)
     for(let j=0;j<4;j++)bar([s*(.47+.41*j),-.47,-37.32+.34*j],[s*(1.27+.41*j),1.01,-32.36+.56*j],.081,skull,.165)
   }
 }
 joint(12)
 pod([steel,skull,hide,pewter],[[-37.24,1.22,.33,0,-4],[-36.46,1.9,.85,0,-4.35],[-33,3.17,.92,0,-3.93],[-30,3.46,1.33,0,-3.37],[-28,3.62,1.31,0,-2.63]],12)
 pod([bronze,steel],[[-37.17,1.23,.18,0,-4.35],[-35.77,2.32,.81,0,-4.89],[-32.61,1.61,.27,0,-5.61]],8)
 for(let s of [-1,1]){
   bar([s*1.21,-4.72,-36.46],[s*3.1,-3.32,-32.4],.476,steel,.49)
   bar([s*1.34,-4.69,-36.14],[s*2.52,-6.02,-32.16],.48,steel,.15)
   bar([s*1.43,-4.63,-36.62],[s*3.24,-3.26,-32.6],.21,pewter,.25)
 }
 // Hooked, overlapping teeth wrap round the muzzle instead of a flat grille.
 for(let d=0;d<2;d++){
   joint(d===0?0:12)
   const n=fine?12:6
   for(let j=-n;j<=n;j++){
     const theta=(j+.21*d)*1.368/n,x=2.65*sin(theta),q=cos(theta)
     const z=-33.3-4.46*q+d*.53,y=d?-3.31-.709*q:-1.64-.42*q
     const w=fine?.229:.361
     const mid=[x*.999,y+(d?.669:-1.04),z-.21*q]
     const tip=[x*.93,y+(d?1.31:-2.09)+.09*sin(j*4),z+(d?.02:.45)]
     if(fine){
       const start=[x*.92,y+(d?-.33:.5),z+.261]
       const end=[x*.977,y+(d?.998:-1.55),z+(d?-.14:.021)]
       const hook=[start.concat(w*1.17,w),[x,y,z,w*1.03,w*1.11],mid.concat(w*.87,w*.78),end.concat(w*.55,w*.56),tip.concat(.017,.017)]
       foil(g,d?hook:hook.reverse(),1,d?steel:ash,graphite,j%2?steel:fang)
     }else bar([x,y,z],tip,w,steel,.011,4)
   }
 }
 joint(13)
 shell(g,[[-38.43,.63,.36,-1.18,.24],[-37.51,2.24,1.66,-1.1,.42],[-32.61,3.48,3.75,-.29,.95],[-29.69,4.35,4.41,-.09,.63],[-30.06,4.03,4.02,-.24,.63],[-37.65,1.66,1.11,-1.14,.42]],[edge,gold,brass,edge,bronze,bronze],fine?14:6)
 bar([0,-1.3,-38.13],[0,2.13,-33.5],.49,bronze,.83,8)
 for(let s of [-1,1]){
   bar([s*.39,-.61,-38.05],[s*1.9,2.2,-33.66],.31,edge,.19)
   bar([s*1.18,-1.2,-37.56],[s*1.97,-.46,-36.97],.27,pitch,.32)
 }
 joint(14)
 for(let s of [-1,1]){
   if(!fine)pod([edge,gold,bronze],[[-37.64,.18,.18,s*1.39,-.45],[-35.11,.96,1.51,s*2.44,-.16],[-31.14,1.17,1.36,s*3.06,1.59],[-29.4,.51,.31,s*3.63,3.1]],8)
   if(!fine)bar([s*2.49,.43,-35.43],[s*2.97,-2.67,-34.53],.84,gold,.061,7)
   bar([s*2.95,.45,-35.63],[s*3.07,-2.72,-34.66],.31,edge,.027)
   bar([s*3.29,-.16,-35.41],[s*3.39,-.16,-35.41],.398,pitch,.322,8)
   gem([s*3.43,-.16,-35.41],.175,.166,.197,iris,2)
 }
 joint(0)
 shell(g,[[-31.13,3.51,4.01,-.16,1.45],[-30.62,4.69,5.13,-.02,1.04],[-26.92,6.38,6.26,-.21,1.24],[-24,6.65,6,-.19,1.35],[-24.16,6.15,5.45,-.26,1.14],[-30.5,3.38,3.5,-.06,1.29]],[edge,brass,gold,edge,graphite,bronze],fine?14:6)
}

function leviathan(g){
 const {fine,gem,bar,pod,joint}=g
 head(g)
 for(let i=1;i<=11;i++){
   joint(i)
   const z=station(i),w=widths[i],h=w*.84,v=i/11
   const rear=i===11?.44:w-.39
   pod([graphite,pitch,steel],[[z-4.1,w*.736,h*.77],[z-1.6,w*.846,h*.87],[z+2,w*.81,h*.85],[z+4.49,rear*.81,rear*.67]],fine?12:6)
   for(let p=0;p<2;p++){
     const a=z+2.9*p-3.6,j=i===11&&p===1?.47:1,k=w*(i===11&&p===1?.81:1)
     // Dorsal scales overlap like interlocking tiles, exposing a dark lip.
     shell(g,[[a,k*.89,h*.9,.12,.58],[a+1.23,k*1.05,h*1.12,.18,.98],[a+3.99,k*j,h*.993*j,.1,.76],[a+4.12,k*.84*j,h*.88*j,.02,.57],[a+.15,k*.79,h*.78,.02,.57]],[i<4?gold:bronze,p===1?bronze:brass,edge,graphite,steel],fine?10:4,-1.49,1.49)
     shell(g,[[a+.16,k*.84,h*.84,0,1.17],[a+1.29,k*1.06,h*1.064,0,.91],[a+3.98,k*.98*j,h*j,.14,.62],[a+4,k*.818*j,h*.831*j,.09,.57]],[ash,steel,pewter,graphite],fine?10:4,1.54,4.745)
     if(fine){
       for(let s of [-1,1]){
         foil(g,[
          [s*k*.36,h*.94,a+.81,k*.091,h*.068,-s*.21],
          [s*k*.39,h*1.069,a+1.76,k*.164,h*.076,-s*.44],
          [s*k*.47,h*.97,a+2.84,k*.173,h*.086,-s*.43],
          [s*k*.61,h*.817,a+3.99,k*.137,h*.057,-s*.38],
          [s*k*.679,h*.778,a+4.18,k*.076,h*.025,-s*.22]
         ],2,i<4?gold:bronze,steel,edge)
         bar([s*k*.51,h*.953,a+1.91],[s*k*.707,h*.736,a+3.89],.189,graphite,.094,5)
         bar([s*k*.779,h*.711,a+1.911],[s*k*.918,h*.472,a+3.69],.31,brass,.201,5)
         bar([s*k*.792,h*.73,a+1.918],[s*k*.933,h*.498,a+3.69],.21,pitch,.115,5)
       }
       bar([0,h*.99,a+1.21],[0,h*1.23,a+3.31],.68,bronze,.09,6)
       for(let s of [-1,1]){
         bar([s*k*.24,h*1.067,a+1.31],[s*k*.6,h*.82,a+3.61],.258,edge,.15,5)
         bar([s*k*.93,-h*.43,a+1.84],[s*k*.75,-h*.77,a+2.17],.299,pewter,.12)
         gem([s*k*.78,-h*.74,a+2.266],.245,.34,.34,iris,2)
       }
     }
   }
   for(let s of [-1,1]){
     bar([s*.84*w,h*.51,z-2.24],[s*.95*w,h*.393,z+.44],.52,graphite,.55)
     bar([s*.919*w,h*.515,z-2.16],[s*1.012*w,h*.411,z+.34],.24,iris,.135,5,1.75)
     if(fine){
       bar([s*.81*w,-h*.24,z+.32],[s*.96*w,-h*.16,z+3.32],.59,pitch,.49)
       bar([s*.789*w,-h*.24,z+.32],[s*1.021*w,-h*.17,z+3.36],.21,iris,.09,5,2.4)
     }
     if(i===3||i===5||i===7){
       // Paired recessed launch cavities below the armour ridge.
       const x=w*s
       bar([x*.72,-1.42,z],[x*1.108,-1.42,z],2.42,bronze,2.15,10)
       bar([x*1.01,-1.42,z],[x*1.13,-1.42,z],2.05,iris,1.95,10,1.75)
       bar([x*1.119,-1.42,z],[x*1.14,-1.42,z],1.84,pitch,1.75,10)
       gem([x*1.133,-1.42,z],.41,.63,1.51,plasma,2.55)
     }
     if(i===3||i===6||i===9||i===11){
       const length=i===3?8.21:4.88
       if(fine)foil(g,[
        [s*w*.302,h*.8,z-.72,2.14,.91],
        [s*w*.32,h*1.19,z-.36,1.76,.81],
        [s*(w*.3+length*.23),h+length*.62,z+1.29,1.44,.55],
        [s*(w*.3+length*.41),h+length*.93,z+2.81,1.05,.41],
        [s*(w*.3+length*.46),h+length,z+3.23,.87,.275]
       ],1,brass,bronze,edge)
       else bar([s*w*.302,h*.9,z-2],[s*(w*.302+length*.46),h+length,z+3.12],.926,bronze,.28,5)
       bar([s*w*.315,h*.9,z-2.36],[s*(w*.302+length*.46),h+length,z+2.9],.26,edge,.16,4)
     }
   }
 }
 for(let i=0;i<4;i++){
   joint(15+i)
   const s=i%2?1:-1,z=station(i<2?2:4),reach=i<2?19.5:12
   if(fine){wing(g,s,z,reach);continue}
   // Swept blade-like pectoral fins flare into split-bevel tips.
   for(let j=0;j<3;j++){
     const a=[s*(4.2+j*.24),-j*.57,z-2.28+j*1.91]
     const b=[s*(6+reach*.49),-1.73-j*.379,z-1.09+j*1.41]
     const c=[s*(6+reach-j*2.166),-2.35-j*.35,z+3.45+j*1.66]
     bar(a,b,1.6-j*.161,j?steel:bronze,1.26-j*.149,7)
     bar(b,c,1.27-j*.149,j?graphite:brass,.3,7)
     if(!j){
       bar([a[0],.78,a[2]-1.146],[b[0],b[1]+.589,b[2]-1.05],.362,edge,.21)
       bar([b[0],b[1]+.589,b[2]-1.05],[c[0],c[1],c[2]],.21,edge,.041)
       bar(c,[c[0],c[1]-1.04,c[2]+2.46],.375,bronze,.11)
     }
   }
 }
}
function pilot(g,x,y,z,k,a){
 const {fine,gem,bar,pod,joint,plate}=g,r=cos(a),h=sin(a)
 const p=(u,v,w)=>[x+r*u+h*w,y+v,z+r*w-h*u]
 joint(0)
 for(let s of [-1,1]){
   bar(p(s*.092,.11,.015),p(s*.213,-.04,-.278),.088,steel,.086)
   bar(p(s*.213,-.04,-.278),p(s*.199,-.343,.037),.086,bronze,.047)
 }
 joint(k)
 bar(p(0,-.045,.076),p(0,.387,-.138),.132,graphite,.218,8)
 gem(p(0,.352,-.183),.233,.217,.151,pewter)
 gem(p(0,.414,-.304),.049,.081,.039,plasma,3)
 bar(p(0,.428,-.154),p(0,.577,-.216),.096,steel,.08)
 if(fine){
   const section=(u,v,w,r,d)=>{const [cx,cy,cz]=p(u,v,w);return [cy,r,d,cx,cz]}
   plate([graphite,steel,pitch,brass,bone,ash],[
    section(0,.486,-.273,.041,.046),section(0,.546,-.262,.093,.092),section(0,.623,-.245,.121,.133),
    section(0,.653,-.241,.137,.134),section(0,.687,-.234,.137,.146),section(0,.755,-.226,.099,.103),section(0,.784,-.216,.036,.039)
   ],10)
   plate([steel,pewter,bone,bronze],[
     section(0,.045,.02,.114,.126),section(0,.214,-.075,.18,.141),section(0,.392,-.148,.244,.156),
     section(0,.473,-.164,.183,.143),section(0,.502,-.163,.101,.1)
   ],10)
   bar(p(0,.542,-.364),p(0,.665,-.371),.031,bronze,.013,6)
 }else{
   gem(p(0,.625,-.245),.142,.196,.146,graphite,0,8)
   gem(p(0,.69,-.242),.159,.158,.17,edge,0,8)
 }
 for(let s of [-1,1]){
   bar(p(s*.02,.636,-.384),p(s*.115,.666,-.321),.016,plasma,.022,5,4)
   bar(p(s*.112,.697,-.23),p(s*.067,.802,-.102),.042,bronze,.01,5)
   bar(p(s*.162,.41,-.154),p(s*.278,.207,-.272),.109,steel,.067)
   bar(p(s*.278,.207,-.272),p(s*.198,.147,-.565),.078,bronze,.041)
   gem(p(s*.198,.147,-.565),.06,.051,.056,graphite)
   if(fine){
     bar(p(s*.168,.427,-.154),p(s*.247,.355,-.216),.128,pewter,.104,8)
     bar(p(s*.085,.475,-.119),p(s*.215,.418,-.142),.073,brass,.085,6)
     bar(p(s*.038,.612,-.389),p(s*.091,.536,-.322),.022,bronze,.011,4)
     bar(p(s*.243,.254,-.349),p(s*.223,.176,-.514),.016,plasma,.008,4,2)
   }
 }
}
function bike(g){
 const {fine,gem,bar,pod,joint}=g
 joint(0)
 pod([edge,bone,bone,bone,bone,pewter,bronze,steel,graphite],[[-2,.06,.045,0,-.153],[-1.947,.149,.106,0,-.136],[-1.82,.254,.156,0,-.083],[-1.6,.332,.231,0,-.012],[-1.41,.379,.296,0,.03],[-1.132,.405,.309,0,.098],[-.802,.42,.252,0,.091],[-.26,.46,.215,0,-.101],[.53,.418,.184,0,-.19],[1.51,.278,.175,0,-.24]],14)
 pod([graphite,pewter,bronze],[[-1.91,.068,.091,0,-.474],[-1.44,.317,.196,0,-.318],[-.53,.399,.242,0,-.26],[1.096,.244,.114,0,-.279]],8)
 bar([0,-.067,-1.942],[0,.354,-1.187],.04,edge,.077)
 gem([0,.31,-1.337],.082,.067,.105,plasma,3)
 for(let s of [-1,1]){
   if(fine){
     foil(g,[
       [s*.031,-.132,-2.059,.029,.031],
       [s*.094,-.054,-1.94,.085,.041,-s*.029],
       [s*.148,.117,-1.686,.148,.047,-s*.049],
       [s*.2,.265,-1.41,.161,.064,-s*.076],
       [s*.251,.367,-1.159,.141,.079,-s*.058],
       [s*.297,.319,-.934,.114,.061,-s*.021],
       [s*.356,.206,-.704,.051,.041]
     ],2,bone,pewter,edge)
     foil(g,[
       [s*.12,-.175,-1.929,.055,.046],
       [s*.288,-.089,-1.705,.127,.064,-s*.029],
       [s*.372,-.022,-1.425,.128,.057,-s*.052],
       [s*.454,.021,-1.136,.092,.057,-s*.065],
       [s*.478,.156,-.814,.046,.031]
     ],2,bone,bronze,edge)
     bar([s*.312,-.024,-1.752],[s*.414,.122,-1.143],.052,pitch,.058)
     bar([s*.32,-.009,-1.75],[s*.426,.136,-1.147],.041,plasma,.032,5,2.1)
     for(let i=0;i<5;i++){
       const z=.14*i
       bar([s*.475,-.159,z],[s*.55,.014,z+.083],.033,steel,.045)
       bar([s*.479,-.131,z],[s*.557,.041,z+.08],.012,plasma,.015,4,1.9)
     }
     bar([s*.231,.227,-1.094],[s*.212,.28,-.888],.057,bronze,.041)
   }
   bar([s*.206,.174,-1.357],[s*.368,.28,-.698],.113,pewter,.12)
   bar([s*.368,.28,-.698],[s*.237,.085,-.219],.119,bronze,.12)
   gem([s*.36,-.089,-1.377],.098,.124,.238,plasma,2.4)
   bar([s*.239,-.293,-1.436],[s*.419,-.16,-.447],.177,bronze,.129)
   bar([s*.249,-.273,-1.513],[s*.43,-.15,-.417],.066,plasma,.021,5,2.7)
   bar([s*.278,-.243,-.407],[s*.496,-.149,.601],.094,pewter,.126)
   joint(s===1?4:5)
   pod([edge,pewter,steel,bronze],[[-.081,.067,.078,s*.509,-.185],[.618,.276,.196,s*.639,-.12],[1.218,.326,.221,s*.692,-.139],[1.79,.215,.144,s*.631,-.197],[1.91,.168,.135,s*.589,-.19]],8)
   bar([s*.375,-.116,.201],[s*.478,-.146,1.854],.128,graphite,.196)
   bar([s*.883,-.13,.584],[s*.872,.313,1.471],.081,pewter,.027)
   bar([s*.912,-.064,.714],[s*.914,-.123,1.411],.049,plasma,.091,6,2.7)
   bar([s*.837,-.106,1.129],[s*1.099,-.594,1.958],.075,brass,.019,5)
   bar([s*.624,-.18,1.846],[s*.624,-.18,1.963],.175,plasma,.139,8,2.9)
   joint(6)
   bar([s*.624,-.18,1.81],[s*.624,-.18,2.69],.109,iris,.004,6,2.45)
   joint(0)
 }
 pilot(g,0,.231,-.41,1,0)
 for(let s of [-1,1])pilot(g,.519*s,.118,1.086,s===1?2:3,-s*.877)
}
function fighter(g){
 const {fine,gem,bar,pod,joint}=g
 joint(0)
 pod([brass,ash,graphite,bronze,graphite],[[-6.45,.09,.121,0,-.21],[-5.66,.711,.516,0,-.111],[-3.162,1.286,1.018],[-.067,1.787,1.337],[3.61,1.153,.922],[5.01,.636,.392]],10)
 pod([pitch,plasma,pitch],[[-4.465,.139,.036,0,.801],[-2.806,.672,.377,0,.973],[-1.779,.705,.371,0,1.035],[-.717,.497,.151,0,1.203]],10)
 for(let i=0;i<5;i++){
   const h=1.5-.096*i,z=i*1.102-1.446
   shell(g,[[z,h*1.025,h*.934,.05,.22],[z+.569,h*1.33,h*1.086,.072,.428],[z+1.414,h*1.281,h*.991,.076,.279],[z+1.39,h*1.036,h*.824,0,.221]],[edge,bronze,brass,graphite],fine?10:4,-1.8,1.8)
 }
 for(let s of [-1,1]){
   bar([s*.406,-.095,-6.124],[s*1.373,.619,-2.222],.153,gold,.289)
   bar([s*.528,-.073,-5.941],[s*1.308,.26,-2.541],.117,plasma,.064,6,3)
   joint(s===1?4:5)
   for(let j=0;j<3;j++){
     bar([s*1.06,-.096-.187*j,-1.44+j*1.817],[s*(4.976-.336*j),-.541-.314*j,3.535+j*1.361],.81-j*.123,j?steel:bronze,.125,7)
   }
   bar([s*1.426,.524,-.889],[s*4.932,-.472,3.76],.136,edge,.055)
   bar([s*3.323,-.601,1.612],[s*3.71,-.86,5.467],.311,graphite,.501,10)
   bar([s*3.692,-.836,5.213],[s*3.71,-.86,5.51],.514,plasma,.412,10,2.33)
   bar([s*3.71,-.86,5.394],[s*3.71,-.86,6.412],.326,iris,.012,8,2)
   bar([s*1.216,.741,1.96],[s*1.763,2.314,5.133],.462,gold,.031)
   joint(0)
 }
}
export function craft(g,kind){
 if(kind==='capital')leviathan(g)
 else if(kind==='fighter')fighter(g)
 else bike(g)
}
