// Local, continuous fracture surfaces. The support graph uses full storeys,
// but the open part of each damaged bay is a field cut through thin walls,
// slab edges and room dividers. Negative samples are air. The sweep query
// interpolates the very same triangles that the renderer clips.
import * as T from 'three';

const {min,max,abs,sqrt,floor,ceil,imul}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
const rgb=c=>new T.Color(c).toArray();
const char=rgb(0x2d2726),iron=rgb(0x332a27),steel=rgb(0x70665a);
const hot=rgb(0xff3d12),glass=rgb(0x9bbdca),ash=rgb(0xd0bda0);
const silica=rgb(0xbde9ef),slate=rgb(0x18272c),cement=rgb(0xac9f8c);
const normal=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
const axes=[[2,1,0],[2,1,0],[0,1,2],[0,1,2],[0,2,1]];
const backwards=[true,false,false,true,true];
function jitter(x,y,z) {
  let k=imul(x,73856093)^imul(y,19349663)^imul(z,83492791);
  k=imul(k^(k>>>13),0x51d7348d);
  return ((k^(k>>>16))>>>0)/4294967296;
}

export function cutVolume(p,r,vertical,pulse,dir) {
  const axis=!pulse&&dir&&r>=2&&r<10?dir.clone().normalize():null;
  return {x:p.x,y:p.y,z:p.z,r,v:vertical,sy:r/vertical,pulse:!!pulse,axis};
}

// Registers only the directly affected cells, never the rest of the city.
export function hitBay(t,key,cut) {
  const map=t.breaks||(t.breaks=new Map());
  let bay=map.get(key);
  if(!bay) {
    if(!t.grid[key])return false;
    bay={key,hits:[],dirty:true,patches:[],data:null};
    map.set(key,bay);
  }
  const hits=bay.hits;
  if(!t.grid[key]&&!bay.dirty&&!bay.patches.length)return false;
  for(let i=hits.length-1;i>=0;i--){
    const h=hits[i],d=(h.x-cut.x)**2+(h.y-cut.y)**2+(h.z-cut.z)**2;
    if(d<1e-5&&h.pulse===cut.pulse) {
      if(h.r>=cut.r)return false;
      hits.splice(i,1);
    }
  }
  hits.push(cut);
  bay.dirty=true;
  return true;
}

function surface(x,y,z,hits,kind) {
  let d=1e5,amp=0,bore=1e5;
  for(const h of hits) {
    const dx=x-h.x,dy=(y-h.y)*h.sy,dz=z-h.z;
    // Skin breaks first. Reinforced floor slabs retain a ragged lip.
    const radius=h.r*(kind===4?.753:kind===5?.845:.923);
    const sd=sqrt(dx*dx+dy*dy+dz*dz)-radius;
    if(sd<d){d=sd;amp=min(1.05,h.r*.175)*min(3,sqrt(h.sy))}
    // Inside an already broken structural bay the core of a directed hit
    // passes straight through. This keeps both shoulders and boots clear
    // where two consecutive impacts meet at a floor or partition edge.
    if(h.axis){
      const zAlong=dx*h.axis.x+dy*h.axis.y+dz*h.axis.z;
      const radial=sqrt(max(0,dx*dx+dy*dy+dz*dz-zAlong*zAlong));
      bore=min(bore,max(radial-max(1.92,h.r*.39),abs(zAlong)-h.r-4.1));
    }
  }
  if(abs(d)>amp*1.6)return min(bore,d);
  const n=jitter(Math.round(x*16),Math.round(y*16),Math.round(z*16))-.5;
  const m=jitter(floor(x*.88),floor(y*.79),floor(z*.71))-.5;
  return min(bore,d+amp*(1.12*n+.71*m));
}

function interpolate(a,b,u) {
  return a.map((v,i)=>v+(b[i]-v)*u);
}
function clip(a,b,c,save) {
  const points=[a,b,c],out=[],edge=[];
  for(let i=0;i<3;i++) {
    const v=points[i],w=points[(i+1)%3];
    if(v[3]>=0)out.push(v);
    if((v[3]>=0)!==(w[3]>=0)) {
      const joint=interpolate(v,w,v[3]/(v[3]-w[3]));
      joint[3]=0;out.push(joint);edge.push(joint);
    }
  }
  if(out.length>=3)save(out,edge);
}

function polygon(b,points,n,color,layer=-1,uv=false,reverse=false) {
  const start=b.pos.length/3;
  if(!n) {
    const a=points[0],p=points[1],q=points[2];
    const x=p[0]-a[0],y=p[1]-a[1],z=p[2]-a[2];
    const x2=q[0]-a[0],y2=q[1]-a[1],z2=q[2]-a[2];
    const nx=y*z2-z*y2,ny=z*x2-x*z2,nz=x*y2-y*x2;
    const m=1/max(.000001,sqrt(nx*nx+ny*ny+nz*nz));
    n=[nx*m,ny*m,nz*m];
  }
  for(const p of points) {
    b.pos.push(p[0],p[1],p[2]);
    b.norm.push(n[0],n[1],n[2]);
    const c=uv?.41+.59*min(1,max(0,p[3])/.74):1;
    b.tint.push(c*color[0],c*color[1],c*color[2]);
    b.uv.push(uv?p[4]:0,uv?p[5]:0,layer);
  }
  for(let j=2;j<points.length;j++) {
    b.idx.push(start,start+j-1,start+j);
    if(reverse)b.idx.push(start,start+j,start+j-1);
  }
}

