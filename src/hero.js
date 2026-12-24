import * as THREE from 'three';
import {nozzle32} from './thrust32.js';

// Local +Z is the back of the pilot. All moving pieces are rigid and pivot
// at their anatomical joints. Each joint is batched once, including its lamps.
const PI = Math.PI;
const [rubber, dark, shell, edge, accent, ceramic, vent, strip, light, brass, gold, alloy] =
  [0,1,2,3,4,5,6,7,8,9,10,11];
import {suits, finishes, suitRig} from './suits.js';
import {makeAssembly} from './assembly.js';
import {makeMotion} from './motion.js';
import {fitTitan} from './titan19.js';
import {armor25} from './armor25.js';

function armorMaterial() {
  const detail={value:0},finishMap={value:null};
  const current={value:new THREE.Vector3()};
  const shade={value:0}, studio={value:0}, forward={value:0}, nozzle={value:0};
  const colors = finishes[0].map(c => new THREE.Color(c));
  const finish = [
    [.68,.12,0],[.34,.81,0],[.219,.815,0],[.22,.88,0],
    [.17,.82,0],[.212,.81,0],[.65,.18,0],[.148,.22,1.62],
    [.14,.18,3.3],[.29,.85,0],[.283,.891,0],[.275,.84,0]
  ].map(v => new THREE.Vector3(...v));
  const material = new THREE.MeshPhysicalMaterial({
    side:THREE.DoubleSide, roughness:1, metalness:1, clearcoat:.55, clearcoatRoughness:.16
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.cover=shade;
    shader.uniforms.titanDetail=detail;
    shader.uniforms.finishMap=finishMap;
    shader.uniforms.studio=studio;
    shader.uniforms.forwardLean=forward;
    shader.uniforms.flightGlow=nozzle;
    shader.uniforms.suitCurrent=current;
    shader.uniforms.driveTint={value:colors[7]};
    shader.uniforms.plateColors = {value:colors};
    shader.uniforms.plateFinish = {value:finish};
    shader.vertexShader = `
      attribute float plateIndex, zone;
      uniform vec3 plateColors[12];
      uniform vec3 plateFinish[12];
      varying vec3 vPlate, vFinish, vCastPos;
      varying float vGold, vZone, vTrim;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vPlate = plateColors[int(plateIndex)];
      vFinish = plateFinish[int(plateIndex)];
      vCastPos = position;
      vZone = zone;
      vTrim = step(8.5,plateIndex)+1.-step(.5,abs(plateIndex-3.));
      vGold = 1.0-step(.5,abs(plateIndex-10.0));
    `);
    shader.fragmentShader = 'uniform vec3 suitCurrent,driveTint; uniform sampler2D finishMap; uniform float titanDetail, cover, studio, forwardLean, flightGlow; varying vec3 vPlate, vFinish, vCastPos; varying float vGold, vZone, vTrim;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vPlate;')
      .replace('#include <roughnessmap_fragment>', `
        // Attenuate the tiny abrasion pattern with distance to avoid sparkle.
        vec3 p=fract(floor(vCastPos*660.)*.1031);
        p+=dot(p,p.zyx+33.33);
        float grain=fract((p.x+p.y)*p.z)-.5;
        float roughnessFactor=vFinish.x+.032*grain*(1.-.76*titanDetail*(1.-step(.5,abs(vZone-5.))))*clamp(1.0-length(fwidth(vCastPos))*165.,0.,1.);
        // Local projection keeps the baked grain anchored during assembly.
        vec2 surfaceUv=(vCastPos.xy+vCastPos.z*vec2(.73,-.51))*14.6;
        float detailWeight=titanDetail*(1.-.78*(1.-step(.5,abs(vZone-5.))))*(1.-smoothstep(.002,.006,length(fwidth(vCastPos))))
          *(1.-step(.1,vFinish.z))*vFinish.y;
        vec4 finishSample=vec4(.5,.5,.5,0.);
        if(titanDetail>.0)finishSample=texture2D(finishMap,surfaceUv);
        roughnessFactor+=detailWeight*((finishSample.b-.5)*.24+finishSample.a*.065);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.305,.236),detailWeight*finishSample.a*.22);
      `)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        if(titanDetail>.0){
          vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
          vec3 x=cross(dy,normal),y=cross(normal,dx);
          vec3 tangent=x*dFdx(surfaceUv.x)+y*dFdy(surfaceUv.x);
          vec3 bitangent=x*dFdx(surfaceUv.y)+y*dFdy(surfaceUv.y);
          float normScale=inversesqrt(max(1.e-20,max(dot(tangent,tangent),dot(bitangent,bitangent))));
          vec2 slope=(finishSample.rg-.5)*(.075*detailWeight);
          normal=normalize(normal+normScale*(slope.x*tangent+slope.y*bitangent));
        }
      `)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += vPlate * vFinish.z;
        float rim = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
        totalEmissiveRadiance += vec3(.026,.046,.069)*rim*rim*rim*vFinish.y;
        // Reflections of the two narrow high-rises beside the hero fill in
        // the missing vertical highlights in the sky-only environment map.
        vec3 refl=reflect(-normalize(vViewPosition),normal);
        float cityLight=pow(abs(dot(refl,normalize(vec3(.79,.24,.63)))),72.);
        cityLight+=.7*pow(abs(dot(refl,normalize(vec3(-.84,.49,.30)))),112.);
        // Broad light reflected in the faceplate, with a much narrower
        // strip of cool light at the rim. Use the actual view reflection
        // so the highlight sweeps across facets as the pilot turns.
        vec2 keyOffset=(refl.xy-vec2(-.416,.171))*vec2(2.47,3.98);
        float box=exp(-dot(keyOffset,keyOffset))*smoothstep(.2,.6,refl.z);
        float band=exp(-pow(abs(refl.y-.418+.09*refl.x)*12.0,2.0));
        totalEmissiveRadiance+=vGold*(box*vec3(.554,.416,.135)+band*vec3(.092,.12,.128));
        totalEmissiveRadiance+=cityLight*vFinish.y*mix(vec3(.42,.46,.49),vPlate,.55);
      `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Indirect illumination is lower under the roof, with the brighter
      // reflected edges of each passing light bar retained.
      float red=clamp(vPlate.r*1.35-vPlate.b,0.,1.);
      outgoingLight+=cover*red*vec3(.91,.17,.22)*exp(-pow(abs(refl.y-.075)*11.,2.))*pow(max(refl.z,0.),6.);
      vec2 spot=(refl.xy-vec2(-.37,.11))*vec2(2.23,1.96);
      float stripLight=exp(-dot(spot,spot))*smoothstep(.1,.66,refl.z);
      outgoingLight+=cover*red*(vec3(.049,.002,.001)+vec3(1.69,.13,.105)*stripLight);
      outgoingLight*=mix(vec3(1.),vec3(.65,.48,.53),cover*(1.-step(.4,vFinish.z)));
      outgoingLight+=cover*pow(rim,4.)*vec3(.06,.14,.26);
      if(cover>.001 && vFinish.z<.1) {
         // The roof casts the shaded side of the pilot into silhouette.
         // Keep reflections from the narrow ceiling windows along the ridge.
         vec3 r=normalize(vec3(.32,.33,.84));
         float windowLight=pow(max(0.,dot(refl,r)),22.);
         float metal=clamp(vFinish.y,0.,1.);
         float visor=step(4.5,vZone)*(1.-step(5.5,vZone));
         float limb=step(2.5,vZone)*(1.-step(4.5,vZone));
         vec3 ceiling=vec3(1.6,.33,.27)*windowLight*red;
         outgoingLight*=mix(vec3(1.),vec3(.46,.29,.34)-limb*.13,cover);
         outgoingLight+=cover*metal*(ceiling*(.15+.61*visor)+
             vec3(.16,.19,.24)*pow(max(0.,dot(refl,normalize(vec3(-.84,.46,-.31)))),26.));
         float upper=(1.-step(.5,vZone))*smoothstep(.325,.415,vCastPos.y);
         float pauldron=1.-step(.5,abs(vZone-2.));
         float belt=1.-step(.5,abs(vZone-7.));
         float trim2=step(5.5,vZone)*(1.-step(6.5,vZone));
         float key=pow(max(0.,dot(refl,normalize(vec3(.32,.68,.79)))),13.);
         float strip2=pow(max(0.,dot(refl,normalize(vec3(-.27,.1,.97)))),17.);
         float lip=pow(max(0.,dot(refl,normalize(vec3(.19,.87,-.33)))),9.);
         float sun=pow(max(0.,dot(refl,normalize(vec3(-.72,.6,.35)))),14.);
         vec3 glow=red*vec3(.75,.073,.085);
         if(limb>.1)outgoingLight*=.69;
         if(vZone<.5 && vCastPos.z>.072)outgoingLight*=.58;
         outgoingLight+=cover*(upper*(glow*(key*.11+sun*.24)+.011*red*vec3(1.,.04,.04))+
           pauldron*(glow*(key+lip+sun+.062)+vec3(.3,.34,.41)*key)+
           belt*(glow*(key*1.14+strip2*1.06+.082)+vec3(1.,.4,.31)*strip2*.52)+
           (.014*red+trim2*.038)*vec3(1.,.026,.018)+
           forwardLean*(1.-step(.5,vZone))*smoothstep(.05,.29,vCastPos.y)*(1.-smoothstep(.35,.5,vCastPos.y))*
           (glow*(.12+lip*.32)+vec3(.032,.035,.041)*(1.-red)*metal*metal));
         // Match metal by its assigned finish. These positions are already
         // transformed by the rib and waist cuts in finish().
         float spineRail=(1.-step(.5,vZone))*smoothstep(.133,.158,vCastPos.z)*
           (1.-smoothstep(.019,.032,abs(vCastPos.x)))*smoothstep(-.024,.012,vCastPos.y)*(1.-smoothstep(.305,.323,vCastPos.y));
         float shutter=cover*forwardLean;
         float skylight=pow(max(0.,dot(refl,normalize(vec3(.26,.26,.92)))),8.);
         float glint=pow(max(0.,dot(refl,normalize(vec3(-.69,.55,.52)))),12.);
         outgoingLight+=shutter*spineRail*metal*vTrim*vec3(.69,.78,.85)*
               (.17+.38*skylight+.22*key+.52*strip2+.72*glint)*(.58+.47*smoothstep(.15,.23,vCastPos.y));
         outgoingLight+=shutter*trim2*metal*vTrim*vec3(.72,.76,.81)*(.33+.86*key+.63*glint);
         if(vZone<.5 && vCastPos.z>.118){
           float crease=(1.-smoothstep(.058,.111,abs(vCastPos.x)))*smoothstep(.246,.309,vCastPos.y)*(1.-smoothstep(.344,.451,vCastPos.y));
           outgoingLight+=shutter*crease*glow*(.33+skylight*1.14+strip2*1.29);
         }
         if(visor>.5 && vCastPos.z>.03){
           float arc=exp(-pow(abs(vCastPos.y-.158)*86.,2.));
           outgoingLight+=shutter*red*(vec3(.57,.057,.063)*arc*(.49+skylight+.65*strip2)+vec3(.063,.002,.001));
         }
         if(belt>.5 && vCastPos.z>.06) {
           vec2 p=(vCastPos.xy-vec2(-.034,.075))*vec2(21.,26.);
           outgoingLight+=shutter*red*exp(-dot(p,p))*(vec3(3.35,.17,.19)+vec3(2.9,.95,.89)*skylight);
         }
         outgoingLight+=shutter*pauldron*(glow*(.16+.51*skylight)+vec3(1.,1.43,1.52)*(pow(glint,4.)+vTrim*(.38+.96*key)));
         if(vZone<.5 && vCastPos.z>.075){
           float cut=smoothstep(.091,.15,abs(vCastPos.x));
           float flank=pow(max(0.,dot(refl,normalize(vec3(.94,.21,.29)))),12.);
           outgoingLight+=shutter*red*cut*(glow*(.091+.62*flank+.31*skylight));
         }
         if(vZone>3.5 && vZone<4.5){
           outgoingLight*=1.-.49*shutter;
           outgoingLight+=shutter*glow*(.053+.26*key);
         }
         if(vZone>2.5 && vZone<3.5){
           outgoingLight*=1.-.49*shutter;
           outgoingLight+=shutter*vTrim*vec3(.31,.28,.3)*(.16+.51*key+.23*glint);
         }
         if(vZone>2.5 && vZone<3.5)outgoingLight+=vec3(.69,.13,.09)*red*pow(max(0.,dot(refl,normalize(vec3(.03,.38,.91)))),26.)*(1.-.74*forwardLean);

      }
      if(vZone<.5 && vCastPos.z>.174 && vFinish.z>.1) {
         outgoingLight*=1.-smoothstep(.66,.93,forwardLean);
      }
      // Inactive emitters are dark glass. The flight shader supplies the plume.
      if(vZone>7.5 && vFinish.z>.1){
         float emitter=1.-smoothstep(8.,9.,vZone);
         outgoingLight*=mix(.006+.994*flightGlow,.39+forwardLean*.10,emitter);
      }
      // Reflections of the inspection bay softboxes. All lobes travel
      // with the reflected view direction as the suit rotates on its stand.
      if(studio>.001 && vFinish.z<.1) {
        vec3 blue=vec3(.94,1.02,1.29);
        if(vZone<.5) {
          outgoingLight*=vec3(.36,.3,.34);
          outgoingLight+=red*vec3(.076,.003,.008);
        } else if(vZone<1.5) {
          vec3 a=(refl-vec3(-.53,.39,.73))*vec3(2.7,4.7,3.1);
          vec3 b=(refl-vec3(.98,.13,.14))*vec3(3.2,5.5,6.4);
          vec3 c=(refl-vec3(.13,.14,.98))*vec3(5.5,5.,2.);
          float fold=1.-smoothstep(.415,.454,vCastPos.y-.23*abs(vCastPos.x));
          outgoingLight*=vec3(.73,.64,.65);
          outgoingLight+=red*vec3(.087,.004,.009);
          outgoingLight+=fold*red*(vec3(2.85,1.62,1.23)*exp(-dot(a,a))+
                         blue*2.35*exp(-dot(b,b))+vec3(2.8,1.52,1.64)*exp(-dot(c,c)));
        } else if(vZone<2.5) {
          outgoingLight*=vec3(.54,.44,.47);
          outgoingLight+=red*vec3(.16,.008,.014);
          vec3 a=(refl-vec3(.39,.66,-.63))*vec3(5.7,6.2,6.1);
          vec3 b=(refl-vec3(-.39,.65,-.64))*vec3(7.,13.,13.);
          float rimLight=2.8*exp(-dot(a,a))+.89*exp(-dot(b,b));
          rimLight+=2.3*pow(max(0.,dot(refl,normalize(vec3(.2,.94,.26)))),23.);
          outgoingLight+=blue*rimLight*smoothstep(.048,.072,vCastPos.y);
          outgoingLight+=blue*red*.39*smoothstep(.025,.077,vCastPos.y)*max(0.,normal.y);
        } else if(vZone<3.5) {
          vec3 a=(refl-vec3(-.41,.34,.83))*vec3(1.62,2.38,1.44);
          float upper=1.-smoothstep(.19,.355,-vCastPos.y);
          outgoingLight*=vec3(.115,.108,.13);
          outgoingLight+=red*(vec3(.077,.002,.006)+vec3(1.22,.093,.074)*exp(-dot(a,a))*(.21+.79*upper));
          outgoingLight+=vTrim*vec3(.236,.247,.32)*(.52+.45*max(0.,refl.y));
        } else if(vZone<4.5) {
          outgoingLight*=vec3(.46,.39,.45);
          outgoingLight+=red*vec3(.117,.003,.011);
        } else if(vZone>8.5) {
          outgoingLight*=vec3(.074,.062,.059);
          outgoingLight+=red*vec3(.047,.002,.004);
        } else if(vZone>7.5) {
          outgoingLight+=red*vec3(.25,.006,.012);
        } else {
          vec2 fill=(refl.yz+vec2(.085,.04))*vec2(6.6,2.24);
          outgoingLight*=1.-vGold*.68;
          float wash=exp(-pow(abs(refl.y-.083)*4.1,2.));
          outgoingLight+=vGold*vec3(.37,.305,.132)*wash*smoothstep(.04,.77,refl.z);
          outgoingLight+=vGold*vec3(.08,.27,.39)*exp(-pow(abs(refl.y-.344)*10.,2.))*smoothstep(.2,.82,refl.z);
          outgoingLight+=vGold*vec3(1.7,1.56,.81)*exp(-dot(fill,fill))*step(.8,-refl.x);
          // The ring light behind the inspection camera gets broader as
          // the lens pulls back. Gold stays warm in the close-up.
          float arcLamp=studio*vGold*smoothstep(1.92,4.27,length(vViewPosition));
          float shine=pow(max(0.,normal.z),3.);
          outgoingLight=mix(outgoingLight,vec3(1.,.79,.45)*(.068+shine*(.17+.59*wash))+outgoingLight*.11,arcLamp*.53);
          outgoingLight+=blue*2.1*pow(max(0.,dot(refl,normalize(vec3(.88,.47,-.11)))),38.);
        }
      }
      // Emission travels through the suit's existing inlays. Restrict
      // bounce light to upper armour, and leave all opaque plate edges solid.
      if(suitCurrent.x>.001 && vZone<4.5){
        float offset=vZone<1.5?abs(vCastPos.x):.19+.106*vZone-vCastPos.y;
        float trace=abs(fract(offset*.97-suitCurrent.z+.5)-.5);
        float heat=1.-smoothstep(.0,.18,trace);
        float amount=(.29+.71*heat)*suitCurrent.x+.47*suitCurrent.y;
        float bevel=pow(rim,2.)*(.029+.11*vTrim);
        float metalGlint=smoothstep(.57,.98,abs(refl.x))*.083;
        float slot=smoothstep(.085,.35,vFinish.z);
        vec3 glow34=mix(driveTint,vec3(1.),.092);
        outgoingLight+=glow34*amount*(bevel+metalGlint+slot*1.95);
      }
      #include <opaque_fragment>
    `);
  };
  return {material, current, shade, studio, forward, nozzle, detail, finishMap, energy(value) {
    finish[7].z=1.9*value;finish[8].z=3.3*value;
  }, set(i) {colors.forEach((color,k) => color.setHex(finishes[i][k]));}};
}

const node = (parent,x=0,y=0,z=0) => {
  const o = new THREE.Group();
  o.position.set(x,y,z);
  parent.add(o);
  return o;
};

// Sweep chamfered profiles, recesses and bezels directly into a single buffer.
// A different paint slot for only the bevel catches small highlights at speed.
function fabrication(material) {
  const batches = new Map();
  const sections=[];
  function stage(j,name,side=0){
    const b=batch(j);
    (b.stages??=[]).push({index:b.idx.length,name,side});
  }
  function batch(j) {
    let dst = batches.get(j);
    if (!dst) batches.set(j,dst={pos:[],ids:[],idx:[]});
    return dst;
  }
  function skin(j,m,rings) {
    const dst=batch(j), n=rings[0].length;
    for(let t=0;t<rings.length;t++) {
      const base=dst.ids.length;
      for(let i=0;i<n;i++) {
        dst.pos.push(...rings[t][i]);
        dst.ids.push(m);
        if(t===0)continue;
        const a=base+i,b=base+(i+1)%n;
        dst.idx.push(a-n,b-n,b,a-n,b,a);
      }
    }
  }
  const join=(j,m,a,b)=>skin(j,m,[a,b]);
  function cap(j,m,r) {
    const dst=batch(j), base=dst.ids.length;
    const center=[0,0,0];
    for(const p of r) {
      for(let k=0;k<3;k++) center[k]+=p[k]/r.length;
      dst.pos.push(...p);dst.ids.push(m);
    }
    dst.pos.push(...center);dst.ids.push(m);
    for(let i=0;i<r.length;i++)dst.idx.push(base+i,base+(i+1)%r.length,base+r.length);
  }
  // Monotone cubic loft: no overshoot on the short bevels of a shell.
  function body(j,m,profiles,trim=m,segments=32) {
    const rings=[];
    const tangent=(a,b)=>a*b<=0?0:2*a*b/(a+b);
    const pp=profiles.map(([y,w,d,x=0,z=0])=>[y,w,d,x,z]);
    const last=pp.length-1;
    for(let k=0;k<last;k++) {
      const a=pp[Math.max(0,k-1)],b=pp[k],c=pp[k+1],d=pp[Math.min(last,k+2)];
      const h=c[0]-b[0],divs=h<.015?2:h<.05?3:6;
      for(let q=k?1:0;q<=divs;q++){
        const u=q/divs;
        const [y,w,depth,x,z]=b.map((v,i)=>{
          const sec=(c[i]-v)/h;
          const d0=k?tangent((v-a[i])/(b[0]-a[0]),sec):sec;
          const d1=k<last-1?tangent(sec,(d[i]-c[i])/(d[0]-c[0])):sec;
          return v+(c[i]-v)*u*u*(3-2*u)+h*u*(1-u)*((1-u)*d0-u*d1);
        });
        rings.push(Array.from({length:segments},(_,n)=>{
        const t = 2*PI*(n+0.5)/segments;
        const shape = f => Math.sign(f)*Math.pow(Math.abs(f),.86);
        return [x+w*shape(Math.cos(t)), y, z+depth*shape(Math.sin(t))];
        }));
      }
    }
    cap(j,m,rings[0]);
    if(trim===m)skin(j,m,rings);
    else {
      join(j,trim,rings[0],rings[1]);
      skin(j,m,rings.slice(1,-1));
      join(j,trim,rings.at(-2),rings.at(-1));
    }
    cap(j,m,rings.at(-1));
  }
  // Each panel has rounded corners, a rolled edge and a convex crown.
  // The host bone's mapping wraps it around the underlying anatomy.
  function plate(j,m,side,poly,z,depth=.012,trim=m,inset=.09) {
    const x0=poly.reduce((t,p)=>t+p[0],0)/poly.length;
    const y0=poly.reduce((t,p)=>t+p[1],0)/poly.length;
    const contour=[];
    poly.forEach((v,i)=>{
      const prev=poly[(i+poly.length-1)%poly.length],next=poly[(i+1)%poly.length];
      for(let k=0;k<=3;k++){
        const t=k/3;
        contour.push(v.map((f,r)=>f+.12*((prev[r]-f)*(1-t)**2+(next[r]-f)*t*t)));
      }
    });
    const width=Math.max(...poly.map(p=>p[0]))-Math.min(...poly.map(p=>p[0]));
    const crown=Math.min(.009,.058*width,.2*Math.abs(depth))*Math.sign(depth);
    const bevel=Math.min(.005,Math.abs(depth)*.27)*Math.sign(depth);
    const ring=(k,v)=>contour.map(([x,y])=>{
      const a=side*(x0+k*(x-x0)),b=y0+k*(y-y0);
      const offset=j.wrap?j.wrap(a,b,z):0;
      return [a,b,v-Math.sign(z)*offset];
    });
    const a=ring(1,z-depth),b=ring(1,z-bevel),c=ring(1-inset,z);
    join(j,m,a,b);
    skin(j,trim,[b,ring(1-inset*.28,z-bevel*.26),c]);
    const surface=[c];
    for(const q of [.72,.47,.23,.09])surface.push(ring(q,z+crown*(1-q*q)));
    skin(j,m,surface);
    cap(j,m,surface.at(-1));cap(j,m,a);
  }
  function rod(j,m,a,b,r,r2=r,n=14){
    const axis=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const u=new THREE.Vector3(Math.abs(axis.x)<.95?1:0,0,Math.abs(axis.x)<.95?0:1).cross(axis).normalize();
    const v=new THREE.Vector3().crossVectors(u,axis);
    function ring(p,w) {
      return Array.from({length:n},(_,i)=>{
        const t=2*PI*i/n;
        return new THREE.Vector3(...p).addScaledVector(u,Math.cos(t)*w).addScaledVector(v,Math.sin(t)*w).toArray();
      });
    }
    const aa=ring(a,r),bb=ring(b,r2);
    join(j,m,aa,bb);cap(j,m,aa);cap(j,m,bb);
  }
  // Ruled hard-surface panels. Adjacent columns share a smooth normal only
  // inside the same panel, leaving separate highlight lines on stamped ridges.
  function patch(j,m,rows,steps=3){
    const dst=batch(j), n=rows[0].length;
    for(let i=0;i<rows.length;i++){
      const base=dst.ids.length;
      const row=rows[i];
      for(let k=0;k<(n-1)*steps+1;k++) {
        const col=Math.min(n-2,Math.floor(k/steps)),u=k/steps-col;
        const a=row[Math.max(0,col-1)], b=row[col], c=row[col+1], d=row[Math.min(n-1,col+2)];
        for(let l=0;l<3;l++)dst.pos.push(b[l]+(c[l]-b[l])*u+
          .42*u*(1-u)*((1-u)*(2*b[l]-a[l]-c[l])+u*(2*c[l]-b[l]-d[l])));
        dst.ids.push(m);
        if(i>0&&k>0){
          const v=base+k, stride=(n-1)*steps+1;
          dst.idx.push(v-stride-1,v-stride,v,v-stride-1,v,v-1);
        }
      }
    }
  }
  function finish(){
    for (const [j,{pos,ids,idx,stages}] of batches) {
      const g = new THREE.BufferGeometry();
      // Recut each rigid shell before binding it. Scaling the bone itself
      // would shear the wrist and calf when the parent rotates.
      if(j.cut)for(let k=0;k<pos.length;k+=3){
        const [width,depth]=j.cut(pos[k+1],pos[k+2]);
        pos[k]*=width;
        pos[k+2]*=depth;
      }
      delete j.cut;
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('plateIndex',new THREE.Uint8BufferAttribute(ids,1));
      // Lighting groups share the original geometry, including the movable
      // plates during suit assembly. A single byte per vertex, no new draws.
      const zones=new Uint8Array(ids.length).fill(j.finishZone??0);
      if(stages)for(let k=0;k<stages.length;k++){
        if(stages[k].name!=='chest')continue;
        const end=stages[k+1]?.index??idx.length;
        for(let i=stages[k].index;i<end;i++)zones[idx[i]]=1;
      }
      g.setAttribute('zone',new THREE.BufferAttribute(zones,1));
      g.setIndex(idx);
      g.computeVertexNormals();
      const mesh=new THREE.Mesh(g,material);
      mesh.castShadow=false;
      if(stages)sections.push({mesh,stages});
      j.add(mesh);
    }
    batches.clear();
  }
  return {body,plate,rod,patch,skin,cap,finish,stage,sections};
}

// One repeatable, tileable turbulence field shared by every nozzle. Advecting
// a 3D field keeps both sides of the plume coherent as the chase camera banks.
let ionField;
function ionNoise(){
  if(ionField)return ionField;
  const data=new Uint8Array(32*32*32*4);
  let seed=50174;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  const f=new THREE.Data3DTexture(data,32,32,32);
  f.magFilter=f.minFilter=THREE.LinearFilter;
  f.wrapS=f.wrapT=f.wrapR=THREE.RepeatWrapping;
  f.needsUpdate=true;
  return ionField=f;
}

function makePlume(parent,hand,label='Ion plume') {
  const group=node(parent);
  const uniforms={
    t:{value:0},tint:{value:new THREE.Color()},noiseField:{value:ionNoise()},taps:{value:9},onset:{value:0},shear:{value:new THREE.Vector2()},
    intensity:{value:0},pulse:{value:1},boost:{value:0},flash:{value:0}
  };
  // The box only bounds the camera rays. Integrate the hot knots and slower
  // entrained gas across the ray inside that box, including end-on views.
  const core=new THREE.ShaderMaterial({
    name:label,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms,
    vertexShader:`
      varying vec3 entry,eye;
      varying float range;
      void main(){
        entry=position;
        mat3 basis=mat3(modelViewMatrix);
        // Keep the near-facing tail inside the camera frustum during close
        // fly-bys. Only foreshorten a column that would hit the lens.
        float headroom=max(.05,-modelViewMatrix[3].z-.35);
        basis[1]*=min(1.,headroom/max(.001,-basis[1].z));
        vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        eye=(-modelViewMatrix[3].xyz*basis)/scale2;
        vec4 mv=vec4(basis*position+modelViewMatrix[3].xyz,1.);
        range=-mv.z;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      precision highp sampler3D;
      varying vec3 entry,eye;
      varying float range;
      uniform sampler3D noiseField;
      uniform float t,intensity,pulse,boost,flash,onset;
      uniform int taps;uniform vec2 shear;
      uniform vec3 tint;
      void main(){
        vec3 dir=normalize(entry-eye);
        vec3 farPlane=mix(vec3(-1.9,-1.,-1.9),vec3(1.9,0.,1.9),step(vec3(0.),dir));
        vec3 spans=abs(farPlane-entry)/max(abs(dir),vec3(.00001));
        float distanceInside=min(min(spans.x,spans.y),spans.z);
        vec3 delta=dir*(distanceInside/float(taps));
        vec3 p=entry+.5*delta;
        vec2 energy=vec2(0.);
        for(int i=0;i<taps;i++){
          float f=clamp(-p.y,0.,1.);
          vec2 stream=p.xz-shear*f*f;
          float phase=f*pulse-t*(2.5+.7*boost);
          stream+=vec2(cos(phase*.31),sin(phase*.31))*.105*f;
          vec3 q=vec3(stream*2.7,f*(7.+boost*11.)-t*(9.+boost*4.));
          vec4 n=texture(noiseField,q/32.)-.5;
          vec4 d=taps<=4?vec4(0.):texture(noiseField,(q*2.35+vec3(2.,8.,.54*t))/32.)-.5;
          float mixAir=smoothstep(.04,.77,f);
          vec2 offset=(.026+.64*mixAir)*(n.rg+.44*d.rg);
          vec2 radial=stream+offset;
          float r2=dot(radial,radial);
          float billow=1.+(.32+1.12*mixAir)*(n.b+.48*d.b);
          // Standing pressure cells narrow down the hot stream. A faster
          // front travels through them once on ignition.
          float cells=cos(phase*(.74+.12*f));
          float shock=cells*(.16+.103*boost)*(1.-f);
          float front=onset*exp(-190.*pow(abs(f-.88+.85*onset),2.));
          float radius=.64+.28*smoothstep(.0,.13,f)-.69*f+shock+.20*front;
          float shape=1.-smoothstep(.055,.985,f);
          float heat=max(.0,1.+shock+front*1.52+n.a*(.35+1.4*f)+d.a*(.11+1.38*f));
          float bore=r2/max(.012,radius*radius);
          energy.x+=exp(-bore*4.65)*heat*shape*shape*(.74+.75*max(.0,-cells)*boost);
          float band=(bore-.82);
          energy.y+=exp(-band*band*8.)*(.25+.46*boost+.92*front)*shape;
          energy.y+=exp(-r2*2.3/max(.09,billow*(.69+.41*mixAir)))*heat*shape;
          p+=delta;
        }
        energy*=distanceInside*(1.+.8*dir.y*dir.y)/float(taps);
        vec3 hot=mix(vec3(1.),tint,.33);
        vec3 gas=mix(tint,vec3(.76,.98,1.),flash*.73+onset*.19);
        vec3 radiance=hot*(1.-exp(-energy.x*2.52))+gas*(1.-exp(-energy.y*.84));
        gl_FragColor=vec4(radiance,intensity*smoothstep(.03,.34,range));
      }`
  });
  const volume=new THREE.BoxGeometry(3.8,1,3.8);
  volume.translate(0,-.5,0);
  group.add(new THREE.Mesh(volume,core));

  // Short, radial nozzle bloom. No horizontal flare across the pilot.
  const flare=new THREE.ShaderMaterial({
    name:'Nozzle bloom',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms,
    vertexShader:`varying vec2 xy;
      void main(){
        xy=uv*2.-1.;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 xy;
      uniform vec3 tint;
      uniform float intensity;
      void main(){
        float r2=dot(xy,xy);
        vec3 halo=.59*mix(vec3(1.),tint,.27)*exp(-r2*102.)+tint*(.43*exp(-r2*18.)+.105*exp(-r2*4.6));
        gl_FragColor=vec4(halo,intensity);
      }`
  });
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(9,9),flare);
  group.add(halo);
  const iris=nozzle32(group,uniforms,hand);
  const rot=new THREE.Quaternion(),offset=new THREE.Euler();
  const cruiseColor=new THREE.Color(0x61caff),warmColor=new THREE.Color(0xff931e),burstColor=new THREE.Color(0x1cf3ff);
  return function updateExhaust(t,thrust,boost,suit,axis,pitch,roll,ignition=0,burst=0){
    group.visible=thrust>.02;
    if(!group.visible){iris(t,0,0,0,0);return}
    const tint=uniforms.tint.value;
    tint.setHex(suit===0 ? 0xff810d : finishes[suit][strip]);
    if(!suit)tint.lerp(cruiseColor,Math.min(1,boost*2.7)*(1-ignition));
    const cold=uniforms.flash.value=THREE.MathUtils.smoothstep(burst,.801,.969);
    const heat=THREE.MathUtils.smoothstep(burst,.36,.68)*(1-cold);
    if(!suit&&burst>0)tint.lerp(warmColor,heat).lerp(burstColor,cold);
    const [diameter,stretch,rate]=suits[suit].jet;
    uniforms.t.value=t*(.65+.35*rate);
    uniforms.boost.value=boost;
    uniforms.pulse.value=23+2*rate+8*stretch+boost*11;
    uniforms.intensity.value=THREE.MathUtils.smoothstep(thrust,0,.32)*(.95+.05*Math.sin(t*21*rate));
    const jitter=1+.031*Math.sin(t*29*rate)+.025*Math.cos(t*17);
    const width=(hand?.043:.071)*(.57+.43*diameter)*(1+.17*boost+.4*cold)*Math.sqrt(thrust);
    const length=(hand?.39:.67)*(.48+.43*stretch)*(1+.23*ignition+.49*cold-.32*heat)*(1+2.32*boost)*thrust*jitter;
    iris(t,thrust,boost,width,length);
    uniforms.shear.value.set(THREE.MathUtils.clamp(1.38*roll,-.48,.48),-.31*Math.sin(pitch)*boost);
    group.scale.set(width,length*(1+uniforms.onset.value*.16),width);
    halo.position.y=-.28*width/length;
    // Keep the nozzle origin bound to the rig even as the pilot banks.
    parent.getWorldQuaternion(group.quaternion).invert().multiply(axis);
    group.quaternion.multiply(rot.setFromEuler(offset.set(pitch,0,roll)));
  };
}

// Comet's short auxiliary jets are fixed to the sliding turbine housing.
// Their local axis follows the calf, even when the ankle gimbals separately.
function fitAuxiliaryJets(limbs){
  const drives=[];
  for(const {knee,s} of limbs){
    const mount=knee.children.find(c=>c.userData.attachment23==='CometTurbine');
    if(!mount)continue;
    const nozzle=node(mount,s*.094,-.370,.058);
    nozzle.name='Comet afterburner';
    nozzle.scale.setScalar(.68);
    const fire=makePlume(nozzle,true,'Comet turbine plume');
    const axis=new THREE.Quaternion();
    drives.push(state=>{
      const boost=state.boost||0;
      nozzle.visible=!!(state.fly&&!state.showcase&&!state.statue&&boost>.08);
      if(!nozzle.visible)return;
      nozzle.getWorldQuaternion(axis);
      fire((state.time||0)+.17*s,THREE.MathUtils.smoothstep(boost,.08,.94),boost,20,axis,0,0);
    });
  }
  return drives;
}

// The four fingers share three hinge rows. Each row is a rigid batch,
// including the hinge housings, so flexion does not stream vertices each frame.
// Panel and finger profiles use millimetres in wrist space. +Z is the back
// of the hand. The thumb faces forward with both arms hanging at the sides.
function makeGlove(wrist,s,{skin,cap,body,plate,rod,patch}) {
  const knuckles=node(wrist,0,-.099,-.001)
  const tips=node(knuckles,0,-.047,0)
  const distal=node(tips,0,-.026,0)
  const thumb=node(wrist,s*.043,-.043,-.014)
  const thumbTip=node(thumb,0,-.061,0)
  for(const part of [knuckles,tips,distal,thumb,thumbTip])part.finishZone=8

  const mm=(x,y,z)=>[x*.001*s,y*.001,z*.001]
  const panel=(m,rows)=>patch(wrist,m,rows.map(r=>r.map(p=>mm(...p))),2)
  // The dorsal shell rolls around the four knuckles. The emitter sits in a
  // separate circular recess in the palm, clear of the folding fingers.
  body(wrist,rubber,[[-.105,.043,.017,0,.002],[-.094,.05,.021,0,.002],
    [-.064,.049,.026],[-.03,.044,.029],[-.009,.041,.034],[.008,.037,.034]],dark,16)
  body(wrist,dark,[[-.032,.044,.031],[-.026,.046,.035],[-.015,.043,.036],[-.01,.04,.034]],alloy,16)
  const back=[
    [[-39,-8,-1],[-32,-11,25],[-15,-14,36],[6,-13,38],[31,-11,26],[39,-9,4]],
    [[-48,-37,-9],[-46,-34,19],[-21,-42,33],[8,-44,37],[34,-38,30],[48,-35,7]],
    [[-54,-75,-9],[-50,-73,17],[-31,-76,29],[12,-80,32],[44,-76,23],[52,-72,5]],
    [[-51,-91,-5],[-48,-90,15],[-29,-95,23],[11,-98,24],[44,-93,19],[52,-90,3]]
  ]
  panel(shell,back)
  panel(ceramic,[back[3],back[3].map(([x,y,z])=>[x*.95,y-1,z*.6])])
  for(const d of [-1,1]){
    panel(ceramic,[
      [[d*39,-24,-6],[d*46,-19,8],[d*36,-22,28],[d*15,-31,39]],
      [[d*44,-52,-17],[d*54,-53,5],[d*49,-56,25],[d*28,-69,34]],
      [[d*47,-82,-12],[d*56,-86,4],[d*49,-84,21],[d*37,-92,26]]
    ])
    panel(alloy,[
      [[d*15,-31,39],[d*28,-69,34],[d*37,-92,26]],
      [[d*18,-31,39],[d*31,-69,34],[d*40,-92,26]]
    ])
    panel(ceramic,[
      [[d*51,-79,4],[d*52,-76,-11],[d*34,-83,-20],[d*21,-90,-22]],
      [[d*51,-88,5],[d*50,-91,-11],[d*33,-95,-18],[d*15,-98,-16]]
    ])
  }
  wrist.wrap=(x,y)=>x*x*4+Math.max(0,-y-.042)*.16
  const badge=[[-.023,-.018],[.022,-.018],[.026,-.036],[0,-.071],[-.026,-.036]]
  plate(wrist,shell,s,badge,.04,.012,ceramic)
  plate(wrist,dark,s,[[0,-.021],[.017,-.036],[0,-.058],[-.017,-.036]],.044,.009,alloy)
  plate(wrist,light,s,[[0,-.028],[.011,-.037],[0,-.051],[-.011,-.037]],.046,.005,strip)
  delete wrist.wrap
  const bezel=(r,z)=>Array.from({length:24},(_,i)=>mm(r*Math.cos(i*PI/12),r*Math.sin(i*PI/12)-58,z))
  const steps=[[37,-17],[38,-31],[35,-35],[32,-36],[31,-39],[28,-43],[25,-43],[23,-40],[21,-43],[18,-44]]
  const rim=steps.map(a=>bezel(...a))
  ;[dark,ceramic,shell,dark,alloy,edge,vent,strip,strip].forEach((m,k)=>skin(wrist,m,[rim[k],rim[k+1]]))
  cap(wrist,light,rim.at(-1))

  // Slightly flattened oval cross section, broad on the dorsal side. A
  // rolled face and elastomer edge pick up two highlights as the hand closes.
  const contour=[[-1,0],[-.91,.65],[-.57,.96],[0,1.11],[.57,.96],[.91,.65],
    [1,0],[.9,-.64],[.58,-.91],[-.58,-.91],[-.9,-.64]]
  function finger(j,x,w,len,end,tip=false){
    const row=(t,width,depth,dz=0)=>contour.map(([u,v])=>
      mm(x+(end-x)*t/len+width*w*u,-t,dz+depth*w*v))
    const shellRings=tip?
      [row(.8,.81,.82),row(4,.98,1.04),row(len*.61,.95,.97),row(len*.84,.84,.83),row(len,.49,.59)]:
      [row(-w*.54,.72,.69),row(1,1,1.17,1),row(len*.38,.99,1.04),row(len-6,.89,.93),row(len-3,.76,.8)]
    const profile=shellRings.slice(0,-1)
    patch(j,shell,profile.map(r=>r.slice(1,6)),1)
    patch(j,ceramic,profile.map(r=>r.slice(5).concat(r.slice(0,2))),1)
    skin(j,tip?dark:alloy,shellRings.slice(-2))
    cap(j,ceramic,shellRings[0])
    cap(j,rubber,shellRings.at(-1))
    const a=mm(x-.94*w,0,0),b=mm(x+.94*w,0,0)
    rod(j,rubber,a,b,w*.00081,w*.00081,10)
    // Keep pivots flat between digits. Only the exposed pins need a cap.
    for(const d of [-1,1])if(x===0||x*d>30){
      rod(j,edge,mm(x+d*.91*w,0,0),mm(x+d*w,0,0),w*.00061,w*.00049,8)
      rod(j,vent,mm(x+d*w,0,0),mm(x+d*1.03*w,0,0),w*.00029,w*.00026,6)
    }
  }
  // Individual taper and fingertip lengths give the pinky and index their
  // own silhouettes on either side of the longer central pair.
  for(const [x,w,len] of [[38.5,13,21],[11.5,13.5,26],[-15,12.75,23],[-39,10.9,14]]){
    const mid=x*1.04,outer=x*1.07
    finger(knuckles,x,w,47,mid)
    finger(tips,mid,w*.92,26,outer)
    finger(distal,outer,w*.86,len,x*1.1,true)
    const guard=(y,k,z)=>[-1,-.74,0,.74,1].map(u=>
      mm(x+w*u*k,y+u*u*3,z-w*.5*u*u))
    const shellEdge=guard(-110,.9,12)
    patch(wrist,shell,[guard(-79,.57,29),guard(-92,.97,31),guard(-103,.98,25),shellEdge],1)
    patch(wrist,ceramic,[shellEdge,guard(-111,.91,4),guard(-107,.86,-4)],1)
  }
  // Two independent thumb segments. The base rolls in opposition over the
  // first two fingers only after they have folded around the aperture.
  body(wrist,ceramic,[[-.067,.006,.008,s*.041,-.015],[-.049,.016,.018,s*.042,-.014],
    [-.034,.015,.017,s*.04,-.015],[-.019,.009,.009,s*.032,-.01]],dark,10)
  finger(thumb,0,16.9,61,0)
  finger(thumbTip,0,14.4,39,0,true)
  const local=new THREE.Quaternion()
  function flex(amount){
    const grip=THREE.MathUtils.clamp(amount,0,1)
    const bend=.42*grip+.58*THREE.MathUtils.smoothstep(grip,.25,.965)
    knuckles.rotation.x=.045+1.235*bend
    tips.rotation.x=.072+1.405*bend
    distal.rotation.x=.036+.395*bend
    const oppose=THREE.MathUtils.smoothstep(bend,.69,.97)
    // Clear the curling index finger before settling against the second.
    const arch=THREE.MathUtils.smoothstep(bend,.54,.79)*(1-THREE.MathUtils.smoothstep(bend,.88,1))
    thumb.position.set(s*(.043+.0105*arch),-.043+.008*arch,-.014-.008*arch-.0025*oppose)
    thumb.rotation.set(.16+1.12*bend+.04*arch,0,s*(.575-.12*bend-.65*oppose),'ZXY')
    thumbTip.rotation.set(.33-.07*oppose+.41*arch,0,s*(.37-.27*bend-1.11*oppose),'ZXY')
    thumbTip.quaternion.premultiply(local.copy(thumb.quaternion).invert())
  }
  return {knuckles,tips,distal,thumb,thumbTip,flex}
}

export function createHero(scene) {
  const armor=armorMaterial();
  const forge=fabrication(armor.material);
  const {body,plate,rod,patch,finish,stage,sections}=forge;
  const root=node(scene);
  root.name='AEGIS';
  const pivot=node(root,0,1.035,0), hip=node(pivot), spine=node(pivot,0,.085,0);
  const head=node(spine,0,.612,-.006);
  const palms=[], feet=[], shoulders=[], limbs=[];
  const chest=node(spine,0,.369,-.204);
  const cut=(width,depth)=>()=>[width,depth];
  hip.finishZone=7;
  hip.cut=(y,z)=>[.863+.14*THREE.MathUtils.smoothstep(z,0,.1),.865];
  // Narrow the abdomen more than the ribs. Leave the collar and helmet
  // intact so that the segmented neck can still swivel inside the gasket.
  spine.cut=(y,z)=>{
    const rib=THREE.MathUtils.smoothstep(y,.125,.344);
    const neck=THREE.MathUtils.smoothstep(y,.456,.56);
    // Taper at the collar, retain the flanks right above the belt.
    const inset=THREE.MathUtils.smoothstep(y,.446,.559);
    const back=THREE.MathUtils.smoothstep(z,.024,.128)*(1-THREE.MathUtils.smoothstep(y,.49,.59));
    const flare=1-THREE.MathUtils.smoothstep(z,-.15,-.01);
    const trunk=THREE.MathUtils.smoothstep(y,.16,.29)*(1-THREE.MathUtils.smoothstep(y,.41,.534));
    return [.716+(.075+.092*trunk)*back+.12*rib+.013*neck-.039*inset-.041*trunk*(1-.64*back)-.007*flare+.039*(1-THREE.MathUtils.smoothstep(y,.047,.153)),.755+.115*rib+.065*neck];
  };
  head.finishZone=5;
  head.cut=cut(.935,.963);
  spine.wrap=(x,y,z)=>Math.min(.086,x*x*(z<0?1.14:1.04)+
    (z<0&&Math.abs(z)<.12 ? 0 : Math.max(0,y-.48)*.24));
  hip.wrap=(x,y)=>x*x*1.72+Math.max(0,.01-y)*.12;
  head.wrap=(x,y)=>x*x*4.45+Math.max(0,y-.161)**2*6.4+Math.max(0,.066-y)*.35;
  body(hip,rubber,[[-.115,.094,.073],[-.075,.174,.104],[.02,.204,.126],[.105,.163,.105]]);
  body(hip,ceramic,[[-.104,.065,.08],[-.079,.141,.113,0,.01],[-.036,.186,.126,0,.012],[.035,.19,.129],[.075,.162,.11]],shell);
  body(hip,dark,[[.025,.176,.113],[.038,.183,.13],[.09,.166,.117],[.1,.159,.105]],ceramic);
  body(spine,rubber,[[-.026,.153,.094],[.04,.164,.105],[.19,.152,.116],[.34,.204,.145],[.5,.204,.136],[.582,.122,.095]]);
  for(let i=0;i<4;i++) {
    const h=.013+i*.059, w=.154+Math.pow(i-.85,2)*.009;
    body(spine,ceramic,[[h,w-.012,.112],[h+.012,w,.126],[h+.046,w+.005,.128],[h+.058,w-.002,.114]],dark);
  }
  body(spine,ceramic,[[.179,.168,.124],[.252,.21,.139],[.335,.24,.155],[.418,.269,.163],[.495,.26,.138],[.549,.214,.117],[.582,.128,.096]],dark);
  // Three concentric neck scales follow the clavicles. The charcoal throat
  // is inset into red metal, with overlapping articulated heel plates.
  body(spine,ceramic,[[.484,.149,.124],[.515,.16,.133],[.569,.132,.114],[.596,.102,.091]],dark);
  body(spine,rubber,[[.5,.092,.099],[.58,.082,.09],[.662,.072,.077],[.713,.06,.055]]);
  for(let k=0;k<4;k++){
    const y=.514+.032*k, w=.115-.006*k;
    body(spine,shell,[[y,w-.007,.091],[y+.008,w,.098],[y+.029,w-.002,.098],[y+.034,w-.005,.092]],ceramic,36);
    plate(spine,dark,1,[[-w*.34,y],[w*.34,y],[w*.4,y+.032],[-w*.4,y+.032]],-.104,-.027,dark,.035);
    plate(spine,rubber,1,[[-.014,y+.003],[.014,y+.003],[.018,y+.03],[-.018,y+.03]],-.109,-.008,dark);
    plate(spine,shell,1,[[-.041,y+.001],[.041,y+.001],[.051,y+.03],[-.051,y+.03]],.112,.044,ceramic);
  }
  const mirrored=(j,s,m,rows,steps=2)=>patch(j,m,rows.map(row=>row.map(
    ([x,y,z])=>[s*x*.001,y*.001,z*.001])),steps);

  // A continuous surface keeps the specular streak unbroken at the centre.
  function across(j,m,rows,steps=3){
    patch(j,m,rows.map(row=>[...row.slice(1).reverse().map(([x,y,z])=>[-x,y,z]),...row].map(([x,y,z])=>[.001*x,.001*y,.001*z])),steps);
  }
  across(head,shell,[
    [[0,251,54],[28,249,51],[52,242,42],[71,224,31],[80,210,23]],
    [[0,229,103],[35,227,96],[63,223,81],[80,209,59],[90,201,37]],
    [[0,184,128],[41,184,122],[68,183,102],[89,179,73],[99,173,40]],
    [[0,113,128],[43,113,122],[68,113,101],[89,113,77],[96,112,44]]])
  across(head,ceramic,[
    [[0,113,128],[43,113,122],[68,113,101],[89,113,77],[96,112,44]],
    [[0,105,124],[43,105,118],[69,103,98],[88,105,72],[94,105,44]]])
  across(head,shell,[
    [[0,99,121],[41,98,116],[69,99,90],[83,101,63]],
    [[0,64,111],[36,65,108],[64,66,79],[75,68,61]],
    [[0,35,88],[31,34,81],[60,33,65],[68,39,47]]])
  across(hip,shell,[
    [[0,159,165],[55,163,160],[107,162,140],[149,145,96],[166,119,63]],
    [[0,143,184],[63,144,184],[117,142,163],[151,125,122],[171,88,73]],
    [[0,102,198],[68,104,197],[123,113,171],[152,89,123],[178,65,71]],
    [[0,44,190],[66,51,186],[118,64,161],[142,76,127],[166,62,81]]])
  across(hip,ceramic,[
    [[0,44,190],[66,51,186],[118,64,161],[142,76,127],[166,62,81]],
    [[0,38,185],[66,45,181],[118,58,158],[142,70,126],[166,56,81]]])
  for(const s of [-1,1]){
    rod(head,ceramic,[s*.059,.233,.083],[s*.066,.188,.107],.0023,.0018,6)
    rod(head,ceramic,[s*.066,.188,.107],[s*.065,.114,.106],.0018,.0027,6)
    rod(hip,ceramic,[s*.103,.134,.18],[s*.111,.107,.18],.0018,.0018,6)
    rod(hip,ceramic,[s*.111,.107,.18],[s*.108,.063,.17],.0018,.0013,6)
  }
  const shutters=[]
  // The two apertures share the same construction but differ in scale.
  function core(y,r,z){
    const sign=Math.sign(z);
    const diamond=(scale,offset,m,trim)=>{
      const h=r*scale;
      const w=h*(sign<0?1.181:1.021);
      plate(spine,m,1,[[0,y+h],[w,y],[0,y-h],[-w,y]],z+sign*offset,sign*(offset+.013),trim,.045);
    };
    diamond(1.05,0,vent,dark);
    diamond(.965,.0035,edge,brass);
    diamond(.90,.007,dark,vent);
    diamond(.80,.011,strip,edge);
    diamond(.69,.016,vent,dark);
    diamond(.553,.02,strip,dark);
    diamond(.44,.024,strip,light);
    const d=z+sign*.029;
    for(const a of [-1,1]) for(const b of [-1,1]){
      for(let k=0;k<4;k++){
        const t=k*.17+.1,v=t+.13;
        rod(spine,k===0?light:edge,[a*r*.505*t,y+b*r*.505*(1-t),d],
          [a*r*.505*v,y+b*r*.505*(1-v),d],r*.016);
      }
      // Contact pins and an inset lattice around the central aperture.
      const face=d+.001*sign;
      for(let j=1;j<=3;j++){
        const span=.38-j*.084;
        const x=a*r*j*.084;
        rod(spine,dark,[x,y,face],[x,y+b*r*span,face],.00049,.00049,5);
        rod(spine,dark,[0,y+x,face],[b*r*span,y+x,face],.00049,.00049,5);
      }
      rod(spine,edge,[a*r*.34,y,face],[0,y+b*r*.34,face],r*.016);
      rod(spine,vent,[a*r*.45,y,face],[0,y+b*r*.45,face],r*.013);
    }
    rod(spine,light,[0,y,d],[0,y,d+sign*.001],.007,.007,12);
  }
  stage(spine,"core");
  core(.369,.075,-.201);
  stage(spine,"rear");
  // A smaller service aperture sits in a second bezel under the collar.
  // Its lower tip covers the top of the central rail in the rear view.
  plate(spine,vent,1,[[-.055,.497],[0,.524],[.055,.497],[.046,.466],[0,.443],[-.046,.466]],.211,.035,edge,.077);
  for(const s of [-1,1]){
    rod(spine,edge,[s*.049,.482,.212],[s*.036,.466,.22],.0025);
    rod(spine,strip,[s*.049,.487,.214],[s*.039,.498,.215],.002);
  }

  core(.491,.048,.215);
  stage(spine,"fixed");
  for(let k=0;k<8;k++){
    const y=.056+k*.034, z=.137+Math.max(0,y-.109)*.27;
    plate(spine,k%2?edge:dark,1,[[-.016,y],[.016,y],[.023,y+.033],[-.023,y+.033]],z,.039,dark);
    rod(spine,dark,[-.008,y,z+.003],[.008,y,z+.003],.004);
  }
  for(const s of [-1,1]){
    // The cervical spine is protected by paired forward-raked cheek
    // plates. Each of these overlaps the next to conceal the neck joint.
    mirrored(spine,s,dark,[
      [[0,546,-115],[23,546,-113],[49,566,-104]],
      [[0,509,-142],[25,510,-139],[37,529,-132]],
      [[0,489,-151],[18,494,-151],[32,505,-149]]]);
    mirrored(spine,s,shell,[
      [[26,542,-112],[69,562,-102],[102,583,-51]],
      [[27,511,-141],[68,531,-133],[104,555,-89]],
      [[31,501,-148],[76,519,-135],[112,542,-95]]]);
    for(let i=0;i<5;i++){
      const z=119+Math.max(0,3-i)*13,y=489+i*25;
      const r=114-i*7;
      mirrored(spine,s,shell,[
        [[26+i*2,y+2,-z-7],[45+i*2,y+12,-z+1],[r-21,y+25,-86],[r,y+48,-29],[r-8,y+62,33]],
        [[28+i*2,y+27,-z+1],[47+i*2,y+35,-z+9],[r-26,y+47,-81],[r-5,y+69,-26],[r-13,y+82,29]]]);
      mirrored(spine,s,ceramic,[
        [[26+i*2,y+2,-z-7],[45+i*2,y+12,-z+1],[r-21,y+25,-86],[r,y+48,-29],[r-8,y+62,33]],
        [[26+i*2,y-2,-z-3],[45+i*2,y+8,-z+5],[r-21,y+21,-83],[r-4,y+44,-26],[r-13,y+58,30]]]);
      mirrored(spine,s,ceramic,[
        [[r-8,y+62,33],[r-27,y+52,75],[24,y+36,104]],
        [[r-13,y+82,29],[r-31,y+72,71],[24,y+56,99]]]);
      if(i===4)mirrored(spine,s,ceramic,[
        [[36,y+27,-z+1],[55,y+35,-z+9],[r-26,y+47,-81],[r-5,y+69,-26],[r-13,y+82,29]],
        [[35,y+21,-105],[49,y+33,-92],[61,y+41,-66],[70,y+59,-26],[68,y+72,23]]]);
      mirrored(spine,s,vent,[
        [[0,y,-z-10],[14,y,-z-10],[31+i*2,y+6,-z-6]],
        [[0,y+23,-z-1],[16,y+23,-z-1],[34+i*2,y+29,-z+2]]]);
      mirrored(spine,s,dark,[
        [[0,y+2,-z-12],[12,y+2,-z-12],[15,y+2,-z-11]],
        [[0,y+5,-z-14],[12,y+5,-z-14],[17,y+5,-z-11]],
        [[0,y+22,-z-6],[12,y+22,-z-6],[17,y+22,-z-3]]]);
      mirrored(spine,s,shell,[
        [[23,y,-z-10],[29+i*2,y+2,-z-9],[44+i*2,y+11,-z-1]],
        [[26,y+24,-z-4],[33+i*2,y+27,-z-3],[48+i*2,y+35,-z+6]]]);
    }
    // Instead of a rigid belt use a downward-pointing centre shell. The
    // lower lip of the abdomen slides in front of this assembly on flexion.
    mirrored(hip,s,dark,[
      [[0,56,-153],[52,72,-148],[104,96,-124],[158,108,-72],[175,88,-35]],
      [[0,-24,-159],[54,-7,-150],[113,32,-127],[169,65,-80],[187,51,-28]],
      [[0,-117,-96],[46,-95,-118],[80,-26,-139],[143,4,-94],[183,25,-35]]]);
    mirrored(hip,s,shell,[
      [[0,66,-157],[38,70,-153],[97,96,-131],[155,109,-76],[174,95,-34]],
      [[0,27,-165],[38,30,-161],[91,64,-142],[164,87,-83],[181,69,-32]]]);
    mirrored(hip,s,ceramic,[
      [[0,27,-165],[38,30,-161],[91,64,-142],[164,87,-83],[181,69,-32]],
      [[0,20,-158],[38,24,-155],[91,57,-137],[164,80,-79],[181,62,-29]]]);
    mirrored(hip,s,alloy,[
      [[50,28,-156],[93,55,-142],[165,78,-86],[180,61,-34]],
      [[48,9,-161],[93,29,-141],[169,53,-86],[184,36,-32]]]);
    mirrored(hip,s,edge,[
      [[50,28,-156],[93,55,-142],[165,78,-86],[180,61,-34]],
      [[50,24,-159],[93,51,-144],[166,74,-88],[181,57,-35]]]);
    mirrored(hip,s,shell,[
      [[0,14,-162],[26,15,-161],[47,21,-158]],
      [[0,-29,-163],[24,-28,-161],[43,-24,-155]],
      [[0,-90,-130],[21,-87,-129],[34,-80,-126]]]);
    mirrored(hip,s,ceramic,[
      [[0,-90,-130],[21,-87,-129],[34,-80,-126]],
      [[0,-114,-91],[16,-110,-91],[28,-104,-94]]]);
    mirrored(hip,s,dark,[
      [[47,21,-158],[43,-24,-155],[34,-80,-126]],
      [[72,11,-145],[62,-32,-138],[39,-84,-117]]]);
    // The upper part of the rear belt slides over the hips. Keep a single
    // broad cap across the sacrum with a thin chamfer around the lower rim.
    mirrored(hip,s,ceramic,[
      [[0,170,152],[60,165,150],[122,154,127],[165,126,72]],
      [[0,104,181],[70,111,174],[135,108,137],[179,67,68]],
      [[0,20,153],[64,27,160],[143,39,127],[185,14,54]],
      [[0,-98,103],[62,-125,97],[126,-95,99],[176,-59,39]]])
    mirrored(hip,s,shell,[
      [[0,38,182],[68,40,175],[119,51,153],[163,74,95],[183,44,51]],
      [[0,-44,163],[66,-34,171],[130,-14,143],[176,10,87],[188,-2,44]],
      [[0,-79,139],[68,-77,163],[129,-56,132],[170,-21,81],[182,-24,37]]])
    mirrored(hip,s,dark,[
      [[0,-79,139],[68,-77,163],[129,-56,132],[170,-21,81],[182,-24,37]],
      [[0,-89,125],[68,-93,155],[132,-73,126],[175,-39,78],[183,-45,35]]])
    mirrored(hip,s,ceramic,[
      [[0,-89,125],[68,-93,155],[132,-73,126],[175,-39,78],[183,-45,35]],
      [[0,-117,94],[69,-132,128],[139,-114,94],[164,-70,67],[174,-58,23]]])
    mirrored(hip,s,ceramic,[
      [[10,-40,164],[100,-33,167],[154,-9,131],[171,14,92]],
      [[15,-75,158],[91,-72,171],[152,-49,138],[182,-15,75]],
      [[51,-120,132],[107,-123,159],[143,-100,134],[166,-57,75]]])
    mirrored(hip,s,dark,[
      [[51,-120,132],[107,-123,159],[143,-100,134],[166,-57,75]],
      [[59,-130,125],[109,-143,152],[146,-120,126],[169,-73,71]]])
    plate(hip,edge,s,[[.147,.123],[.166,.112],[.185,.047],[.172,-.034],[.149,.021]],.136,.032,dark,.082)
    plate(hip,ceramic,s,[[.128,.104],[.156,.116],[.171,.034],[.132,-.016],[.114,.024]],.142,.047,dark,.044)
    for(let i=0;i<3;i++){
      stage(spine,"waist"+i,s);
      const y=i*.087-.021;
      const w=.155+i*.016;
      plate(spine,vent,s,[[.002,y-.007],[w-.035,y+.036],[w,y+.124],[.104,y+.109],[.002,y+.085]],-.15-.004*i,-.033,dark);
      plate(spine,shell,s,[[.002,y],[w-.036,y+.04],[w-.006,y+.117],[.098,y+.104],[.002,y+.077]],-.158-.004*i,-.036,ceramic,.037);
      mirrored(spine,s,dark,[
        [[(w-.032)*1000,y*1000+33,-137],[(w+.024)*1000,y*1000+68,-79],[(w+.039)*1000,y*1000+98,5]],
        [[(w-.007)*1000,y*1000+117,-127],[(w+.022)*1000,y*1000+146,-87],[(w+.047)*1000,y*1000+171,5]]]);
      mirrored(spine,s,shell,[
        [[(w-.026)*1000,y*1000+44,-138],[(w+.025)*1000,y*1000+77,-79],[(w+.041)*1000,y*1000+108,5]],
        [[(w-.004)*1000,y*1000+113,-132],[(w+.026)*1000,y*1000+140,-87],[(w+.048)*1000,y*1000+164,5]]]);
      stage(spine,"rear",s);
      plate(spine,shell,s,[[.014,y],[w-.019,y+.025],[w+.018,y+.112],[.098,y+.093],[.022,y+.076]],.153+.009*i,.033,ceramic,.052);
    }
    stage(spine,"chest",s);
    // Duplicate the seam vertices between stamped plates. This preserves
    // the bevel across the centre but keeps the facets beside it flat.
    const facet=(rows,index)=> {
      mirrored(spine,s,shell,rows.map(r=>r.slice(0,index+1)));
      mirrored(spine,s,shell,rows.map(r=>r.slice(index)));
    }
    // Broad hard folds meeting directly at the front light. Coordinates in
    // millimetres, all seams shared with the perimeter of the adjacent plate.
    facet([
      [[2,488,-148],[46,498,-143],[94,529,-124],[143,541,-107],[177,533,-94]],
      [[2,448,-184],[48,463,-177],[96,477,-168],[158,494,-132],[198,504,-96]],
      [[3,435,-193],[51,405,-198],[105,445,-178],[170,473,-137],[216,482,-96]]],1);
    facet([
      [[3,435,-193],[51,405,-198],[105,445,-178],[170,473,-137],[216,482,-96]],
      [[75,369,-198],[110,388,-196],[152,418,-165],[195,436,-135],[241,455,-86]],
      [[39,324,-188],[85,338,-191],[155,352,-159],[213,385,-122],[249,411,-77]],
      [[2,293,-178],[65,295,-171],[135,309,-145],[206,345,-109],[244,375,-67]]],2);
    // Thin return along the V and the lower shoulder flange.
    mirrored(spine,s,vent,[
       [[2,447,-185],[23,421,-195],[49,399,-201]],
       [[3,438,-195],[27,416,-199],[54,397,-201]]]);
    mirrored(spine,s,edge,[
       [[2,446,-186],[24,422,-196],[50,400,-202]],
       [[2,444,-188],[25,421,-197],[50,399,-202]]]);
    mirrored(spine,s,ceramic,[
      [[2,293,-178],[65,295,-171],[135,309,-145],[206,345,-109],[244,375,-67]],
      [[2,286,-169],[65,288,-164],[133,304,-136],[204,342,-101],[242,371,-60]]]);
    plate(spine,shell,s,[[.002,.277],[.086,.283],[.195,.32],[.144,.228],[.003,.198]],-.171,-.047,ceramic,.047);
    stage(spine,"fixed");
    plate(spine,dark,s,[[.001,.466],[.041,.476],[.148,.55],[.17,.54],[.06,.47],[.003,.457]],-.168,-.054,dark);
    mirrored(spine,s,dark,[
      [[1,491,-152],[61,502,-146],[123,538,-123],[164,554,-99],[207,539,-66]],
      [[1,476,-161],[62,490,-151],[125,525,-127],[162,543,-107],[207,528,-75]]]);
    mirrored(spine,s,brass,[
      [[98,551,-103],[146,577,-83],[201,559,-69],[219,548,-42]],
      [[98,535,-118],[146,558,-104],[201,538,-78],[219,515,-65]]]);
    mirrored(spine,s,shell,[
      [[88,577,-35],[141,591,-20],[202,553,5]],
      [[98,551,-103],[146,577,-83],[201,559,-69]]]);
    mirrored(spine,s,vent,[
      [[99,536,-119],[145,560,-105],[200,539,-80],[222,513,-65]],
      [[96,527,-122],[144,545,-113],[195,526,-90],[221,498,-78]]]);
    mirrored(spine,s,edge,[
      [[99,559,-104],[146,585,-83],[201,565,-69],[219,548,-42]],
      [[98,551,-104],[146,577,-84],[201,559,-70],[219,544,-45]]]);
    mirrored(spine,s,ceramic,[
      [[86,618,32],[114,607,28],[179,568,17]],
      [[82,603,-46],[108,587,-70],[169,563,-61]],
      [[85,569,-95],[112,567,-94],[153,561,-81]]]);
    for(let k=0;k<4;k++){
      const x=150+k*14;
      rod(spine,dark,[s*x*.001,.553-k*.005,-.107+k*.006],[s*x*.001,.539-k*.005,-.112+k*.006],.0025);
    }
    // The collar flares into a recessed vent beside the pauldron.
    // The blades run normal to the grille and sit under the brass lip.
    mirrored(spine,s,vent,[
      [[101,545,-125],[135,555,-121],[188,539,-103],[211,515,-92]],
      [[100,519,-129],[136,530,-118],[185,508,-102],[208,485,-92]]])
    for(let i=0;i<5;i++){
      const u=i/4,x=114+85*u;
      const y=542+11*Math.sin(u*PI)-24*u;
      const z=-125+27*u;
      rod(spine,dark,[s*x*.001,y*.001,z*.001],[s*(x+3)*.001,(y-19)*.001,(z-1)*.001],.004,.003,6)
    }
    mirrored(spine,s,shell,[
      [[87,621,-14],[110,s>0?616:639,-25],[149,s>0?594:607,-31],[205,s>0?573:586,-31],[222,s>0?551:583,-35]],
      [[87,589,-83],[117,595,-78],[146,585,-83],[201,565,-69],[219,548,-42]],
      [[93,560,-107],[118,568,-105],[146,577,-83],[201,559,-69],[219,544,-45]]])
    mirrored(spine,s,ceramic,[
      [[93,558,-98],[109,601,-78],[110,s>0?616:639,-25],[108,s>0?612:620,26]],
      [[111,560,-104],[130,592,-76],[130,s>0?598:610,-29],[126,s>0?600:606,25]]])
    // Continuous gasket and lower lip of the neck ring.
    mirrored(spine,s,dark,[
      [[0,498,-176],[23,497,-174],[61,508,-164],[91,531,-145],[111,547,-130]],
      [[0,482,-177],[25,485,-176],[62,498,-167],[94,519,-148],[114,534,-130]]])
    mirrored(spine,s,edge,[
      [[0,484,-177],[25,487,-176],[62,501,-167],[94,522,-149],[114,537,-130]],
      [[0,481,-176],[25,484,-176],[62,498,-167],[94,519,-149],[114,534,-130]]])
    stage(spine,"rear",s);
    // Sloping gorget with a thin inner lip. The front uprights are
    // separate from the helmet so the chin can turn clear of the collar.
    mirrored(spine,s,ceramic,[
       [[39,499,-145],[74,517,-136],[101,547,-93],[118,559,-35]],
       [[38,550,-121],[70,573,-114],[94,600,-87],[101,614,-34]],
       [[41,603,-103],[69,633,-93],[86,659,-57],[94,668,-12]]])
    mirrored(spine,s,shell,[
       [[49,508,-144],[82,528,-132],[109,560,-96]],
       [[44,538,-134],[78,562,-122],[107,588,-90]],
       [[43,588,-118],[74,613,-102],[97,632,-76]]])
    mirrored(spine,s,dark,[
       [[1,494,-161],[46,498,-156],[87,510,-145],[114,528,-128]],
       [[1,477,-166],[44,483,-162],[89,501,-148],[114,520,-132]]])
    // The upper plate has a load-bearing ridge above the exhaust ports.
    // The inner panels slide underneath the two collar shells at rest.
    mirrored(spine,s,vent,[
      [[0,548,184],[75,554,167],[173,525,118],[247,488,58]],
      [[0,381,178],[81,380,183],[168,387,142],[246,395,76]],
      [[0,190,148],[83,189,136],[157,211,97],[195,288,68]]])
    mirrored(spine,s,shell,[
      [[2,579,98],[62,570,124],[114,547,133],[182,538,92]],
      [[3,537,193],[58,545,183],[123,522,161],[191,506,118]],
      [[4,528,211],[51,496,217],[113,495,200],[191,481,143]]])
    mirrored(spine,s,ceramic,[
      [[4,528,211],[51,496,217],[113,495,200],[191,481,143]],
      [[3,519,207],[52,486,212],[117,485,196],[191,471,144]]])
    // Single smooth scapular surface. The return folds diagonally over
    // the triangular opening, leaving enough room for the moving brake.
    mirrored(spine,s,shell,[
      [[1,431,217],[53,485,213],[116,490,197],[166,484,162]],
      [[1,400,225],[54,415,221],[112,442,207],[160,470,178]],
      [[1,352,226],[34,356,225],[79,375,218],[108,401,205]],
      [[1,312,217],[29,297,216],[72,273,207],[104,264,191]]])
    mirrored(spine,s,shell,[
      [[108,401,205],[160,470,178],[192,472,151],[224,437,118]],
      [[119,387,207],[159,411,194],[194,424,166],[234,410,111]]])
    mirrored(spine,s,alloy,[
      [[103,395,205],[119,387,207],[159,411,194],[194,424,166],[234,410,111]],
      [[99,386,201],[117,375,205],[163,397,193],[196,413,165],[231,400,111]]])
    mirrored(spine,s,vent,[
      [[99,386,201],[117,375,205],[163,397,193],[196,413,165],[231,400,111]],
      [[102,268,187],[108,271,190],[155,310,175],[185,336,149],[222,368,103]]])
    mirrored(spine,s,edge,[
      [[111,284,190],[127,352,200],[146,365,197]],
      [[119,297,192],[136,337,200],[165,364,191]]])
    mirrored(spine,s,alloy,[
      [[117,303,197],[159,340,185],[188,348,150]],
      [[119,292,195],[154,324,189],[189,337,150]]])
    // Turn the rear shell under the arm. A folded lip separates the
    // moving shoulder from the rib cage when the pilot reaches forward.
    mirrored(spine,s,shell,[
      [[165,476,155],[205,463,130],[236,450,94],[246,414,49]],
      [[188,424,172],[210,408,154],[234,393,120],[248,378,53]],
      [[179,363,173],[206,345,157],[223,330,128],[240,333,48]],
      [[151,308,184],[188,305,163],[211,285,123],[225,293,59]]])
    mirrored(spine,s,edge,[
      [[151,308,184],[188,305,163],[211,285,123],[225,293,59]],
      [[151,303,185],[188,300,163],[211,280,123],[225,288,59]]])
    mirrored(spine,s,shell,[
      [[127,268,194],[170,306,166],[196,305,140],[219,309,77]],
      [[125,223,191],[165,242,171],[188,252,131],[206,246,79]],
      [[101,188,191],[148,195,173],[174,191,133],[193,206,81]],
      [[83,123,185],[135,126,167],[158,146,132],[182,148,72]]])
    // Two recessed diagonal slots flank the polished actuator.
    mirrored(spine,s,ceramic,[
      [[1,313,221],[35,296,219],[103,263,193],[170,308,157],[215,368,105]],
      [[1,232,218],[28,222,216],[102,193,186],[159,247,161],[201,310,101]]])
    for(let i=0;i<3;i++){
      const y=300-i*20
      mirrored(spine,s,dark,[
        [[12,y,221],[46,y-20,218],[101,y-45,192]],
        [[12,y-13,221],[46,y-33,218],[101,y-58,193]]])
    }
    mirrored(spine,s,shell,[
      [[0,231,214],[29,222,214],[102,188,186],[175,265,151],[212,333,92]],
      [[0,176,205],[42,165,204],[109,162,183],[165,217,153],[201,301,93]],
      [[0,90,189],[47,89,187],[115,108,159],[151,163,145],[176,261,90]],
      [[0,9,175],[56,20,164],[125,59,137],[158,108,108],[172,224,79]]])
    mirrored(spine,s,ceramic,[
      [[18,70,196],[69,125,198],[99,167,189]],
      [[22,67,195],[73,123,197],[103,165,188]]])
    stage(spine,"fixed")
    mirrored(spine,s,dark,[
      [[0,316,222],[13,301,224],[25,293,222]],
      [[0,218,221],[10,214,220],[18,202,218]],
      [[0,30,218],[6,33,216],[10,47,215]],
      [[0,-24,208],[10,-16,206],[20,27,201]]])
    mirrored(spine,s,alloy,[
      [[0,302,225],[13,295,225],[23,288,224]],
      [[0,287,226],[5,280,226],[18,268,225]],
      [[0,220,225],[8,220,224],[15,214,222]]])
    // Machined tongue and folded runners on the central slide.
    mirrored(spine,s,alloy,[
      [[1,308,232],[12,290,233],[23,278,229]],
      [[1,274,236],[8,266,239],[21,263,232]],
      [[1,241,233],[8,237,235],[17,226,228]],
      [[1,215,226],[6,217,228],[13,221,226]]])
    mirrored(spine,s,vent,[
      [[1,281,238],[11,269,241],[22,264,235]],
      [[1,276,237],[8,264,241],[21,257,233]]])
    mirrored(spine,s,edge,[
      [[1,237,236],[8,247,239],[18,254,236]],
      [[1,234,236],[9,242,238],[18,248,234]]])
    // Paired guide channels and the wide end shoe travel with the spine.
    mirrored(spine,s,alloy,[
      [[2,217,225],[8,220,229],[14,220,224]],
      [[2,179,226],[6,179,231],[10,172,226]],
      [[2,78,221],[5,78,226],[8,84,219]],
      [[2,45,218],[11,39,224],[17,62,218]]])
    mirrored(spine,s,edge,[
      [[0,60,225],[11,40,227],[17,55,222]],
      [[0,29,227],[12,19,224],[18,33,218]],
      [[0,-23,214],[7,-9,216],[19,24,214]]])
    rod(spine,dark,[s*.004,.217,.223],[s*.004,.026,.22],.004,.003,8);
    rod(spine,dark,[s*.008,.028,.22],[s*.013,-.012,.21],.006,.004,8);
    // Close over the light as the shoulders roll forward on the runway.
    const hatch=node(spine,s*.059,.49,.236);
    // The deployable silver rim is rigidly attached to the brake vent.
    // It turns out of its recess as the shoulder rolls into the windup.
    const scoop=node(spine,s*.107,.433,.168)
    scoop.finishZone=6
    mirrored(scoop,s,ceramic,[
       [[-37,34,11],[4,43,15],[61,30,-5],[83,18,-23]],
       [[-25,10,26],[4,19,29],[51,6,6],[76,0,-13]],
       [[-18,-49,19],[15,-37,24],[56,-5,2],[81,-17,-15]]])
    mirrored(scoop,s,vent,[
       [[-26,15,32],[2,21,30],[54,8,7]],
       [[-17,-38,22],[22,-23,18],[56,0,3]]])
    mirrored(scoop,s,alloy,[
       [[-25,34,17],[12,39,20],[72,21,-4]],
       [[-29,23,29],[6,33,30],[65,13,6]]])
    mirrored(scoop,s,brass,[
       [[-29,23,29],[-20,18,31],[-12,-31,22]],
       [[-34,28,21],[-28,17,30],[-17,-42,21]]])
    hatch.finishZone=6;
    hatch.name='Back shutter';scoop.name='Cooling louver';
    shutters.push({s,hatch,scoop});
    plate(hatch,shell,s,[[0,.047],[.054,.012],[.051,-.041],[.016,-.061],[0,-.055]],.005,.014,ceramic,.052)
    plate(hatch,vent,s,[[.008,.026],[.041,.006],[.046,-.008],[.013,.003]],.011,.011,dark);
    plate(hatch,edge,s,[[.009,.025],[.04,.006],[.041,.002],[.01,.021]],.012,.006,alloy);

  }
  // Faceplate coordinates follow the supplied frontal helmet close-up.
  // Horizontal values measure distance from the central ridge, vertical
  // values run down the frame. The third coordinate is depth in millimetres.
  const mask=(s,m,rows,steps=4)=>patch(head,m,rows.map(row=>row.map(
    ([x,y,d])=>{
      // The visor peaks just below the forehead chevron. Open out the
      // corners of the eyes without changing the hinge at the temples.
      const rise=THREE.MathUtils.smoothstep(y,64,244)*(1-THREE.MathUtils.smoothstep(y,405,610))
      const face=THREE.MathUtils.smoothstep(d,44,121)
      const width=1+.026*rise*face*THREE.MathUtils.smoothstep(x,53,167)
        +.095*THREE.MathUtils.smoothstep(y,481,644)*(1-THREE.MathUtils.smoothstep(y,644,765))*(1-THREE.MathUtils.smoothstep(x,66,182))
      const bridge=(1-THREE.MathUtils.smoothstep(x,0,66))*THREE.MathUtils.smoothstep(y,372,546)
      const ridge=1-THREE.MathUtils.smoothstep(x,0,139)
      return [s*x*.000374*width,.261-y*.000374-.0094*rise*face-.0035*bridge*face+.0042*face*(1-THREE.MathUtils.smoothstep(x,0,57))*Math.exp(-((y-370)**2)/6400),
        -d*.001+rise*face*ridge*(.001-.009*(1-THREE.MathUtils.smoothstep(y,236,346)))]
    })),steps);
  body(head,ceramic,[[-.006,.052,.054,0,-.038],[.018,.071,.091,0,-.023],[.061,.082,.107,0,-.006],[.112,.095,.114],[.148,.098,.119],[.199,.091,.109],[.226,.074,.09],[.246,.048,.057],[.251,.027,.035]],dark,48);
  body(head,shell,[[.101,.088,.111,0,.002],[.125,.099,.12,0,.001],[.17,.096,.123,0,-.002],[.21,.087,.114],[.233,.074,.095],[.248,.053,.063],[.254,.033,.036]],ceramic,48);
  head.wrap=(x,y)=>(x*x*4.85+Math.max(0,y-.18)**2*7);
  for(const s of [-1,1]){
    // Crown and flared temples.
    mask(s,shell,[
      [[0,20,24],[86,27,19],[109,40,9],[178,77,2],[218,123,-6]],
      [[0,43,82],[78,45,77],[103,54,71],[190,100,54],[240,164,22]],
      [[0,95,118],[60,68,104],[99,90,98],[205,152,73],[251,218,23]],
      [[0,241,140],[63,157,126],[98,138,111],[218,220,72],[259,298,19]]]);
    mask(s,ceramic,[
      [[0,65,112],[76,68,101],[97,89,95]],
      [[0,132,137],[53,117,127],[76,149,116]],
      [[0,240,143],[18,220,139],[33,204,135]]]);
    mask(s,shell,[
      [[0,66,114],[67,66,107],[85,79,99]],
      [[0,124,138],[53,118,129],[77,118,117]],
      [[0,245,145],[38,185,138],[63,150,129]]]);
    // Inner optical shroud. The outer gold visor pivots over the forehead
    // during the hangar sequence. The sensors remain attached to the head.
    mask(s,dark,[
      [[0,263,141],[71,244,131],[127,217,113],[202,222,84]],
      [[0,339,146],[71,330,143],[131,321,131],[203,309,99]],
      [[0,442,144],[71,435,138],[131,408,129],[197,384,100]],
      [[0,507,141],[67,496,134],[128,469,119],[179,430,99]],
      [[0,594,136],[51,591,132],[107,583,111],[138,511,103]]]);
    mask(s,vent,[
      [[0,343,147],[59,340,145],[138,322,131],[194,309,104]],
      [[0,433,146],[59,441,142],[138,408,130],[195,377,104]]]);
    mask(s,alloy,[
      [[0,444,145],[56,449,141],[131,420,129],[194,389,103]],
      [[0,452,144],[56,457,140],[131,427,128],[194,396,102]]]);
    for(let i=0;i<4;i++){
      const y=464+27*i
      mask(s,vent,[
        [[8,y,145-i],[46-i*3,y+1,141-i],[80-i*6,y-9,133-i]],
        [[8,y+12,145-i],[46-i*3,y+14,141-i],[80-i*6,y+5,133-i]]],2);
    }
    stage(head,"mask");
    // The brow and cheeks are separate shells divided by a dark gasket.
    mask(s,gold,[
      [[0,256,146],[47,179,140],[98,93,110],[160,117,99],[201,144,88],[219,187,79]],
      [[0,267,149],[52,235,144],[105,177,128],[164,194,111],[204,210,93],[220,223,80]],
      [[0,317,153],[56,306,150],[107,283,143],[164,266,126],[202,270,105],[218,272,81]],
      [[0,364,154],[63,357,151],[117,346,145],[166,335,132],[200,325,111],[211,321,88]]]);
    // A raised ear cover follows the curvature of the brow.
    mask(s,vent,[
      [[180,169,114],[204,145,92],[225,127,73],[244,158,26]],
      [[196,251,119],[220,221,94],[252,187,69],[263,189,33]],
      [[194,324,113],[232,319,87],[263,296,62],[270,283,24]]]);
    mask(s,shell,[
      [[182,162,112],[207,142,94],[226,127,75],[245,156,28]],
      [[197,204,120],[226,180,99],[246,158,78],[255,168,35]],
      [[202,258,118],[236,224,97],[254,210,71],[266,210,33]],
      [[201,320,114],[235,311,88],[265,289,63],[271,276,24]]]);
    mask(s,ceramic,[
      [[216,183,78],[235,151,35],[241,181,-18],[226,201,-58]],
      [[220,219,81],[245,195,36],[255,217,-18],[235,246,-65]],
      [[221,271,82],[247,251,45],[263,256,-16],[250,285,-62]],
      [[211,321,89],[246,328,66],[266,304,-14],[256,318,-63]]]);
    mask(s,vent,[
      [[0,364,153],[63,357,150],[118,346,144],[179,330,127],[209,320,105],[247,332,58]],
      [[0,432,145],[54,440,142],[120,425,134],[179,394,119],[215,376,101],[249,411,61]]]);
    stage(head,"eyes");
    mask(s,light,[
      [[68,367,151],[112,359,146],[142,352,140],[167,345,133]],
      [[67,394,150],[108,384,146],[141,376,139],[164,368,133]]]);
    mask(s,strip,[
      [[67,394,150],[108,384,146],[141,376,139],[164,368,133]],
      [[67,398,149],[108,388,145],[141,380,138],[164,372,132]]]);
    stage(head,"mask");
    mask(s,gold,[
      [[0,376,153],[33,373,152],[55,369,151]],
      [[0,431,156],[32,429,151],[56,436,149]],
      [[0,515,154],[37,515,147],[59,518,143]],
      [[0,609,148],[33,610,142],[56,612,138]]]);
    mask(s,gold,[
      [[56,436,149],[71,410,148],[122,397,141],[168,384,130],[182,374,123]],
      [[59,518,143],[86,509,139],[132,476,127],[166,448,115],[195,420,108]]]);
    mask(s,gold,[
      [[59,518,143],[86,509,139],[132,476,127],[166,448,115],[195,420,108]],
      [[56,612,138],[86,633,131],[123,607,113],[145,537,100],[181,463,89]]]);
    mask(s,alloy,[
      [[182,374,123],[188,340,122],[212,333,104],[230,342,83]],
      [[195,420,108],[205,408,104],[222,394,92],[233,387,77]],
      [[181,463,89],[194,446,86],[213,432,79],[233,400,68]]]);
    stage(head,"fixed");
    mask(s,vent,[
      [[181,463,89],[210,426,78],[240,398,63]],
      [[145,537,100],[171,550,90],[210,515,64]],
      [[123,607,113],[155,596,96],[181,585,65]],
      [[86,633,131],[108,648,115],[153,618,72]]]);
    mask(s,alloy,[
      [[86,633,131],[123,607,113],[145,537,100],[181,463,89]],
      [[88,638,128],[127,611,110],[152,538,97],[184,465,86]]]);
    mask(s,edge,[
      [[149,602,101],[171,537,94],[182,492,89],[202,451,82]],
      [[155,604,99],[179,539,92],[190,497,87],[208,454,80]]]);
    mask(s,shell,[
      [[88,648,131],[159,600,96],[208,450,78],[247,399,48],[257,330,6]],
      [[89,691,141],[176,624,105],[214,546,80],[245,467,45],[266,424,7]]]);
    mask(s,accent,[
      [[89,691,141],[176,624,105],[214,546,80],[245,467,45],[266,424,7]],
      [[82,704,140],[177,636,104],[219,552,78],[249,470,40],[266,432,5]]]);
    mask(s,ceramic,[
      [[82,704,140],[177,636,104],[219,552,78],[249,470,40],[266,432,5]],
      [[71,741,130],[146,689,103],[195,637,74],[217,561,42],[239,476,-5]],
      [[53,749,105],[118,695,84],[164,641,58],[184,592,36],[208,505,-13]]]);
    mask(s,dark,[
      [[0,609,145],[56,612,138],[89,633,131]],
      [[0,767,139],[61,755,134],[85,697,130]]]);
    mask(s,accent,[
      [[0,623,147],[51,625,143],[62,640,140]],
      [[0,690,155],[53,693,151],[69,691,141]],
      [[0,753,153],[49,750,149],[74,731,136]]]);
    mask(s,ceramic,[
      [[0,716,158],[33,717,155],[39,728,154]],
      [[0,757,156],[39,754,154],[45,749,151]]]);
    mask(s,shell,[
      [[0,728,159],[27,729,157]],
      [[0,753,157],[33,750,156]]]);
    // Rear shell, temple seams and ear pivots.

    mask(s,ceramic,[
      [[248,316,44],[263,280,14],[249,281,-29],[218,301,-73]],
      [[259,414,21],[280,401,12],[266,393,-32],[211,381,-78]],
      [[210,548,30],[239,500,18],[228,487,-29],[190,457,-64]]]);
    mask(s,shell,[
      [[226,331,92],[254,307,76],[271,287,54],[276,305,11]],
      [[236,396,81],[265,369,62],[275,348,41],[288,353,14]],
      [[203,450,93],[239,440,69],[259,413,39],[266,399,11]]]);
    mask(s,shell,[
      [[253,318,37],[268,297,12],[255,303,-27],[222,319,-71]],
      [[265,405,22],[282,395,10],[268,384,-29],[218,374,-74]],
      [[222,508,25],[243,481,15],[237,466,-23],[200,446,-62]]]);
    mask(s,ceramic,[
      [[60,626,136],[85,638,132],[107,618,110]],
      [[66,704,140],[86,709,133],[112,667,112]],
      [[65,740,135],[72,741,131],[129,695,109]]]);
  }
  for(const s of [-1,1]){
    const arm=node(spine,s*.221,.458,0);
    shoulders.push(node(spine,s*.231,.568,-.057));
    const guard=node(arm);
    const elbow=node(arm,0,-.325,0),wrist=node(elbow,0,-.287,0);
    const thigh=node(hip,s*.093,0,0),knee=node(thigh,0,-.451,0),boot=node(knee,0,-.445,0);
    const blade=node(spine,s*.12,.419,.13), fin=node(spine,s*.102,.494,.104);
    arm.cut=cut(.801,.795);
    guard.finishZone=2;
    thigh.finishZone=knee.finishZone=boot.finishZone=3;
    arm.finishZone=elbow.finishZone=4;
    wrist.finishZone=8;
    boot.finishZone=9;
    guard.cut=(y,z)=>[.749-.027*THREE.MathUtils.smoothstep(-y,.025,.113),.759];
    elbow.cut=cut(.69,.742);
    // The leg flares under the hip, then narrows around the knee hinge.
    // Keep the side profile curved when seen across the runway.
    thigh.cut=(y,z)=>{
      const belly=THREE.MathUtils.smoothstep(-y,.038,.18)*(1-THREE.MathUtils.smoothstep(-y,.288,.409))
      return [.82+.126*THREE.MathUtils.smoothstep(z,.024,.115),.814+.065*belly]
    };
    knee.cut=(y,z)=>[.815+.064*THREE.MathUtils.smoothstep(-y,.11,.182)*(1-THREE.MathUtils.smoothstep(-y,.246,.32)),.818];
    boot.cut=cut(.864,.905);
    guard.wrap=(x,y)=>(x-s*.023)**2*4.8+(y+.017)**2*4.4;
    arm.wrap=(x,y)=>x*x*4.7+(y+.163)**2*3.1;
    elbow.wrap=(x,y)=>x*x*5.25+(y+.107)**2*1.6;
    thigh.wrap=(x,y)=>x*x*3.86+Math.max(0,-y-.19)**2*1.03;
    knee.wrap=(x,y,z)=>x*x*4.5+(z>0?(y+.17)**2*1.1:0);
    body(arm,rubber,[[-.337,.055,.062],[-.248,.078,.076],[-.138,.078,.092],[0,.09,.106],[.072,.061,.073]]);
    // Floating faceted shoulder pauldrons sit above a captured shoulder joint.
    stage(guard,"shoulder",s);
    body(guard,ceramic,[[-.093,.079,.081],[-.077,.097,.097],[-.02,.108,.122],[.033,.101,.117],[.07,.064,.076],[.076,.042,.054]],dark);
    for(const f of [-1,1]){
      const shoulder=(m,rows)=>mirrored(guard,s,m,rows.map(row=>row.map(([x,y,z])=>[x,y,z*f])));
      shoulder(vent,[
        [[-62,66,0],[-18,106,0],[54,79,0],[103,49,0]],
        [[-62,52,80],[-22,86,86],[49,59,86],[112,34,72]],
        [[-53,21,116],[-22,54,119],[60,21,115],[121,-14,81]]]);
      shoulder(shell,[
        [[-23,104,0],[68,73,0],[116,45,0]],
        [[-25,83,85],[61,56,88],[120,29,64]],
        [[-34,64,117],[58,29,119],[126,-1,88]]]);
      shoulder(shell,[
        [[-34,64,117],[58,29,119],[126,-1,88]],
        [[-18,15,139],[51,-26,134],[122,-53,93]]]);
      shoulder(shell,[
        [[-18,15,139],[51,-26,134],[122,-53,93]],
        [[20,-45,139],[65,-76,121],[132,-103,83]]]);
      if(f>0){
        shoulder(shell,[
          [[-40,-8,142],[14,-30,147],[59,-65,135],[111,-91,100]],
          [[-24,-36,146],[11,-68,142],[56,-93,121],[93,-114,90]],
          [[1,-68,139],[22,-85,132],[63,-109,105],[78,-124,79]]]);
        shoulder(edge,[
          [[-29,-22,146],[14,-46,147],[49,-66,137]],
          [[-25,-28,148],[15,-53,148],[52,-70,135]]]);
      }
      shoulder(vent,[
        [[20,-45,139],[65,-76,121],[132,-103,83]],
        [[19,-52,136],[65,-84,118],[128,-111,76]]]);
      shoulder(ceramic,[
        [[-59,2,127],[-18,15,139],[20,-45,139]],
        [[-57,-41,125],[-15,-55,137],[16,-81,125]]]);
      shoulder(vent,[
        [[-50,24,112],[-34,64,117],[-18,15,139],[20,-45,139]],
        [[-55,21,111],[-41,60,117],[-25,12,140],[14,-46,138]]]);
      shoulder(ceramic,[
        [[19,-52,136],[65,-84,118],[128,-111,76]],
        [[8,-95,115],[69,-126,85],[115,-149,36]]]);
      shoulder(ceramic,[
        [[116,45,0],[120,29,64],[126,-1,88]],
        [[127,-19,0],[129,-37,61],[122,-53,93]],
        [[128,-118,0],[130,-111,44],[132,-103,83]]]);
      shoulder(ceramic,[
        [[128,-118,0],[130,-111,44],[132,-103,83]],
        [[112,-148,0],[115,-149,36],[119,-130,58]]]);
      shoulder(vent,[
        [[132,-103,83],[119,-130,58],[115,-149,36]],
        [[128,-111,76],[115,-134,55],[69,-126,85]]]);
      shoulder(vent,[
        [[-41,92,0],[31,76,0],[81,61,0]],
        [[-40,78,78],[28,63,76],[83,46,73]],
        [[-20,46,114],[44,23,111],[86,11,101]]]);
      shoulder(accent,[
        [[-37,105,0],[-13,114,0],[76,77,0]],
        [[-37,92,81],[-12,98,81],[77,62,81]],
        [[-37,76,108],[-11,78,112],[78,40,107]]]);
      shoulder(ceramic,[
        [[76,77,0],[77,62,81],[78,40,107],[65,29,117]],
        [[79,72,0],[80,55,80],[81,37,106],[68,24,115]]]);
      shoulder(shell,[
        [[79,72,0],[80,55,80],[81,37,106]],
        [[116,45,0],[120,29,64],[126,-1,88]]]);
      shoulder(ceramic,[
        [[-37,105,0],[-37,92,81],[-37,76,108],[-13,55,127]],
        [[-57,73,0],[-58,63,76],[-52,44,106],[-46,21,116]]]);
      shoulder(shell,[
        [[-37,76,108],[-11,78,112],[78,40,107]],
        [[-13,55,127],[11,47,128],[65,29,117]]]);
      shoulder(ceramic,[
        [[-13,55,127],[11,47,128],[65,29,117]],
        [[-16,51,127],[12,42,128],[67,23,116]]]);
      shoulder(vent,[
        [[50,-84,125],[74,-99,111]],[[48,-93,121],[72,-108,107]]]);
    }
    // The top plate folds onto a second plane before the deltoid.
    mirrored(guard,s,ceramic,[
       [[-46,75,-114],[-13,78,-117],[48,56,-117],[77,41,-112]],
       [[-38,50,-132],[-5,48,-138],[51,26,-135],[80,11,-131]]])
    mirrored(guard,s,shell,[
       [[-45,83,-116],[-8,82,-122],[63,53,-122],[93,41,-112]],
       [[-37,62,-134],[-5,62,-139],[56,36,-136],[83,23,-131]]])
    // A swept lip over the outer shoulder ridge, with one continuous
    // folded face running down from the highlight to the armpit.
    mirrored(guard,s,edge,[
       [[-58,s>0?132:102,-12],[-15,112,-23],[72,72,-24],[s>0?119:132,s>0?46:51,-22]],
       [[-58,s>0?132:102,-47],[-15,112,-45],[72,72,-45],[s>0?119:132,s>0?46:51,-43]]])
    mirrored(guard,s,shell,[
       [[-58,s>0?132:102,-47],[-15,112,-45],[72,72,-45],[s>0?119:132,s>0?46:51,-43]],
       [[-51,s>0?105:98,-105],[-12,100,-98],[71,66,-89],[110,54,-75]],
       [[-42,80,-124],[-12,83,-126],[69,51,-122],[92,44,-112]]])
    // Close the rolled seam at each end of the smooth ridge. The
    // bottom flange tucks into the outer plate at full arm extension.
    const tipX=s>0?119:132, tipY=s>0?46:51;
    mirrored(guard,s,ceramic,[
       [[tipX,tipY,-22],[tipX,tipY,-43],[110,54,-75],[92,44,-112]],
       [[116,45,0],[120,29,-64],[126,-1,-88],[126,4,-86]]])
    mirrored(guard,s,ceramic,[
       [[-58,s>0?132:102,-12],[-58,s>0?132:102,-47],[-51,s>0?105:98,-105],[-42,80,-124]],
       [[-57,73,0],[-58,63,-76],[-52,44,-106],[-46,21,-116]]])
    mirrored(guard,s,shell,[
       [[-58,s>0?132:102,-12],[-15,112,-23],[72,72,-24],[tipX,tipY,-22]],
       [[-37,105,0],[-13,114,0],[76,77,0],[116,45,0]]])
    // A recessed diamond at the arm joint, bordered by a bevel that
    // carries the same diagonal as the pectoral plate.
    mirrored(guard,s,shell,[
      [[-52,66,-123],[9,48,-138],[62,29,-129],[126,4,-86]],
      [[-29,34,-149],[17,11,-147],[65,-8,-138],[129,-44,-94]],
      [[-9,-25,-146],[29,-52,-139],[76,-83,-118],[133,-103,-83]]])
    mirrored(guard,s,vent,[
      [[-9,-25,-146],[29,-52,-139],[76,-83,-118],[133,-103,-83]],
      [[-7,-32,-145],[28,-59,-137],[72,-90,-116],[129,-109,-79]]])
    plate(guard,brass,s,[[-.045,-.019],[.012,-.056],[.012,-.105],[-.04,-.071]],-.18,-.059,alloy);
    plate(guard,vent,s,[[-.032,-.046],[.002,-.067],[.002,-.078],[-.032,-.055]],-.188,-.019);
    body(arm,shell,[[-.279,.059,.062],[-.256,.069,.076],[-.217,.083,.09],[-.167,.089,.1],[-.129,.085,.097],[-.094,.079,.09]],ceramic);
    body(arm,dark,[[-.288,.057,.063],[-.28,.071,.074],[-.266,.072,.077],[-.262,.065,.069]],edge,20);
    plate(arm,dark,s,[[-.062,-.075],[.028,-.096],[.068,-.168],[.038,-.244],[-.047,-.247],[-.078,-.186]],-.108,-.038,ceramic,.054);
    plate(arm,brass,s,[[-.045,-.084],[.026,-.114],[.056,-.164],[.024,-.229],[-.045,-.234],[-.069,-.177]],-.113,-.035,gold,.06);
    plate(arm,shell,s,[[-.066,-.097],[.052,-.108],[.075,-.176],[.032,-.249],[-.041,-.242],[-.069,-.177]],.103,.039,ceramic);
    plate(arm,vent,s,[[-.049,-.168],[.032,-.174],[.046,-.216],[-.008,-.226],[-.045,-.212]],.111,.024,dark);
    plate(arm,strip,s,[[-.021,-.177],[.024,-.191],[.007,-.216],[-.028,-.203]],.114,.017,strip);
    plate(arm,ceramic,s,[[-.027,-.17],[.051,-.166],[.02,-.221],[-.026,-.231]],.108,.014,dark);
    mirrored(arm,s,dark,[
      [[12,-154,101],[66,-147,72],[78,-141,23]],
      [[18,-204,104],[69,-199,65],[79,-189,26]]])
    mirrored(arm,s,strip,[
      [[26,-168,100],[58,-165,84],[77,-158,51]],
      [[24,-193,105],[55,-188,86],[72,-171,57]]])
    // The triceps plate wraps the humerus. This lamp faces up and out
    // even after the forearm rotates to aim at the street below.
    mirrored(arm,s,shell,[
       [[73,-85,41],[42,-89,93],[-7,-87,102],[-59,-102,69],[-86,-120,9]],
       [[79,-139,46],[55,-157,96],[7,-162,111],[-68,-152,82],[-94,-164,18]],
       [[74,-233,44],[44,-225,89],[-3,-216,106],[-60,-196,79],[-86,-220,19]],
       [[58,-283,29],[46,-261,79],[-14,-254,82],[-60,-253,68],[-76,-269,11]]])
    mirrored(arm,s,strip,[
       [[24,-155,113],[-14,-147,111],[-58,-139,97]],
       [[6,-174,114],[-12,-180,115],[-29,-183,108]]])
    // Two interlocking shells cover the olecranon as the arm flexes.
    mirrored(arm,s,ceramic,[
       [[69,-249,30],[48,-228,82],[-14,-232,99],[-65,-235,76],[-90,-252,22]],
       [[78,-300,26],[45,-287,77],[-11,-290,94],[-68,-286,73],[-98,-303,19]],
       [[72,-335,14],[49,-351,58],[-15,-374,79],[-64,-359,47],[-103,-328,14]]])
    plate(arm,ceramic,s,[[-.067,-.239],[.058,-.213],[.077,-.306],[.017,-.352],[-.054,-.329]],.092,.078,dark);
    mirrored(elbow,s,shell,[
      [[-57,24,39],[3,52,47],[54,41,38],[81,7,9]],
      [[-62,0,53],[3,7,78],[47,5,72],[84,-9,21]],
      [[-52,-28,59],[8,-47,88],[54,-33,64],[80,-29,26]]]);
    mirrored(elbow,s,ceramic,[
      [[-52,-28,59],[8,-47,88],[54,-33,64],[80,-29,26]],
      [[-34,-53,43],[11,-75,73],[57,-53,65],[69,-39,19]]]);
    rod(elbow,dark,[-.082,0,0],[.082,0,0],.064);
    // A captive pin closes the inside end of the elbow when the arms
    // are folded out on the launch run.
    rod(elbow,ceramic,[-s*.08,0,0],[-s*.085,0,0],.059,.052,16);
    rod(elbow,shell,[-s*.084,0,0],[-s*.096,0,0],.052,.031,10);
    rod(elbow,edge,[-s*.096,0,0],[-s*.097,0,0],.022,.02,16);
    rod(elbow,dark,[-s*.097,0,0],[-s*.099,0,0],.016,.015,8);
    rod(elbow,edge,[s*.081,0,0],[s*.083,0,0],.046,.043,28);
    rod(elbow,ceramic,[s*.083,0,0],[s*.087,0,0],.037,.03,24);
    rod(elbow,shell,[s*.086,0,0],[s*.091,0,0],.032,.021,12);
    // Overlapping outer elbow cap. The lower edge follows the forearm.
    mirrored(elbow,s,shell,[
      [[67,38,-36],[77,49,-7],[72,42,37],[59,31,53]],
      [[85,16,-56],[99,26,-29],[102,23,23],[78,13,66]],
      [[91,-24,-53],[106,-23,-10],[101,-39,31],[71,-54,79]]])
    mirrored(elbow,s,dark,[
      [[91,-24,-53],[106,-23,-10],[101,-39,31],[71,-54,79]],
      [[84,-46,-46],[99,-55,-16],[94,-69,28],[64,-86,68]]])
    // A round swivel remains seated inside the cuff at full wrist extension.
    body(elbow,rubber,[[-.325,.012,.012],[-.316,.036,.034],[-.302,.049,.048],[-.282,.046,.048],[-.23,.056,.059],[-.092,.073,.077],[-.026,.058,.061]],dark,18);
    body(elbow,shell,[[-.276,.053,.056],[-.252,.061,.065],[-.203,.072,.082],[-.119,.09,.102],[-.081,.089,.098],[-.052,.077,.081],[-.029,.064,.071]],ceramic);
    body(elbow,dark,[[-.296,.047,.046],[-.289,.058,.06],[-.272,.062,.066],[-.268,.059,.062]],edge,18);
    body(elbow,shell,[[-.284,.06,.063],[-.28,.062,.066],[-.264,.065,.069],[-.258,.06,.064]],ceramic,18);
    body(elbow,alloy,[[-.269,.064,.067],[-.267,.067,.071],[-.263,.067,.071],[-.262,.063,.068]],dark,18);
    stage(elbow,"wrist",s);
    plate(elbow,ceramic,s,[[-.073,-.078],[.067,-.074],[.058,-.172],[.01,-.24],[-.051,-.204]],-.104,-.058,shell);
    plate(elbow,accent,s,[[.006,-.091],[.054,-.09],[.019,-.185]],-.109,-.026);
    mirrored(elbow,s,brass,[
      [[-43,-90,-97],[-37,-139,-99],[-28,-172,-96],[-17,-204,-90]],
      [[-38,-90,-97],[-33,-139,-100],[-24,-172,-97],[-14,-204,-91]]])
    // A tapered outer rail folds over the armoured forearm. Its inset fins
    // continue the seam from the elbow plate down to the locking ring.
    const rail=[
      [[65,-46,52],[87,-52,29],[90,-54,-21],[72,-68,-53]],
      [[72,-98,69],[97,-102,33],[98,-107,-14],[73,-137,-66]],
      [[65,-172,59],[82,-186,24],[81,-194,-21],[61,-210,-55]],
      [[49,-235,42],[70,-239,18],[69,-249,-15],[47,-256,-43]]
    ]
    mirrored(elbow,s,shell,rail)
    mirrored(elbow,s,ceramic,[rail[3],rail[3].map(([x,y,z])=>[x-8,y-5,z])])
    mirrored(elbow,s,vent,[
      [[97,-102,36],[101,-110,17],[100,-124,-12]],
      [[92,-157,24],[92,-162,4],[90,-175,-17]],
      [[80,-191,10],[81,-197,0],[79,-207,-13]]])
    for(let i=0;i<3;i++){
      const x=101-i*3,y=-119-i*15
      mirrored(elbow,s,i===0?alloy:edge,[
        [[x-3,y+10,29],[x+1,y+2,11],[x,y-9,-11]],
        [[x-4,y+4,28],[x,y-4,9],[x-1,y-15,-12]]])
    }
    stage(elbow,"wristBack",s);
    plate(elbow,shell,s,[[-.05,-.017],[.076,-.043],[.073,-.137],[.022,-.226],[-.044,-.191]],.102,.048,ceramic);
    plate(elbow,accent,s,[[-.023,-.031],[.064,-.053],[.059,-.13],[.033,-.155]],.11,.019);
    mirrored(elbow,s,alloy,[
      [[-32,-72,98],[-25,-114,104],[-17,-150,101],[-10,-179,96]],
      [[-28,-72,99],[-21,-114,104],[-13,-150,102],[-8,-179,96]]])
    const glove=makeGlove(wrist,s,forge)
    const palm=node(wrist,0,-.058,-.048);
    palms.push(palm);

    // Two-part greaves with a floating kneecap and a visible rear actuator.
    body(thigh,rubber,[[-.472,.067,.07],[-.368,.084,.085],[-.147,.107,.116],[-.051,.105,.112],[.024,.078,.084]]);
    body(thigh,shell,[[-.399,.065,.069],[-.374,.081,.087],[-.3,.092,.103],[-.192,.109,.131,s*.008],[-.129,.113,.139,s*.007],[-.064,.108,.13,s*.001,.007],[-.009,.095,.105,0,.013]],ceramic);
    body(thigh,dark,[[-.074,.095,.117],[-.062,.105,.132,0,.007],[-.043,.103,.124,0,.011],[-.027,.085,.113]],ceramic,24);
    stage(thigh,"thigh",s);
    mirrored(thigh,s,dark,[
      [[-58,-69,-116],[-23,-24,-138],[50,14,-116],[98,23,-57]],
      [[-51,-146,-137],[-7,-99,-146],[67,-77,-124],[106,-53,-52]]]);
    mirrored(thigh,s,shell,[
      [[-50,-75,-118],[-16,-30,-142],[54,8,-122],[97,17,-57]],
      [[-50,-131,-134],[6,-89,-148],[76,-72,-117],[108,-57,-54]],
      [[-47,-232,-125],[18,-212,-143],[81,-182,-112],[116,-161,-49]],
      [[-39,-366,-85],[25,-348,-108],[78,-320,-75],[90,-296,-32]]]);
    mirrored(thigh,s,accent,[
      [[-50,-75,-118],[-16,-30,-142],[54,8,-122]],
      [[-50,-131,-134],[6,-89,-148],[76,-72,-117]],
      [[-49,-163,-134],[-12,-115,-149],[36,-84,-136]]]);
    mirrored(thigh,s,ceramic,[
      [[-50,-75,-118],[-50,-131,-134],[-47,-232,-125],[-39,-366,-85]],
      [[-73,-95,-101],[-69,-158,-119],[-58,-243,-110],[-52,-362,-74]]]);
    stage(thigh,"thighBack",s);
    mirrored(thigh,s,dark,[
      [[-71,-94,106],[-15,-99,149],[36,-92,149],[91,-79,87]],
      [[-68,-126,113],[-14,-120,150],[41,-116,145],[89,-87,96]]]);
    mirrored(thigh,s,edge,[
      [[-68,-124,114],[-14,-117,151],[41,-113,146],[89,-85,97]],
      [[-61,-131,119],[-14,-124,151],[43,-119,145],[91,-91,94]]]);
    mirrored(thigh,s,shell,[
      [[-71,-95,103],[-15,-101,142],[44,-98,135],[91,-79,83]],
      [[-74,-152,102],[-26,-158,140],[37,-158,136],[96,-136,78]],
      [[-71,-244,89],[-28,-253,122],[35,-242,120],[83,-215,81]],
      [[-61,-341,71],[-22,-362,94],[27,-358,92],[72,-323,72]]]);
    plate(thigh,dark,s,[[-.049,-.34],[.043,-.344],[.059,-.428],[-.049,-.43]],.116,.053,ceramic);
    for(let k=0;k<6;k++){
      const y=-.354-k*.012,z=.105-.004*k;
      rod(thigh,edge,[-.034,y,z],[.034,y,z],.0035);
    }
    rod(knee,dark,[-.078,0,0],[.078,0,0],.074,.074,32);
    rod(knee,edge,[s*.078,0,0],[s*.082,0,0],.051,.046,28);
    rod(knee,vent,[s*.082,0,0],[s*.086,0,0],.038,.036,28);
    rod(knee,ceramic,[s*.086,0,0],[s*.088,0,0],.029,.028,28);
    // Inner faces are exposed when banking and during the high knee.
    rod(knee,ceramic,[-s*.076,0,0],[-s*.084,0,0],.071,.056,18);
    rod(knee,edge,[-s*.084,0,0],[-s*.087,0,0],.05,.043,18);
    rod(knee,rubber,[-s*.087,0,0],[-s*.088,0,0],.039,.038,16);
    rod(knee,shell,[-s*.088,0,0],[-s*.092,0,0],.031,.02,8);
    stage(knee,"cap",s);
    plate(knee,ceramic,s,[[-.072,.074],[.065,.054],[.077,-.018],[.02,-.102],[-.072,-.075]],.09,.043,dark);
    plate(knee,vent,s,[[-.046,.03],[.048,.025],[.046,-.036],[-.03,-.049]],.094,.019,edge);
    for(let i=0;i<4;i++)rod(knee,dark,[-.031,.02-.015*i,.092],[.038,.02-.015*i,.092],.005);
    // A cupped, overlapping poleyn closes the gap to the thigh above
    // each hinge. The bright rim follows the crease all the way around.
    const rim=[[-80,54,-40],[-60,72,-83],[-31,75,-101],[11,58,-112],[56,40,-98],[83,19,-46],[83,8,3]]
    const fold=[[-82,-7,-45],[-64,-14,-92],[-30,-12,-122],[10,-20,-132],[57,-31,-108],[86,-36,-46],[86,-12,4]]
    const point=[[-68,-33,-42],[-57,-63,-88],[-24,-99,-117],[8,-117,-124],[42,-96,-113],[75,-61,-58],[80,-39,1]]
    const lip=(line,y,z)=>line.map(([a,b,c])=>[a,b+y,c+z])
    mirrored(knee,s,shell,[rim,fold,point],3)
    mirrored(knee,s,ceramic,[lip(rim,2,1),lip(rim,4,19)],3)
    mirrored(knee,s,edge,[lip(rim,4,0),lip(rim,-3,-1)],3)
    mirrored(knee,s,edge,[lip(fold,2,-1),lip(fold,-3,-1)],3)
    mirrored(knee,s,edge,[lip(point,4,-1),lip(point,-4,0)],3)
    mirrored(knee,s,ceramic,[point,lip(point,0,20)],3)
    stage(knee,"fixed");
    body(knee,rubber,[[-.464,.058,.056],[-.296,.064,.078],[-.115,.08,.096],[0,.065,.079]]);
    body(knee,shell,[[-.434,.061,.066],[-.412,.065,.069],[-.36,.063,.068],[-.282,.076,.085,0,.01],[-.204,.094,.112,0,.023],[-.146,.092,.111,0,.022],[-.092,.083,.096,0,.012],[-.054,.074,.076]],ceramic);
    body(knee,dark,[[-.438,.06,.062],[-.426,.07,.076],[-.406,.071,.077],[-.401,.062,.068]],ceramic,24);
    stage(knee,"shin",s);
    plate(knee,shell,s,[[-.05,-.12],[.072,-.087],[.063,-.265],[.009,-.392],[-.045,-.278]],-.105,-.051,edge);
    plate(knee,ceramic,s,[[.002,-.147],[.069,-.106],[.05,-.255],[.018,-.305]],-.115,-.028);
    plate(knee,ceramic,s,[[.018,-.159],[.037,-.15],[.027,-.252]],-.119,-.021);
    stage(knee,"calf",s);
    // A fluted calf houses the ankle gimbal. Both fins carry the
    // widening edge line down toward the recess above the heel.
    mirrored(knee,s,shell,[
      [[-67,-31,68],[-34,-38,117],[0,-39,128],[39,-35,118],[75,-19,71]],
      [[-76,-85,74],[-46,-93,142],[0,-99,151],[45,-86,147],[81,-70,82]],
      [[-79,-164,68],[-53,-177,128],[0,-163,145],[55,-163,126],[83,-147,56]],
      [[-65,-245,53],[-46,-226,119],[0,-210,135],[49,-226,113],[74,-232,46]],
      [[-58,-363,46],[-38,-381,93],[0,-376,116],[31,-382,89],[61,-365,45]]])
    plate(knee,vent,s,[[-.052,-.261],[-.045,-.203],[0,-.183],[.05,-.201],[.061,-.249],[0,-.224]],.147,.038,dark,.082)
    plate(knee,edge,s,[[-.046,-.216],[0,-.193],[.034,-.205],[.055,-.242],[0,-.216]],.152,.012,ceramic)
    plate(knee,ceramic,s,[[-.038,-.039],[.039,-.04],[.046,-.086],[0,-.105],[-.046,-.091]],.151,.03,edge)
    for(let k=0;k<4;k++){
       const y=-.049-k*.011;
       rod(knee,dark,[-.031,y,.153],[.031,y,.153],.0025)
    }
    body(boot,dark,[[-.139,.076,.143,0,-.054],[-.128,.086,.149,0,-.054],[-.097,.086,.153,0,-.051],[-.078,.077,.137,0,-.048]],ceramic);
    body(boot,shell,[[-.102,.082,.14,0,-.059],[-.083,.084,.148,0,-.056],[-.056,.079,.134,0,-.047],[.011,.073,.088],[.04,.063,.071]],ceramic);
    body(boot,ceramic,[[-.098,.066,.064,0,-.144],[-.078,.075,.068,0,-.141],[-.052,.059,.048,0,-.136],[-.045,.047,.031,0,-.12]],dark,24);
    rod(boot,vent,[0,-.11,0],[0,-.139,0],.068,.068,12);
    rod(boot,strip,[0,-.139,0],[0,-.14,0],.055,.055,12);
    rod(boot,light,[0,-.14,0],[0,-.142,0],.042,.039,12);
    rod(boot,ceramic,[-.051,-.07,.092],[.051,-.07,.092],.009);
    const sole=node(boot,0,-.14,0);
    feet.push(sole);

    // The air brakes fold flush at rest, spread in hover, and form blade
    // fairings on the copper suit. The heavy suit carries broader shoulders.
    plate(blade,ceramic,s,[[-.044,.027],[.032,.053],[.073,-.053],[.059,-.221],[-.016,-.174]],.023,.038,dark);
    plate(blade,shell,s,[[-.034,.019],[.026,.041],[.064,-.057],[.051,-.204],[.002,-.16]],.031,.017,ceramic);
    rod(blade,alloy,[s*.004,-.026,.033],[s*.041,-.168,.033],.004);
    plate(fin,dark,s,[[-.04,.01],[.011,.203],[.055,.221],[.092,.147],[.08,.04],[.023,-.01]],.019,.038,ceramic);
    plate(fin,shell,s,[[-.031,.018],[.022,.195],[.05,.212],[.082,.141],[.071,.058],[.02,-.002]],.028,.023,ceramic);
    plate(fin,ceramic,s,[[.009,.035],[.034,.173],[.056,.144],[.043,.061]],.032,.011,dark);
    limbs.push({s,arm,guard,elbow,wrist,thigh,knee,boot,blade,fin,...glove,palm,sole,
      handJet:makePlume(palm,true),footJet:makePlume(sole,false)});
  }
  finish();

  const rig={root,pivot,spine,head,hip,limbs,palms,feet,shoulders,chest,plateMaterial:armor.material};
  const titan=fitTitan(rig,shutters,sections,armor,armor25());
  const assembly=titan?.assembly??makeAssembly(sections,armor);
  const wardrobe=suitRig(rig);
  const motion=makeMotion(rig);
  let suit=-1,latch=0,auxiliary;
  function setSuit(i){
    const value=suits[i]?i:0;
    if(suit===value)return;
    suit=value;
    assembly.close();
    armor.set(suit);
    wardrobe.set(suit);
    if(suit===20)auxiliary??=fitAuxiliaryJets(limbs);
  }
  function update(dt,state){
    if(suit<0||state.suit!=null)setSuit(state.suit??0);
    titan?.lod(state);
    const q=state.cover||0;
    armor.studio.value=state.showcase&&suit===0?1:0;
    armor.shade.value=q*(.84+.16*Math.cos(root.position.z*1.396));
    motion.pose(dt,state,suit);
    const feedback=motion.feedback;
    const wave=state.action==='pulse'?(state.phase||0):(state.time||0)*2.5;
    armor.current.value.set(feedback.vent*feedback.weight,feedback.recoil*feedback.weight,wave);
    // Each half of the aperture shield leaves its recess before sliding
    // inward. Reverse in the same order to clear the rim on lift-off.
    const desired=state.showcase?0:THREE.MathUtils.smoothstep(state.windup||0,.25,.82);
    latch=state.showcase?0:THREE.MathUtils.damp(latch,desired,desired>latch?19:12,dt);
    const slide=THREE.MathUtils.smoothstep(latch,.24,1);
    const lift=THREE.MathUtils.smoothstep(latch,0,.28);
    armor.forward.value=slide;
    armor.nozzle.value=state.showcase?0:THREE.MathUtils.damp(armor.nozzle.value,Math.max(+state.fly||0,state.chargeLift||0,.79*(state.land||0)),32,dt);
    for(const {hatch,scoop,s} of shutters){
      const deploy=Math.max(latch,.8*(state.arrest||0),.55*Math.abs(state.drift||0));
      scoop.rotation.set(.12+.46*deploy,-.14*s*deploy,.09*s*deploy)
      scoop.position.z=.171+.052*deploy;
      scoop.position.x=s*(.11+.007*deploy);
      hatch.position.set(s*(.055-.055*slide),.484+.017*(1-slide),.165+.083*lift);
      hatch.rotation.set(-.18*(1-slide),s*.25*(1-slide),s*(1-slide)*.21)
      hatch.visible=latch>.02;
    }
    wardrobe.pose(state,dt);
    motion.exhaust(state,suit);
    if(suit===20)for(const fire of auxiliary)fire(state);
    assembly.update(state.assembly);
    root.updateMatrixWorld(true);
  }
  update(0,{suit:0});
  const jetTaps=new Set();
  root.traverse(o=>{const t=o.material?.uniforms?.taps;if(t)jetTaps.add(t)});
  function quality(name){
    const steps=({low:4,medium:5,high:7,ultra:9})[name]||9;
    for(const t of jetTaps)t.value=steps;
  }
  return {...rig,update,setSuit,quality,assembly,material:armor.material,
    armorMaterial(i){const a=armorMaterial();a.set(i);return a.material},
    get stridePhase(){return motion.phase},
  };
}