function rod(b,p,q,r,c) {
  const x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2];
  const axis=max(abs(x),abs(z))>abs(y)?0:1,dist=Math.hypot(x,y,z);
  if(dist<1e-4)return;
  let vx=axis?y:-z,vy=axis?-x:0,vz=axis?0:x;
  const f=r/Math.hypot(vx,vy,vz);
  vx*=f;vy*=f;vz*=f;
  const wx=(vy*z-vz*y)/dist,wy=(vz*x-vx*z)/dist,wz=(vx*y-vy*x)/dist;
  for(const [a,d,e] of [[vx,vy,vz],[wx,wy,wz]]) {
    polygon(b,[[p[0]-a,p[1]-d,p[2]-e],[p[0]+a,p[1]+d,p[2]+e],
      [q[0]+a,q[1]+d,q[2]+e],[q[0]-a,q[1]-d,q[2]-e]],null,c,-1,false,true);
  }
}

// Laminate the edge into differently shaded chips, aggregate and twisted
// reinforcing strands. Small parts stay cosmetic and can't catch the player.
function bevel(b,patch,a,d) {
  const {w,sign,depth}=patch;
  const length=Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2]);
  if(length<.012)return;
  const mid=interpolate(a,d,.5);
  let seed=floor(jitter(floor(mid[0]*79),floor(mid[1]*87),floor(mid[2]*47))*0xffffffff);
  const random=()=>((seed=(imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function push(p,height,spread) {
    const q=[p[0],p[1],p[2]];
    for(let i=0;i<3;i++)q[i]+=i===w?-sign*depth*height:(random()-.5)*spread;
    return q;
  }
  const a1=push(a,.35,.135),d1=push(d,.41,.13);
  const a2=push(a,1,0),d2=push(d,1,0);
  polygon(b,[a,d,d1,a1],null,random()<.65?ash:steel,-1,false,true);
  polygon(b,[a1,d1,d2,a2],null,random()<.5?char:steel,-1,false,true);
  const center=push(mid,.39,.39);
  if(patch.face<4)polygon(b,[a,d,center],null,random()<.88?steel:char,-1,false,true);
  if(length<.11)return;
  const n=patch.face===4?.41:.39;
  if(random()<n) {
    const p=push(mid,.24,.14);
    const q=push(p,-.47,.62);
    const e=push(q,-.57,.77);
    e[1]-=.12+random()*.37;
    const r=.014+.022*random();
    rod(b,p,q,r,iron);rod(b,q,e,r,random()<.072?hot:steel);
  }
  if(patch.face<4&&random()<.43) {
    const q=push(mid,-.21,.56);
    q[1]-=.09+random()*.24;
    polygon(b,[a,d,q],null,glass,-1,false,true);
  }
}

function sample(p,x,y,z) {
  const u=(p.u===0?x:z)-p.bounds[p.u],v=(p.v===1?y:z)-p.bounds[p.v];
  const a=clamp(u*p.su,0,p.n),b=clamp(v*p.sv,0,p.n);
  const i=min(floor(a),p.n-1),j=min(floor(b),p.n-1),dx=a-i,dy=b-j;
  const stride=p.n+1,k=j*stride+i,f=p.field;
  if(dx>=dy)return (1-dx)*f[k]+(dx-dy)*f[k+1]+dy*f[k+stride+1];
  return (1-dy)*f[k]+(dy-dx)*f[k+stride]+dx*f[k+stride+1];
}

// Project a small number of split lines into the material that remains.
// Each line starts on an actual clipped edge. A broken pane cannot carry a
// crack to its neighbour or across a previous hole. This uses the existing
// material and one mesh per damaged tower, including all of the splinters.
function fissures(b,p,edges,bounds,glazed) {
  const {u,v,w,sign}=p;
  const limit=glazed?3:2;
  if(!edges.length)return;
  const roots=[];
  let length=0;
  for(const [a,d] of edges)length+=Math.hypot(d[u]-a[u],d[v]-a[v]);
  const quota=min(limit,ceil(length*.84));
  for(const [a,d] of edges) {
    const du=d[u]-a[u],dv=d[v]-a[v],len=Math.hypot(du,dv);
    if(len<.105)continue;
    const q=interpolate(a,d,.5);
    const seed=jitter(Math.round(q[0]*79),Math.round(q[1]*67),Math.round(q[2]*71));
    if(roots.some(r=>(r[u]-q[u])**2+(r[v]-q[v])**2<.35))continue;
    const offset=(point,x,y,h=0)=>{
      const out=point.slice(0,3);
      out[u]+=x;out[v]+=y;out[w]+=sign*h;return out;
    };
    const inside=x=>sample(p,x[0],x[1],x[2]);
    // The local gradient also handles concave bites and oblique impacts.
    const gu=inside(offset(q,.18,0))-inside(offset(q,-.18,0));
    const gv=inside(offset(q,0,.18))-inside(offset(q,0,-.18));
    if(gu*gu+gv*gv<.00001)continue;
    const angle=Math.atan2(gv,gu)+.48*(seed-.5);
    const onFace=x=>x[u]>bounds[u]+.03&&x[u]<bounds[u+3]-.03&&
      x[v]>bounds[v]+.03&&x[v]<bounds[v+3]-.03&&inside(x)>.01;
    const gap=glazed?.021:.048;
    const depth=glazed?.008:.012;
    let made=false;
    function split(start,heading,n,width,branch) {
      let a=start;
      for(let j=0;j<n;j++){
        const k=jitter(floor(seed*65535),j,branch?7:13);
        const bend=heading+(k-.5)*(branch?.86:.68);
        const dx=Math.cos(bend),dy=Math.sin(bend);
        const dist=(branch?.13:.24)*(.72+1.01*jitter(j,floor(seed*817),11));
        const next=offset(a,dx*dist,dy*dist);
        if(!onFace(next)||inside(interpolate(a,next,.5))<-.014)break;
        const r=width*(n-j)/n,s=width*(n-j-.92)/n;
        const a0=offset(a,-dy*r,dx*r),d0=offset(next,-dy*s,dx*s);
        const a1=offset(a,dy*r,-dx*r),d1=offset(next,dy*s,-dx*s);
        // A narrow bright bevel on one side of the dark split.
        polygon(b,[a0,d0,next,a],normal[p.face],glazed?silica:cement,-1,false,true);
        polygon(b,[a1,d1,next,a],normal[p.face],glazed?slate:char,-1,false,true);
        if(!branch&&j===1)split(next,bend+(k<.5?-1:1)*(.59+seed*.61),3,width*.64,true);
        if(!branch&&j===0&&glazed){
          const sliver=offset(a,-dy*.078+dx*.056,dx*.078+dy*.056,.054);
          polygon(b,[a0,next,sliver],null,glass,-1,false,true);
        }
        a=next;made=true;
      }
    }
    split(offset(q,0,0,depth),angle,4+floor(3*seed),gap,false);
    if(made)roots.push(q);
    if(roots.length>=quota)break;
  }
}

// Re-use original shop signs, window panels and mouldings. Clip geometry
// in the facade plane, including UV interpolation at newly split edges.
function preserveTrim(b,t,patch,run) {
  const attr=t.chunk.geometry.attributes;
  const xyz=attr.position.array,norm=attr.normal,col=attr.color,uv=attr.skinUVW.array;
  const read=(k)=>{
    const x=xyz[k],y=xyz[k+1],z=xyz[k+2];
    return [x,y,z,sample(patch,x,y,z),uv[k],uv[k+1]];
  };
  // Legacy faces use contiguous quads. Blender primitives use indexed
  // triangles with shared vertices. Keep the UV-aware pane splitter for
  // both sets of windows, and clip irregular brass/stone at the same rim.
  const seal=(a,d)=>{
    // Raised stone jambs previously ended as hollow sheets. Close the
    // transverse cut back to the facade, using a chipped inner arris.
    const {w,sign}=patch,plane=patch.bounds[w+(sign>0?3:0)];
    const thickness=(a[w]-plane)*sign;
    if(thickness<.08)return;
    const rear=x=>{const r=x.slice();r[w]=plane-sign*.048;return r};
    const mid=interpolate(a,d,.5);
    const grain=jitter(floor(mid[0]*49),floor(mid[1]*37),floor(mid[2]*17));
    mid[w]-=sign*thickness*(.21+grain*.56);
    mid[patch.u]+=(grain-.5)*.19;
    mid[patch.v]+=(.54-grain)*.13;
    const e=rear(d),f=rear(a);
    polygon(b,[a,d,mid],null,grain<.6?cement:ash,-1,false,true);
    polygon(b,[d,e,mid],null,steel,-1,false,true);
    polygon(b,[e,f,mid],null,char,-1,false,true);
    polygon(b,[f,a,mid],null,grain<.41?steel:cement,-1,false,true);
  };
  // The static visibility mask may have zeroed a previous cut.
  // Read the immutable source indices for both new and legacy trim.
  const indices=t.saved;
  // The detailed hotel and loft meshes have hundreds of triangles per
  // window. Reuse the GPU vertices for uncut pieces at both detail levels.
  // Keep the mask with its patch so deferred work cannot modify a live mesh.
  // For pinholes use the full splitter, even on a long, narrow moulding.
  const reuse=patch.n<12;
  let mask,depths;
  if(reuse){
    mask=new indices.constructor(run.end-run.start);
    (patch.masks??=new Map()).set(run,mask);
    if(t.astoria){
      depths=new Float32Array((run.last-run.first)/3);
      for(let k=run.first;k<run.last;k+=3)
        depths[(k-run.first)/3]=sample(patch,xyz[k],xyz[k+1],xyz[k+2]);
    }
  }
  // The ends and the midpoint of a long lintel can all miss a narrow cut.
  // Check in projection at the wall field's spacing before retaining it.
  function sameEdge(j,k,solid){
    const dx=xyz[k]-xyz[j],dy=xyz[k+1]-xyz[j+1],dz=xyz[k+2]-xyz[j+2];
    const steps=ceil(max(abs(patch.u===0?dx:dz)*patch.su,abs(dy)*patch.sv));
    for(let i=1;i<steps;i++){
      const r=i/steps;
      if((sample(patch,xyz[j]+dx*r,xyz[j+1]+dy*r,xyz[j+2]+dz*r)>=0)!==solid)return false;
    }
    return true;
  }
  for(let at=run.start-t.start;at<run.end-t.start;){
    const i=indices[at]*3;
    if(t.astoria&&uv[i+2]<0){
      let steps=5;
      if(reuse){
        const x=indices[at],y=indices[at+1],z=indices[at+2],base=run.first/3;
        const a=depths[x-base],d=depths[y-base],e=depths[z-base];
        if((a>=0)===(d>=0)&&(a>=0)===(e>=0)){
          const keep=a>=0;
          if(sameEdge(i,y*3,keep)&&sameEdge(i,z*3,keep)&&sameEdge(y*3,z*3,keep)){
            if(keep){
              const j=at+t.start-run.start;
              mask[j]=x;mask[j+1]=y;mask[j+2]=z;
            }
            at+=3;
            continue;
          }
        }else if(b.coarse)steps=1;
      }
      const a=read(i),d=read(3*indices[at+1]),e=read(3*indices[at+2]);
      const k=i/3,n=[norm.getX(k),norm.getY(k),norm.getZ(k)],c=[col.getX(k),col.getY(k),col.getZ(k)];
      const coping=uv[i+2]===-6&&n[patch.w]*patch.sign>.75;
      const save=(pts,edge)=>{
        polygon(b,pts,n,c,uv[i+2],true);
        if(!b.coarse&&coping&&edge?.length===2)seal(...edge);
      };
      // A long diagonal can span the whole hole with all three corners
      // still intact. Bisect its longest projected edge only near the cut.
      const distance=(p,q)=>abs(p[patch.u]-q[patch.u])+abs(p[patch.v]-q[patch.v]);
      function split(p,q,r,steps){
        const lo=min(p[3],q[3],r[3]),hi=max(p[3],q[3],r[3]);
        const l=distance(p,q),m=distance(q,r),s=distance(r,p),longest=max(l,m,s);
        if(lo>longest){save([p,q,r]);return}
        if(hi< -longest)return;
        if(!steps||longest<.76){clip(p,q,r,save);return}
        if(longest===m)[p,q,r]=[q,r,p];
        else if(longest===s)[p,q,r]=[r,p,q];
        const mid=interpolate(p,q,.5);
        mid[3]=sample(patch,mid[0],mid[1],mid[2]);
        split(p,mid,r,steps-1);split(mid,q,r,steps-1);
      }
      split(a,d,e,steps);
      at+=3;
      continue;
    }
    if(reuse){
      // A pane may have a small hole entirely between its corners. Bound
      // *all* grid vertices in its projection before reusing the original
      // indices. Linear interpolation cannot cross zero inside this range.
      const {u,v,n,su,sv,bounds,field}=patch;
      const x0=floor(clamp((min(xyz[i+u],xyz[i+6+u])-bounds[u])*su,0,n));
      const x1=ceil(clamp((max(xyz[i+u],xyz[i+6+u])-bounds[u])*su,0,n));
      const y0=floor(clamp((min(xyz[i+v],xyz[i+6+v])-bounds[v])*sv,0,n));
      const y1=ceil(clamp((max(xyz[i+v],xyz[i+6+v])-bounds[v])*sv,0,n));
      let low=Infinity,high=-Infinity;
      for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
        const d=field[(n+1)*row+col];
        low=min(low,d);high=max(high,d);
      }
      if(high<0){at+=6;continue}
      if(low>.74){
        const j=at+t.start-run.start;
        for(let l=0;l<6;l++)mask[j+l]=indices[at+l];
        at+=6;continue;
      }
    }
    at+=6;
    const points=[read(i),read(i+3),read(i+6),read(i+9)];
    // Attribute access decodes the normalized bytes of the original facade.
    const k=i/3,n=[norm.getX(k),norm.getY(k),norm.getZ(k)],c=[col.getX(k),col.getY(k),col.getZ(k)];
    const layer=uv[i+2],glazed=layer===10||layer===11;
    const coping=layer===9&&n[patch.w]===patch.sign;
    const splits=glazed?[]:null;
    const add=(pts,edge)=>{
      polygon(b,pts,n,c,layer,true);
      if(b.coarse||edge?.length!==2)return;
      const [a,d]=edge;
      if(glazed)splits.push(edge);
      if(coping)seal(a,d);
    };
    const face=(a,b,c,d,steps)=>{
      const minDepth=min(a[3],b[3],c[3],d[3]),maxDepth=max(a[3],b[3],c[3],d[3]);
      const len1=abs(a[patch.u]-b[patch.u])+abs(a[patch.v]-b[patch.v]);
      const len2=abs(a[patch.u]-d[patch.u])+abs(a[patch.v]-d[patch.v]);
      if(minDepth>max(len1,len2)*.9){add([a,b,c,d]);return}
      if(maxDepth< -max(len1,len2)*.9)return;
      if(steps>0&&max(len1,len2)>(glazed?.56:.92)) {
        const mid=(p,q)=>{
          const point=interpolate(p,q,.5);
          point[3]=sample(patch,point[0],point[1],point[2]);return point;
        };
        if(len1>len2) {
          const x=mid(a,b),y=mid(d,c);
          face(a,x,y,d,steps-1);face(x,b,c,y,steps-1);
        }else {
          const x=mid(a,d),y=mid(b,c);
          face(a,b,y,x,steps-1);face(x,y,c,d,steps-1);
        }
      }else if(minDepth>=0)add([a,b,c,d]);
      else if(maxDepth>=0){clip(a,b,c,add);clip(a,c,d,add)}
    };
    face(...points,glazed?6:4);
    if(splits?.length){
      const bounds=patch.bounds.slice();
      for(const axis of [patch.u,patch.v]){
        const x=points.map(pt=>pt[axis]);
        bounds[axis]=min(...x);bounds[axis+3]=max(...x);
      }
      fissures(b,patch,splits,bounds,true);
    }
  }
}

const pointRows=Object.fromEntries([4,8,12].map(n=>[n,Array.from({length:(n+1)**2},()=>[0,0,0,0,0,0])]));
function wall(b,t,bay,cell,face,partition=false) {
  const [u,v,w]=axes[face],sign=face%2?-1:1;
  const depth=partition?.17:face===4?.32:.38;
  const bounds=cell.slice(),at=cell[w+(sign>0?3:0)];
  bounds[w+(sign>0?0:3)]=at-sign*depth;
  const wide=bay.hits.some(h=>h.r>=17);
  // An annular strike can swallow a full bay. Only omit it if the farthest
  // corner, including the worst-case surface noise, is inside the cut.
  for(const h of bay.hits)if(h.r>9){
    const r=h.r*(partition?.845:face===4?.753:.923)-5.05;
    const dx=max(abs(bounds[0]-h.x),abs(bounds[3]-h.x));
    const dy=max(abs(bounds[1]-h.y),abs(bounds[4]-h.y))*h.sy;
    const dz=max(abs(bounds[2]-h.z),abs(bounds[5]-h.z));
    if(dx*dx+dy*dy+dz*dz<r*r)return;
  }
  const spanU=bounds[u+3]-bounds[u],spanV=bounds[v+3]-bounds[v];
  const detail=partition||face===4?4:8;
  const n=bay.hits.some(h=>h.r<1.6)?12:wide?4:detail;
  const patch={bounds,face,u,v,w,sign,n,su:n/spanU,sv:n/spanV,depth,field:new Float32Array((n+1)**2)};
  // One shared set of points per synchronous wall pass. polygon()
  // copies numeric attributes, while patches keep only field and bounds.
  const list=pointRows[n];
  const type=partition?7:face===4?15:t.hotel?9:t.style;
  const tint=partition?ash:face===4?white:t.color.toArray();
  let index=0,all=true,some=false;
  for(let row=0;row<=n;row++)for(let col=0;col<=n;col++){
    const p=list[index];
    p[u]=bounds[u]+spanU*col/n;p[v]=bounds[v]+spanV*row/n;p[w]=at;
    const sd=surface(p[0],p[1],p[2],bay.hits,partition?5:face);
    patch.field[index++]=sd;
    if(sd<0)all=false;else some=true;
    p[3]=sd;p[4]=p[u]*(face===0||face===3?-1:1)/32+t.phase;p[5]=(face<4?-p[v]:p[v])/32;
  }
  if(!some)return;
  bay.patches.push(patch);
  if(!b)return;
  const back=face===4?[0,-1,0]:normal[face^1];
  const inner=points=>points.map(p=>{
    const q=p.slice();q[w]-=sign*depth;return q;
  }).reverse();
  const cracks=!partition&&face!==4&&!t.hotel&&cell[1]>=4?[]:null;
  function save(points,edge) {
    if(backwards[face])points.reverse();
    polygon(b,points,normal[face],tint,type,true);
    polygon(b,inner(points),back,ash,face===4?15:7,true);
    if(!b.coarse&&edge?.length===2){
      bevel(b,patch,edge[0],edge[1]);
      if(cracks)cracks.push(edge);
    }
  }
  if(all) save([list[0],list[n],list.at(-1),list[list.length-n-1]]);
  else for(let j=0;j<n;j++)for(let i=0;i<n;i++) {
    const k=j*(n+1)+i,a=list[k],d=list[k+1],q=list[k+n+2],p=list[k+n+1];
    if(a[3]>=0&&d[3]>=0&&q[3]>=0&&p[3]>=0){
      let end=k+1;
      while(i+1<n&&list[end+1][3]>=0&&list[end+n+2][3]>=0){i++;end++}
      save([a,list[end],list[end+n+1],p]);
    }
    else if(max(a[3],d[3],q[3],p[3])>=0){
      clip(a,d,q,save);clip(a,q,p,save);
    }
  }
  // The trim is the actual facade. Keep untouched runs in the original
  // indexed mesh and clip only runs crossed by the hole, on this same frame.
  // Only surface damage details may wait until the beam moves on.
  if(!partition&&face!==4&&t.sections.length){
    patch.whole=all;
    const runs=t.trimByBay?.get(bay.key);
    if(runs)for(const run of runs)if(run.face===face&&!all)preserveTrim(b,t,patch,run);
  }
  if(b.coarse)return;
  if(cracks?.length)fissures(b,patch,cracks,bounds,false);
  // The cut in a glazed wall is often wider than the cut in a slab. Close
  // its four edge strips so the remaining concrete is visible edge-on too.
  if(face===4||partition) {
    function seal(a,d) {
      if(a[3]<0&&d[3]<0)return;
      if(a[3]<0)a=interpolate(a,d,a[3]/(a[3]-d[3]));
      if(d[3]<0)d=interpolate(a,d,a[3]/(a[3]-d[3]));
      const e=a.slice(),f=d.slice();e[w]-=sign*depth;f[w]-=sign*depth;
      polygon(b,[a,d,f,e],null,steel,-1,false,true);
    }
    for(let i=0;i<n;i++) {
      const row=i*(n+1),last=n*(n+1)+i;
      seal(list[i],list[i+1]);seal(list[last],list[last+1]);
      seal(list[row],list[row+n+1]);seal(list[row+n],list[row+2*n+1]);
    }
  }
}

const white=[1,1,1];
function bake(t,bay,Batch,coarse=false) {
  const b=Batch?new Batch():null,{nx,nz,stepX,stepZ}=t,plane=nx*nz;
  if(b)b.coarse=coarse;
  const i=bay.key%nx,k=floor(bay.key/nx)%nz,f=floor(bay.key/plane);
  const p=t.layers.find(l=>f>=l.y&&f<l.end).p;
  const x=t.base+i*stepX,z=t.back+k*stepZ;
  const cell=[x,f*4,z,x+stepX,f*4+4,z+stepZ];
  bay.patches.length=0;
  if(i===nx-p-1)wall(b,t,bay,cell,0);
  if(i===p)wall(b,t,bay,cell,1);
  if(k===nz-p-1)wall(b,t,bay,cell,2);
  if(k===p)wall(b,t,bay,cell,3);
  if(f>0&&!t.grid[bay.key-plane]) {
    const slab=cell.slice();slab[4]=f*4+.16;wall(b,t,bay,slab,4);
  }
  if(f===t.floors-1)wall(b,t,bay,cell,4);
  // Occasional internal partitions. Both faces must be exposed to the room.
  if(i!==p&&i%3===0&&!t.grid[bay.key-1])wall(b,t,bay,cell,1,true);
  if(k!==p&&k%3===1&&!t.grid[bay.key-nx])wall(b,t,bay,cell,3,true);
  bay.dirty=false;
  bay.unbuilt=!b;
  if(!b)return;
  bay.pending=coarse&&b.idx.length>0;
  if(!b.idx.length){bay.data=null;return}
  // One backing store per cell to avoid five separate external allocations.
  const length=b.pos.length,buf=new ArrayBuffer(16*length+4*b.idx.length);
  const planeView=(offset,src)=>{const a=new Float32Array(buf,offset*length*4,length);a.set(src);return a};
  const indices=new Uint32Array(buf,length*16);indices.set(b.idx);
  bay.data={pos:planeView(0,b.pos),norm:planeView(1,b.norm),uv:planeView(2,b.uv),
    tint:planeView(3,b.tint),idx:indices};
}

// Work on whole cells. A new strike invalidates only dirty cells, never
// the intact, shared facade buffers. Queries can finish individual cells
// synchronously before their turn in the queue.
export function prepareShell(t,Batch,cursor,until){
  let count=0;
  while(true){
    const it=cursor.next();
    if(it.done)return true;
    if(!it.value.dirty&&!it.value.unbuilt)continue;
    bake(t,it.value,Batch,true);
    if(++count%4===0&&performance.now()>=until)return false;
  }
}

// The clipped faces and their collision fields are always synchronous.
// Bevels and projected cracks can then be added a few bays per frame
// after a very wide strike. The visible holes never change during refinement.
export function refineShell(t,Batch,queue){
  const start=performance.now();
  let budget=36;
  if(!queue.length)return;
  do{
    bake(t,queue.pop(),Batch);
  }while(queue.length&&--budget&&performance.now()-start<1.6);
}
export function buildShell(t,Batch,material,queue=null,previous=null) {
  if(!t.breaks?.size)return null;
  let elements=0,indices=0;
  for(const bay of t.breaks.values()) {
    if(bay.dirty||bay.unbuilt||(!queue&&bay.pending))bake(t,bay,Batch,!!queue);
    if(bay.pending)queue.push(bay);
    if(bay.data){elements+=bay.data.pos.length;indices+=bay.data.idx.length}
  }
  if(!elements)return null;
  // During a beam sweep most of the shell belongs to unchanged bays.
  // Keep the live buffers, upload just the changed span and compact after
  // refinement. Every visible index and collision field stays current in the hit frame.
  const attrs={pos:'position',norm:'normal',uv:'skinUVW',tint:'color'};
  const old=previous?.geometry;
  const reuse=queue&&old&&old.attributes.position.array.length>=elements&&old.index.array.length>=indices;
  const geometry=reuse?old:new T.BufferGeometry();
  if(!reuse){
    const extra=queue?1.18:1;
    const capacity=3*ceil(elements*extra/3);
    for(const name of Object.values(attrs))geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(capacity),3));
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(ceil(indices*extra)),1));
    const [x,y,z,u,v,w]=t.bounds;
    geometry.boundingSphere=new T.Sphere(new T.Vector3((x+u)/2,(y+v)/2,(z+w)/2),Math.hypot(u-x,v-y,w-z)*.5+5);
  }
  const ids=geometry.index.array;
  let at=0,k=0,from=elements,until=0,first=indices,end=0;
  for(const {data} of t.breaks.values())if(data) {
    if(!reuse||data.start!==at||data.first!==k){
      from=min(from,at);first=min(first,k);
      data.start=at;data.first=k;
      for(const key in attrs)geometry.attributes[attrs[key]].array.set(data[key],at);
      const offset=at/3;
      for(let j=0;j<data.idx.length;j++)ids[k++]=data.idx[j]+offset;
      until=at+data.pos.length;end=k;
    }else k+=data.idx.length;
    at+=data.pos.length;
  }
  for(const name of Object.values(attrs)){
    const a=geometry.attributes[name];
    a.count=elements/3;
    if(reuse&&until>from){a.addUpdateRange(from,until-from);a.needsUpdate=true}
  }
  geometry.index.count=indices;
  geometry.setDrawRange(0,indices);
  if(reuse&&end>first){geometry.index.addUpdateRange(first,end-first);geometry.index.needsUpdate=true}
  const mesh=reuse?previous:new T.Mesh(geometry,material);
  mesh.name='Fractured masonry '+t.id;
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

// The hit registry must know if the previous blast cleared the cell
// before applying another one. Build only its collision fields when
// the next hit catches up with the surface queue.
export function finishFields(t){
  for(const bay of t.breaks.values())if(bay.dirty)bake(t,bay,null);
}
const cellBounds=[0,0,0,0,0,0];
export function queryShell(t,o,d,limit,radius,cast,hit) {
  if(!t.breaks)return false;
  let found=false,axis=0,sign=0;
  // While a blast is being meshed, intersect the current fracture grid,
  // not last frame's shell. Include the .16 m underside of the floor.
  const box=cellBounds;
  for(const bay of t.breaks.values()){
    if(bay.dirty){
      const {nx,nz,stepX,stepZ}=t;
      box[0]=t.base+(bay.key%nx)*stepX;
      box[1]=floor(bay.key/(nx*nz))*4;
      box[2]=t.back+(floor(bay.key/nx)%nz)*stepZ;
      box[3]=box[0]+stepX;box[4]=box[1]+4;box[5]=box[2]+stepZ;
      box[1]-=.16;
      if(!cast(box,o,d,limit,radius,null))continue;
      bake(t,bay,null);
    }
    for(const p of bay.patches) {
      if(!cast(p.bounds,o,d,limit,radius,hit))continue;
      const start=hit.t;
      let end=limit;
      for(let a=0;a<3;a++) {
        const x=o.getComponent(a),v=d.getComponent(a);
        if(abs(v)>1e-8)end=min(end,((v>0?p.bounds[a+3]+radius:p.bounds[a]-radius)-x)/v);
      }
      const span=max(end-start,0),steps=max(1,ceil(span*5.1));
      const inside=s=>sample(p,o.x+d.x*s,o.y+d.y*s,o.z+d.z*s)>=-radius;
      for(let j=0;j<=steps;j++) {
        let a=start+span*j/steps;
        if(!inside(a))continue;
        axis=hit.axis;sign=hit.sign;
        if(j>0) {
          let b=a-span/steps;
          for(let l=0;l<8;l++) {
            const mid=(a+b)*.5;
            if(inside(mid))a=mid;else b=mid;
          }
          axis=abs(d.getComponent(p.u))>abs(d.getComponent(p.v))?p.u:p.v;
          if(abs(d.getComponent(axis))<1e-6)axis=p.w;
          sign=d.getComponent(axis)>0?-1:1;
        }
        found=true;limit=a;break;
      }
    }
  }
  if(found){hit.t=limit;hit.axis=axis;hit.sign=sign}
  return found;
}

// The falling mass is first one rigid body. Give every bay an owner in
// advance so its glass, continuous trim, collision and concrete stay together
// when the diagonal fault opens. At most three branches and four lifts per
// building, regardless of the total number of floors.
export function rupturePlan(t,loose,base,top,count,towards) {
  const {nx,nz}=t,plane=nx*nz;
  const sectors=count>=100&&min(nx,nz)>=5?3:count>=30?2:1;
  const stride=4*max(3,ceil((top-base)/16)),groups=new Map();
  const owners=new Uint8Array(loose.length);
  for(let key=0;key<loose.length;key++)if(loose[key]){
    const x=(key%nx+.5)/nx-.5,z=(floor(key/nx)%nz+.5)/nz-.5;
    const floorY=4*floor(key/plane);
    const u=x*towards.x+z*towards.z,v=x*towards.z-z*towards.x;
    // Step the fault across the plan rather than slicing every window row
    // at a shared height. On the hotel this folds the corner beacon.
    const rise=sectors<2?0:u+.34*v>.08?4:u+.34*v<-.22?-4:0;
    const lift=clamp(floor((floorY-base+rise)/stride),0,3);
    const rough=(jitter(key%nx,floorY+t.id,floor(key/nx)%nz)-.5)*.069;
    const slope=.087*Math.sin(.28*floorY+t.id)+rough;
    const branch=sectors===1?0:sectors===3&&u>.175+slope?2:v+.45*u+.7*slope>0?1:0;
    const id=lift*3+branch+1;
    let group=groups.get(id);
    if(!group){
      group={cells:new Uint8Array(loose.length),keys:[],lift,branch,split:sectors>1};
      groups.set(id,group);
    }
    owners[key]=id;group.cells[key]=1;group.keys.push(key);
  }
  return {owners,groups:[...groups.values()]};
}

// The heavy plant starts as one roof enclosure. At separation each
// quadrant retains its outside walls and louvres, exposing a sheared
// concrete roof edge, folded steel ties and bent conduit at the inner seam.
export function tornPlant(batch,part){
  const [x0,y,z0,x1,top,z1]=part.b,sector=part.sector;
  const x=sector&1?x1:x0,z=sector&2?z1:z0;
  const dx=sector&1?x0-x1:x1-x0,dz=sector&2?z0-z1:z1-z0,h=top-y;
  const p=(u,v,w)=>[x+dx*u,y+h*v,z+dz*w];
  const quad=(a,b,c,d,t)=>polygon(batch,[a,b,c,d],null,t,-1,false,true);
  const outer=part.c.toArray(),paint=outer.map((q,i)=>q*.69+steel[i]*.31);
  const edge=[[0,0],[.94,0]];
  for(let i=1;i<=5;i++)edge.push([.79+.2*jitter(i,3,sector),i*.152]);
  edge.push([.78,.85]);
  for(let i=4;i>=0;i--)edge.push([i*.16,.79+.2*jitter(i,7,sector)]);
  const hub=p(.42,1,.42);
  for(let j=0;j<edge.length;j++){
    const [u,v]=edge[j],[s,t]=edge[(j+1)%edge.length];
    const a=p(u,1,v),b=p(s,1,t);
    const c=p(s,.956,t),d=p(u,.956,v);
    polygon(batch,[hub,a,b],normal[4],paint,-1,false,true);
    quad(a,b,c,d,j%2?steel:outer);
    quad(d,c,p(s,.91,t),p(u,.91,v),j%3?char:steel);
    if(j&&j<edge.length-1&&j%2)rod(batch,d,p(u+.042,.79+jitter(j,sector,4)*.1,v+.037),.049,iron);
  }
  for(const side of [0,1]){
    const at=(u,v,w)=>side?p(w,v,u):p(u,v,w);
    const tip=side?edge.at(-1)[1]:edge[1][0];
    quad(at(0,0,0),at(0,.95,0),at(tip,.95,0),at(tip-.09,.06,.02),outer);
    quad(at(0,0,-.013),at(0,.106,-.013),at(tip-.11,.106,-.013),at(tip-.11,0,-.013),char);
    const wall=(lo,hi,depth,c)=>quad(at(.087,lo,depth),at(.087,hi,depth),at(.72,hi,depth),at(.72,lo,depth),c);
    wall(.25,.82,-.012,char);
    for(let i=0;i<8;i++)wall(.29+i*.067,.312+i*.067,-.023,i%2?steel:slate);
    rod(batch,at(.06,.12,.1),at(.71,.91,.14),.12,char);
    rod(batch,at(.72,.085,.075),at(.71,.94,.13),.14,steel);
    rod(batch,at(.15,.83,.31),at(.62,.67,.34),.16,steel);
    rod(batch,at(.62,.67,.34),at(.9,.15,.41),.14,iron);
    rod(batch,at(.08,1.017,.06),at(.86,1.017,.06),.078,steel);
  }
}

// Build horizontal runs of actual floor plates, perimeter cladding and
// interrupted columns. The interior of a separated wing is open, including
// the spaces between floors. Each row owns an ordered range in ONE index
// buffer so the foot can disintegrate without scaling the windows above it.
export function floorBreaks(b,t,group,owners,appendTrim) {
  const {nx,nz,stepX,stepZ}=t,plane=nx*nz;
  const rows=[],keys=group.keys;
  const wall=t.hotel?9:t.style;
  const finish=t.color,edgeTint=new T.Color(t.hotel?0xc6b498:0x958f87);
  const ceiling=new T.Color(0x776b64);
  let row,layer,detail=34;
  for(let n=0;n<keys.length;n++){
    const key=keys[n],i=key%nx,k=floor(key/nx)%nz,f=floor(key/plane),y=f*4;
    const x=t.base+i*stepX,z=t.back+k*stepZ;
    if(!row||row.y!==y){
      layer=t.layers.find(l=>f>=l.y&&f<l.end);
      row={y,start:b.idx.length,x:x+stepX*.5,z:z+stepZ*.5,edge:-1,trim:[],
        x0:x,x1:x+stepX,z0:z,z1:z+stepZ,span:0};
      rows.push(row);
    }
    row.x0=min(x,row.x0);row.x1=max(x+stepX,row.x1);
    row.z1=z+stepZ;
    const p=layer.p,left=i===p,right=i===nx-p-1,rear=k===p,front=k===nz-p-1;
    // Join adjacent plates into strips. Never fill a hole from a previous hit.
    if(!i||keys[n-1]!==key-1){
      let end=n;
      while(keys[end+1]===keys[end]+1&&(keys[end]+1)%nx)end++;
      const width=(end-n+1)*stepX,top=f===layer.end-1;
      const plate=[x,y,z,x+width,y+.32,z+stepZ];
      b.panel(plate,5,15,x/32,z/32,width/32,stepZ/32,ceiling);
      b.panel(plate,4,15,x/32,z/32,width/32,stepZ/32,finish);
      if(top){
        plate[4]=y+4;
        b.panel(plate,4,8,x/32,z/32,width/32,stepZ/32,finish);
      }
    }
    const east=right||owners[key]!==owners[key+1],west=left||owners[key]!==owners[key-1];
    const south=front||owners[key]!==owners[key+nx],north=rear||owners[key]!==owners[key-nx];
    if(!east&&!west&&!south&&!north)continue;
    const exterior=right||left||front||rear;
    const boundary=[x,y,z,x+stepX,y+4,z+stepZ];
    for(let face=0;face<4;face++){
      if(!(face===0?east:face===1?west:face===2?south:north))continue;
      const facade=face===0?right:face===1?left:face===2?front:rear;
      const axis=face<2?0:2,sign=face%2?-1:1;
      const span=axis?stepX:stepZ;
      // Pick a continuous strip of windows belonging to THIS wing. Its
      // lower hinges stay attached to the corresponding slab on impact.
      let bays=1;
      if(facade){
        const along=axis?1:nx,avail=axis?nx-p-i:nz-p-k;
        while(bays<4&&bays<avail&&owners[key+along*bays]===owners[key])bays++;
      }
      const score=(facade?2+bays*.57:0)+jitter(key,face,19)*.55;
      if(score>row.edge){
        row.edge=score;row.face=face;
        row.x=x+stepX*(axis?bays*.5:sign>0?1:0);
        row.z=z+stepZ*(axis?sign>0?1:0:bays*.5);
        row.span=bays*span;
      }
      if(facade){
        const origin=face===0?-z-stepZ:face===1?z:face===2?x:-x-stepX;
        b.panel(boundary,face,wall,origin/32+t.phase,-(y+4)/32,span/32,.125,finish);
        if(f===layer.end-1){
          const rim=boundary.slice();
          rim[1]=y+3.45;rim[axis+(sign===1?3:0)]+=.17*sign;
          b.panel(rim,face,-1,0,0,1,1,edgeTint);
        }
        continue;
      }
      // A broken slab exposes ribs, reinforcement and the dark ceiling. Each
      // lip has an irregular shear line, rather than a solid four-metre wall.
      boundary[4]=y+.32;
      b.panel(boundary,face,-1,0,0,1,1,ceiling);
      boundary[4]=y+4;
      const jittered=jitter(key,t.id,face);
      if(!exterior&&jittered<.54)continue;
      const point=(u,h,d)=>axis===0?[x+(sign>0?stepX:0)+d*sign,y+h,z+u*stepZ]:
        [x+u*stepX,y+h,z+(sign>0?stepZ:0)+d*sign];
      if(exterior||jittered>.8){
        const side=jittered>.62?.13:.86,dx=.057*(jittered-.2);
        polygon(b,[point(side-.035,.13,-.11),point(side+.035,.13,-.1),
          point(side+.035+dx,4,-.01),point(side-.035+dx,4,-.25)],null,steel,-1,false,true);
        polygon(b,[point(side+.035,.13,-.1),point(side+.035,.13,-.48),
          point(side+.035+dx,4,-.42),point(side+.035+dx,4,-.01)],null,char,-1,false,true);
      }
      if(detail<=0||(!exterior&&jittered<.89))continue;
      detail--;
      let a=point(0,.32,.13);
      for(let j=1;j<=3;j++){
        const c=point(j/3,.27+jitter(j,face,key)*.22,.14+.72*jitter(j,key,face));
        polygon(b,[point((j-1)/3,.32,-.035),point(j/3,.32,-.035),c,a],null,ash,-1,false,true);
        polygon(b,[a,c,[c[0],y+.06,c[2]],[a[0],y+.02,a[2]]],null,j%2?steel:char,-1,false,true);
        if(j===2)rod(b,a,point(.46,-.57*jittered,1.28),.035,iron);
        a=c;
      }
    }
    if(exterior)appendTrim(key,row);
  }
  return rows;
}
