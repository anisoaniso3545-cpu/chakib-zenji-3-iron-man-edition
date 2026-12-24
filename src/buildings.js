import {instance} from './instances31.js'
import {splinters} from './splinters30.js'
import {salvage29} from './salvage29.js'
import {roomPanel} from './rooms27.js';
import {enabled19} from './assets19.js';
import {equipment21,neighborhood,skylineMap,linkArchitecture,cityUniforms,cityBays,facadeLight} from './architecture21.js';
import {astoriaLot,astoriaFace,astoriaLOD,stamp19} from './astoria19.js';
import {createSalvage} from './collapse.js';
import {castConcrete,slab,curtainWall,remnants,rubbleScale} from './ruins.js';
import {installTower,drawTower,towerFace,towerLOD} from './tower20.js';
import {isDeck,installDeck,drawDeck,attachTrusses,runway,severedBays} from './runway.js';
import * as THREE from 'three';
import {cutVolume,hitBay,finishFields,prepareShell,buildShell,refineShell,queryShell,rupturePlan,floorBreaks,tornPlant} from './fracture.js';
import {impactTraces} from './impact-traces.js';

// One compact set of rectangular solids drives both rendering and scene queries.
// An undamaged lot has 1–4 structural boxes and a few rooftop props. Its actual
// cell grid only exists after the first hit. All quantities are in metres.
const V = THREE.Vector3;
const rnd = seed => {
  let s = (seed * 2654435761) >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
};
const ceil = Math.ceil, floor = Math.floor, min = Math.min, max = Math.max;
const clamp = (v,lo,hi) => max(lo,min(v,hi));

// Small, repeatable room sets for the downtown street frontage. The details
// are painted once; mullions and carved stone sit in front as real geometry.
function streetAtlas(g,layer,random) {
  const fill=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  function gradient(x,y,x1,y1,...colors) {
    const grad=g.createLinearGradient(x,y,x1,y1);
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
    return grad;
  }
  function glow(x,y,r,alpha=1) {
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,'rgba(255,244,192,'+alpha+')');
    grad.addColorStop(.24,'rgba(255,168,75,'+alpha*.6+')');
    grad.addColorStop(1,'rgba(245,110,18,0)');
    fill(x-r,y-r,2*r,2*r,grad);
  }
  function poly(c,...coords) {
    g.fillStyle=c;g.beginPath();g.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
    g.closePath();g.fill();
  }
  if(layer===9) {
    fill(0,0,512,512,'#6a5a46');
    for(let y=0;y<512;y+=32)for(let x=y%64?-64:0;x<512;x+=128) {
      fill(x,y,127,31,gradient(x,y,x,y+32,'#958575','#d2c4ac','#e0d1b9','#d6c5a6'));
      fill(x,y,128,31,'rgba(75,55,43,'+random()*.15+')');
      fill(x+1,y+1,1,29,'rgba(255,249,210,.48)');
      fill(x+1,y+29,126,1,'rgba(240,230,200,.4)');
      fill(x+2,y,13,31,gradient(x,y,x+13,y,'#2c201537','#ab987400'));
      for(let j=0;j<20;j++)fill(x+random()*123,y+random()*30,random()*7,random()*2,'#593e2812');
    }
    for(let i=0;i<12000;i++)fill(512*random(),512*random(),1,1,random()>.5?'#5c453136':'#fffde224');
  }
  if(layer===10||layer===11) {
    // Each bay is a separate painted interior. Darker edges approximate the
    // occlusion of the recessed reveal, highlights are masked for glass.
    const hotel=layer===10, side=hotel?128:256;
    for(let j=0;j<512;j+=side)for(let i=0;i<512;i+=side) {
      g.save();g.translate(i,j);g.scale(side/256,side/256);
      g.beginPath();g.rect(0,0,256,256);g.clip();
      const on=!hotel||random()>.65, ash=on?'#86644b':'#3e434e';
      fill(0,0,256,256,gradient(0,0,0,256,'#191821',ash,'#251d20'));
      poly(on?'#70503a':'#30333a',0,0,256,0,216,54,40,54);
      poly('#312c2c',0,256,256,256,216,198,40,198);
      fill(40,54,176,145,gradient(40,54,40,199,'#302828',ash,'#3b2b24'));
      fill(42,56,172,3,on?'#ae8851':'#4a4346');
      for(const mid of [24,128,232]) {
        fill(mid-1,0,2,36,'#211b14');
        if(on){glow(mid,39,42,.66);fill(mid-9,38,18,4,'#ffecb3')}
      }
      if(hotel) {
        const w=17+random()*58;
        for(const x of [0,256-w]){
          fill(x,0,w,256,on?'#775945':'#272831');
          for(let k=0;k<w;k+=11)fill(x+k,0,10,256,gradient(x+k,0,x+k+11,0,'#1d1b21',on?'#a58961':'#575363','#211f2e'));
        }
        fill(99,80,54,44,'#30211e');fill(101,83,49,38,'#716048');fill(106,87,39,29,'#3c403f');
        fill(59,168,120,23,'#312625');
        fill(78,159,86,17,'#918071');
        if(on){
          const x=random()>.5?64:190;
          fill(x-2,145,4,36,'#201719'); glow(x,138,59);
          poly('#fff1b8',x-11,120,x+11,120,x+17,143,x-17,143);
        }
        if(random()>.57)for(let k=0,n=12+random()*132;k<n;k+=4)fill(0,k,256,3,'#81736aca');
      }else {
        const cafe=i===0&&j>0;
        for(let y=80;y<166;y+=23) {
          fill(48,y,158,5,'#311f1c');
          fill(48,y-2,158,2,'#a67a4c');
          for(let k=0;k<16;k++) {
            const x=50+k*9.5,h=6+random()*12;
            fill(x,y-h,5,h,['#5a3320','#82643c','#c09b6c','#2d403d'][floor(random()*4)]);
            fill(x+1,y-h-2,3,3,'#ba9c67');
          }
        }
        fill(32,162,183,43,gradient(32,162,32,205,'#49362c','#201c1f','#372a26'));
        fill(30,158,188,5,'#a5835c');
        for(let k=0;k<6;k++)fill(36+k*29,166,2,37,'#a87942');
        for(const x of [42,191]) {
          fill(x,120,3,38,'#33201c');glow(x,116,43);
          poly('#ffdd8f',x-10,103,x+10,103,x+15,123,x-15,123);
        }
        for(const x of [29,148,220]){
          fill(x,213,3,43,'#181619');fill(x-21,203,44,13,cafe?'#662c22':'#302224');
          fill(x-20,202,41,3,'#926343'); fill(x-16,186,32,13,'#392622');
        }
        for(let k=0;k<60;k++) {
          const x=(i===0?230:22);
          fill(x+random()*27-13,134+random()*70,random()*9,random()*10,'#22372a');
        }
      }
      fill(0,0,256,256,gradient(0,0,0,256,'#070711ba','#1a140b00','#0709110c','#05060a90'));
      fill(0,0,256,256,gradient(0,0,256,0,'#070711c7','#0d0a0800','#0d0a0800','#070711b0'));
      g.restore();
    }
  }
  if(layer===12) {
    const labels=['A S T O R I A','THE  LOUNGE','CAFÉ   NATIVO','H A R B O R','BOOKS  &  CO.','NORTH BANK','MAISON  RUE','BROADWAY'];
    const colors=['#104b3d','#303b37','#6a2a27','#133349','#513c34','#2b3544','#423434','#1c453c'];
    g.textBaseline='middle';g.textAlign='center';
    labels.forEach((text,i)=>{
      const y=64*i;
      fill(0,y,512,64,gradient(0,y,0,y+64,'#111419',colors[i],colors[i],'#101518'));
      for(const yy of [y+4,y+59])fill(1,yy,510,1,'#e1ba76');
      g.font=(i===0?'bold 52px Georgia':i===2||i===6?'italic bold 40px Georgia':'bold 37px Georgia');
      g.fillStyle='#160f08';g.fillText(text,257,y+37,383);
      g.fillStyle=gradient(0,y+5,0,y+55,'#c89f5b','#fff5c3','#efca82');g.fillText(text,256,y+34,383);
      for(const x of [34,478]) {
        poly('#f6d28f',x,y+16,x+4,y+30,x+17,y+32,x+4,y+34,x,y+48,x-4,y+34,x-17,y+32,x-4,y+30);
      }
    });
  }
  if(layer===13) {
    fill(0,0,512,512,gradient(0,0,512,0,'#742a23','#a82a22','#aa2e23','#681c1b'));
    for(const x of [13,484])fill(x,0,11,512,'#f1bf70');
    g.textBaseline='middle';g.textAlign='center';
    for(let i=0;i<5;i++){
      g.save();g.translate(256,54+i*102);g.scale(3.9,1);
      g.font='bold 92px Georgia';g.fillStyle='#43170f';g.fillText('HOTEL'[i],2,5);
      g.fillStyle='#ffe2a5';g.fillText('HOTEL'[i],0,0);g.restore();
    }
  }
  if(layer===14) {
    fill(0,0,512,512,'#ebebeb');
    for(let i=0;i<2200;i++) {
      const x=random()*512,y=random()*512,w=random()*11,h=random()*55;
      fill(x,y,w,h,gradient(x,y,x,y+h,'rgba(48,34,29,'+random()*.17+')','#110e0900'));
    }
    for(let i=0;i<8000;i++)fill(random()*512,random()*512,1,1,'#4e433d47');
  }
  if(layer===15) {
    fill(0,0,512,512,'#7c7470');
    // Crushed expansion joints still follow the former structural grid.
    for(let i=0;i<512;i+=128){
      fill(i,0,3,512,'#312a28');fill(0,i,512,3,'#433c39');
      fill(i+3,0,1,512,'#b3a28e');fill(0,i+3,512,1,'#afa08e');
    }
    for(let k=0;k<88;k++) {
      const x=random()*512,y=random()*512,r=10+random()*84;
      const ash=g.createRadialGradient(x,y,0,x,y,r);
      ash.addColorStop(0,random()>.3?'#1f1b18bb':'#a595815a');ash.addColorStop(1,'#1c1c1c00');
      fill(x-r,y-r,2*r,2*r,ash);
    }
    for(let i=0;i<3360;i++){
      const x=random()*512,y=random()*512,r=.41+random()**4*9;
      poly('#130e0c88',x-r,y+2,x+1,y+r,x+r,y+1,x+r*.6,y-r*.5);
      poly(random()>.65?'#ad9f8d':'#64584f',x-r,y,x,y+r*.3,x+r,y,x+r*.6,y-r*.63);
    }
    for(let i=0;i<60;i++){
      let x=random()*512,y=random()*512;
      g.beginPath();g.moveTo(x,y);
      for(let k=0;k<5;k++)g.lineTo(x+=random()*17,y+=random()*25-12);
      g.strokeStyle='#1c1816';g.lineWidth=.84+random()*2.2;g.stroke();
    }
  }
  const a=g.getImageData(0,0,512,512).data;
  if(layer===10||layer===11)
    for(let i=0;i<a.length;i+=4)a[i+3]=a[i]>174?36:layer===10?123:104;
  return a;
}

// Six types of street facade, retail base, exposed interior and roof membrane.
// Alpha stores window reflectivity and lamp masks, not optical transparency.
function atlas() {
  const n=512, layers=19;
  if(typeof document==='undefined') return new THREE.DataArrayTexture(new Uint8Array(4*layers),1,1,layers);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=n;
  const g=canvas.getContext('2d',{willReadFrequently:true});
  const pixels=new Uint8Array(n*n*4*layers), random=rnd(8371);
  const rect=(x,y,w,h,c) => {g.fillStyle=c;g.fillRect(x,y,w,h)};
  const masonry=['#4d697c','#dbc6a1','#994f3c','#715249','#49515b','#bca18a','#6f6d66','#453b39','#878481'];
  for (let s=0;s<16;s++) {
    if(s>=9) {
      pixels.set(streetAtlas(g,s,random),s*n*n*4);
      continue;
    }
    const brick=s===2||s===5, tower=s===0||s===3||s===4, interior=s===7, shop=s===6;
    rect(0,0,n,n,masonry[s]);
    if(brick) {
      for(let j=0;j<n;j+=3) for(let i=-(j%2)*4;i<n;i+=8) {
        rect(i,j,7,2,random()>.4?'rgba(60,18,12,.19)':'rgba(240,212,160,.15)');
        rect(i,j+2,8,1,'rgba(242,224,182,.12)');
      }
    }
    for(let j=0;j<n;j+=64) for(let i=0;i<n;i+=64) {
      if(s===8) {
        rect(i,j,64,64,'rgba(25,21,25,'+(random()*.12)+')');
        rect(i,j,64,1,'#696463'); rect(i,j,1,64,'#686461');
        rect(i,j+1,63,1,'#969390');
        for(let k=0;k<12;k++) rect(i+random()*56,j+random()*58,random()*7,random()*5,'rgba(0,0,0,.055)');
        continue;
      }
      if(s===1) {
        for(let k=0;k<64;k+=8) rect(i,j+k,64,1,'rgba(117,89,59,.38)');
        rect(i+2,j,2,64,'#f5dfb8');rect(i+5,j,2,64,'#9f8464');
        rect(i+57,j,2,64,'#886946');rect(i+60,j,2,64,'#ffe3b7');
        rect(i+8,j,48,64,'rgba(74,45,35,.35)');
      }
      const cols=shop ? 1 : tower ? (s===4 ? 2 : 4) : interior ? 1 : 2;
      if (tower) {
        rect(i,j,64,4,'#263643');rect(i,j+3,64,1,'#a4afb6');
        rect(i,j+55,64,9,s===4?'#72777d':'#293542');
        rect(i,j+62,64,2,'#191f26');
      }
      for(let k=0;k<cols;k++) {
        const cell=64/cols;
        const x=i+k*cell+(tower?1:brick?6:s===1?8:3), y=j+(tower?5:shop?13:interior?7:9);
        const w=cell-(tower?2:brick?12:s===1?16:6), h=tower?(s===4?39:49):shop?49:interior?51:42;
        const on= !interior && random() < (shop?.54:tower?.143:.165);
        const lamps=['#f1c081','#fddea9','#b9cad1','#ffcd89','#e6ad71'];
        const light=lamps[floor(random()*lamps.length)];
        if(!tower) {
          rect(x-2,y-3,w+5,h+7,'rgba(32,20,18,.42)');
          rect(x-2,y-1,w+4,h+3,'#413e40');
          if(brick) { rect(x-3,y-4,w+6,3,'#d2b99e');rect(x-3,y+h+1,w+6,3,'#dbcab2'); }
        }
        rect(x,y,w,h,'#18232f');
        // Opaque frames, translucent blue panes and low-alpha warm lamps.
        const pane=g.createLinearGradient(x,y,x,y+h);
        const cool=s===0?'#678fa3':s===4?'#4f6478':'#63778d';
        pane.addColorStop(0,on?light:interior?'#1a1112':s===3?'#987462':cool);
        pane.addColorStop(1,on?'#80432c':interior?'#392925':s===3?'#46292a':'#222f40');
        g.clearRect(x+1,y+1,w-2,h-2);
        g.globalAlpha=on?.13:interior?1:.42+random()*.17;
        rect(x+1,y+1,w-2,h-2,pane);g.globalAlpha=1;
        if(random()<.42||interior) {
          const height=floor(random()*h*.58);
          rect(x+1,y+1,w-2,height,'rgba(168,161,145,.48)');
          for(let b=0;b<height;b+=3) rect(x+1,y+1+b,w-2,1,'rgba(48,44,49,.23)');
        }
        if(!tower||s===4) {
          rect(x,y+floor(h*.42),w,2,'#202732');
          rect(x+floor(w*.5),y,1,h,'#212634');
        }
        if(tower) {
          rect(x-1,y-1,1,h+2,s===3?'#d6a366':'#afbfca');
          if(s===4)rect(x,y+h+4,w,1,'#bfc5c8');
        }
        if (on||interior) {
          for(let l=0;l<3;l++) {
            const dh=floor(random()*h*.4);
            rect(x+1+random()*(w-6),y+h-dh,3+random()*2,dh,'rgba(34,29,26,.65)');
          }
          if(on)rect(x+3,y+3,w-6,1,'rgba(255,241,182,.13)');
        }
      }
      if(interior) {
        // A four-metre interior bay. Leave traces of the old dark layer
        // behind the translucent plaster as smoke stains. Keep the same
        // number of random samples to preserve all later atlas layers.
        const door=random(),warm=(i*3+j*5)%448<213;
        const coat=g.createLinearGradient(0,j,0,j+64);
        coat.addColorStop(0,'#26262af5');
        coat.addColorStop(.15,warm?'#b29a82ef':'#82909eef');
        coat.addColorStop(.5,warm?'#867461db':'#66717ce6');
        coat.addColorStop(1,'#2d2e35e0');
        rect(i,j,64,64,coat);
        rect(i,j+4,64,2,'#34302e');
        rect(i,j+6,64,1,'#c6b8a8');
        rect(i,j+46,64,14,'#312a278c');
        rect(i,j+45,64,2,'#32343a');rect(i,j+45,64,1,'#9b8a75');
        rect(i,j+60,64,4,'#25272a');
        rect(i+2,j,2,60,'#4e4b46');
        if(door<.63) {
          const x=i+(door<.34?11:35);
          rect(x-2,j+20,24,44,'#4a403a');
          rect(x,j+21,21,43,'#242526');
          rect(x+1,j+23,18,39,warm?'#624136':'#3e4d59');
          rect(x+2,j+23,1,39,'#9b8970');
          rect(x+6,j+26,8,11,'#232a31');
          rect(x+7,j+27,6,9,door<.17?'#d19456':'#424e59');
          rect(x+17,j+44,1,4,'#2a2521');rect(x+14,j+45,4,1,'#d7c6a6');
          rect(x+3,j+15,15,3,'#363435');rect(x+4,j+16,12,1,'#a39175');
        }else{
          for(let k=0;k<3;k++){
            rect(i+9+k*17,j+14,16,24,'#48403c');
            rect(i+10+k*17,j+15,14,22,'#1f252c');
            rect(i+11+k*17,j+16,13,6,'#46505b');
          }
        }
        for(let l=0;l<40;l++){
          const x=i+random()*62,y=j+random()*62;
          rect(x,y,random()*4,random()*1.5,'rgba(35,26,22,.30)');
        }
        rect(i+7,j+8,1,6+random()*30,'#342f31');
        if(random()>.5)rect(i+5,j+7,2,46,'#bbb09c');
      }
      if(shop) {
        const signs=['LINEA','COFFEE','HOUSE','BANK','NORTH','MARKT','HALL','STUDIO'];
        rect(i,j,64,12,['#194344','#803624','#1d2739','#383135'][floor(random()*4)]);
        g.fillStyle='#ffe6b3';g.textAlign='center';g.font='bold 8px Arial';
        g.fillText(signs[floor(random()*signs.length)],i+32,j+9);
        rect(i+1,j+10,63,2,'#a68355');rect(i+1,j+12,63,3,'#292627');
      }
    }
    pixels.set(g.getImageData(0,0,n,n).data,s*n*n*4);
  }
  // The old layer's random stream also seeds the facade and rooftop layers.
  // Overwrite it only after those have been painted.
  for(const [i,s] of [7,16,17,18].entries())pixels.set(roomPanel(g,i,rnd),s*n*n*4);
  const tex=new THREE.DataArrayTexture(pixels,n,n,layers);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter; tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
  return tex;
}

function architectureMaterial(scene,field) {
  const sky=scene.userData.steelSky;
  const tex=atlas();
  const mat=new THREE.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile=shader=>{
    linkArchitecture(shader,scene,field);
    shader.uniforms.citySkin={value:tex};
    if(sky)shader.uniforms.citySky={value:sky};
    shader.vertexShader='attribute vec3 skinUVW; varying vec3 faceUVW,faceWorld,faceDir;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        faceUVW=skinUVW;
        faceWorld=(modelMatrix*vec4(position,1.0)).xyz;
        faceDir=mat3(modelMatrix)*normal;`);
    shader.fragmentShader='uniform sampler2D citySky; uniform highp sampler2DArray citySkin; varying vec3 faceUVW,faceWorld,faceDir;\n'+cityUniforms+shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 layer=faceUVW;
        layer.z=floor(layer.z+.5);
        bool roomGlass=(layer.z==10.||layer.z==11.);
        if(roomGlass){
          float cells=layer.z==10.?4.:2.;
          vec3 slope=normalize(cameraPosition-faceWorld);
          vec2 offset=vec2(dot(slope.xz,vec2(faceDir.z,-faceDir.x)),-slope.y);
          vec2 coords=layer.xy*cells;
          layer.xy=(floor(coords)+clamp(fract(coords)*.80+.10-.093*offset,.008,.992))/cells;
        }
        if(layer.z==9.)layer.xy*=4.;
        if(layer.z==15.)layer.xy=faceWorld.xz*.19;
        if(layer.z==7.)layer.xy*=8.;
        vec2 dxCity=dFdx(layer.xy), dyCity=dFdy(layer.xy);
        if (layer.z>=0.0 && layer.z<6. && faceWorld.y<4. && layer.y>-.125) layer.z=6.;
        vec4 wall=vec4(1.);
        if(layer.z==7.){
          // Explicit derivatives keep mip selection stable across bay borders.
          vec2 bay=floor(layer.xy);
          float panel=mod(bay.x+bay.y*3.+floor(bay.x/4.)*2.,4.);
          vec2 st=fract(layer.xy);
          float slice=panel<.5?7.:15.+panel;
          wall=textureGrad(citySkin,vec3(st,slice),dxCity,dyCity);
          wall.rgb*=.79+.21*smoothstep(.0,.08,min(st.x,1.-st.x));
        }else if(layer.z>=7.)wall=textureGrad(citySkin,layer,dxCity,dyCity);
        if(layer.z==15.){
          vec2 tile=faceWorld.xz*1.25;
          vec2 seam=abs(fract(tile+.5)-.5);
          float aa=clamp(length(fwidth(tile)),.001,.09);
          float line=1.-smoothstep(.001,.005+aa,min(seam.x,seam.y));
          vec3 grit=textureGrad(citySkin,vec3(faceWorld.xz*.61,14.),dxCity*3.21,dyCity*3.21).rgb;
          wall.rgb*=mix(vec3(.77),vec3(1.16),grit)*(1.-line*.51*(1.-smoothstep(.012,.08,aa)));
        }
        ${cityBays}
        diffuseColor.rgb *= wall.rgb;
        if(faceWorld.y<67. && layer.z<10. && layer.z!=-2.){
          vec2 wearCoord=vec2(faceWorld.x+faceWorld.z,-faceWorld.y)*.105;
          vec3 patina=textureLod(citySkin,vec3(wearCoord,14.),1.2).rgb;
          diffuseColor.rgb*=mix(vec3(1.),patina*1.21,.72*(1.-smoothstep(20.,67.,faceWorld.y)));
        }`)
      .replace('#include <opaque_fragment>',`
        ${facadeLight(sky)}
        if (wall.a<0.995 && roomGlass) {
          vec3 viewRay=normalize(faceWorld-cameraPosition);
          vec3 reflected=reflect(viewRay,normalize(faceDir));
          float horizon=reflected.y+faceWorld.y*.0014;
          float skyline=floor((reflected.x+reflected.z)*15.0+(faceWorld.x+faceWorld.z)*.021);
          float h=fract(sin(skyline*31.473)*195.41)*.26;
          float sky=smoothstep(h-.06,h+.055,horizon);
          float sun=max(dot(reflected,vec3(-.43,.45,-.78)),0.);
          vec3 dome=mix(vec3(.91,.59,.41),vec3(.20,.43,.73),smoothstep(.0,.55,horizon));
          ${sky?`vec2 skyUV=vec2(atan(reflected.x,-reflected.z)*.159154943+.678,.5+max(0.,asin(clamp(reflected.y,-1.,1.))-.047)*.318309886);
          dome=mix(dome,textureLod(citySky,skyUV,1.45).rgb,.68);`:''}
          dome+=vec3(2.,.94,.35)*pow(sun,24.);
          vec3 refl=mix(vec3(.052,.066,.09)*(1.+h*2.),dome,sky);
          float gloss=smoothstep(.13,.43,wall.a)*(1.-smoothstep(.62,.96,wall.a));
          float fresnel=1.-abs(dot(viewRay,normalize(faceDir)));
          float pane=fract(sin(dot(floor(faceUVW.xy*vec2(12.,8.)),vec2(35.15,7.71)))*1628.6);
          float lightBand=.58+.42*step(.32,pane);
          outgoingLight+=gloss*refl*vColor.rgb*(.155+wall.r*.67+fresnel*fresnel*.39)*(roomGlass?.73:1.);
          if(roomGlass)outgoingLight+=wall.rgb*vec3(.69,.58,.48);
          outgoingLight*=mix(1.,lightBand,.58*gloss);
          outgoingLight+=wall.rgb*vec3(1.85,1.36,.85)*(1.-smoothstep(.14,.37,wall.a));
        }
        if(layer.z==7.) outgoingLight+=wall.rgb*vec3(.213,.231,.251);
        if(layer.z==15.) outgoingLight+=wall.rgb*vec3(.09,.10,.117);
        if(layer.z==12.||layer.z==13.)outgoingLight+=wall.rgb*.92;
        if(layer.z==-2.)outgoingLight+=vColor.rgb*4.9;
        if(layer.z==-4.){
          vec3 ray=reflect(normalize(faceWorld-cameraPosition),normalize(faceDir));
          float edge=pow(max(0.,1.-abs(dot(normalize(faceDir),normalize(faceWorld-cameraPosition)))),3.);
          outgoingLight+=vColor.rgb*(vec3(.39,.42,.49)+vec3(.59,.38,.28)*smoothstep(-.4,.51,ray.y));
          outgoingLight+=edge*vec3(.115,.12,.17);
        }
        if(layer.z==-3.){
          // Brush and edge glints on the recessed launch rails.
          vec3 ray=reflect(normalize(faceWorld-cameraPosition),normalize(faceDir));
          float gloss=pow(max(0.,dot(ray,normalize(vec3(.05,.074,-1.)))),28.);
          float rail=pow(max(0.,cos(ray.x*6.2)),22.);
          float grit=textureLod(citySkin,vec3(faceWorld.xz*.19,14.),1.25).r;
          float track=abs(faceWorld.x-(${runway.x.toFixed(1)}));
          float stripe=smoothstep(.97,.995,cos(track*7.7+ray.x*3.));
          float edgeLight=exp(-pow(abs(track-2.51)*4.,2.));
          float exitLight=1.-smoothstep(21.,103.,faceWorld.z);
          float seam=smoothstep(.96,.995,cos((faceWorld.z-120.)*10.216));
          outgoingLight*=.22+.33*grit;
          float brushed=gloss*(.051+.16*stripe+.093*seam+.94*edgeLight+exitLight*.28)+.078*rail;
          float channel=pow(max(0.,1.-abs(track-.31)*4.5),.35)+.5*pow(max(0.,1.-abs(track-.73)*11.),.5);
          float vane=pow(max(0.,1.-abs(ray.x)*8.),3.);
          brushed+=channel*(.11+vane*1.35)*(.06+gloss)*(1.+1.9*exitLight);
          outgoingLight+=mix(vec3(.08,.14,.27),vec3(1.05,.74,.43),gloss)*(.14+.59*grit)*brushed;
        }
        if(layer.z<0. && vColor.r>.9 && vColor.g<.14) outgoingLight+=vColor.rgb*3.;
        outgoingLight*=.61+.39*smoothstep(0.,33.,faceWorld.y);
        #include <opaque_fragment>`);
  };
  mat.addEventListener('dispose',()=>tex.dispose());
  return mat;
}

// Axis-aligned solid. Coordinates are ordered X,Y,Z, then X,Y,Z maxima.
const box=(x,y,z,w,h,d)=>[x-w/2,y,z-d/2,x+w/2,y+h,z+d/2];
const normals=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
const corners=[[5,1,3,7],[0,4,6,2],[4,5,7,6],[1,0,2,3],[6,7,3,2],[0,1,5,4]];
class Batch {
  constructor() {
    this.pos=[];this.norm=[];this.tint=[];this.uv=[];this.idx=[];
  }
  solid(b,color,types=null,offset=0,skip=-1,room=null) {
    for(let f=0;f<6;f++) {
      if(f===skip)continue;
      const layer=types?types[f]:-1;
      const i=this.pos.length/3;
      for(const p of corners[f]) {
        const x=b[(p&1)?3:0],y=b[(p&2)?4:1],z=b[(p&4)?5:2];
        this.pos.push(x,y,z);this.norm.push(...normals[f]);
        this.tint.push(color.r,color.g,color.b);
        if(room&&layer===7){
          // Keep the side of a doorway away from the fracture boundary.
          const cell=f<2?(z-room.back)/room.stepZ:(x-room.base)/room.stepX
          this.uv.push(cell*(f===0||f===3?-1:1)/8+offset,-y/32,layer)
        }else this.uv.push((f<2?z:x)*(f===0||f===3?-1:1)/32+offset,(f<4?-y:z)/32,layer);
      }
      this.idx.push(i,i+1,i+2,i+2,i+3,i);
    }
  }
  panel(b,f,layer,u,v,w,h,color) {
    const start=this.pos.length/3, p=corners[f];
    for(let i=0;i<4;i++) {
      const bits=p[i];
      this.pos.push(b[bits&1?3:0],b[bits&2?4:1],b[bits&4?5:2]);
      this.norm.push(...normals[f]);this.tint.push(color.r,color.g,color.b);
      this.uv.push(u+(i===1||i===2?w:0),v+(i<2?h:0),layer);
    }
    this.idx.push(start,start+1,start+2,start+2,start+3,start);
  }
  mesh(mat,compact=false) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));
    if(compact){
      // The city palette is bounded in linear RGB. Axial facade normals
      // round-trip exactly. Keep positions and tiled facade UVs at full
      // precision, as well as the new oblique facets of damaged interiors.
      const n=new Int8Array(this.norm.length),c=new Uint8Array(this.tint.length);
      for(let i=0;i<n.length;i++){
        n[i]=Math.round(this.norm[i]*127);
        c[i]=Math.round(this.tint[i]*255);
      }
      geometry.setAttribute('normal',new THREE.BufferAttribute(n,3,true));
      geometry.setAttribute('color',new THREE.BufferAttribute(c,3,true));
    }else{
      geometry.setAttribute('normal',new THREE.Float32BufferAttribute(this.norm,3));
      geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.tint,3));
    }
    geometry.setAttribute('skinUVW',new THREE.Float32BufferAttribute(this.uv,3));
    geometry.setIndex(this.idx);
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }
}
const grey=new THREE.Color(0x888987), dark=new THREE.Color(0x49494a), light=new THREE.Color(0xc1bfba);
const alarm=new THREE.Color(0xff351a);
const trim=['#809aab','#e3c9a3','#ba947a','#bc9367','#515c6d','#d4bca3'].map(c=>new THREE.Color(c));
const palettes=[
  [0xc6faff,0x99bec6,0xf1f6ff,0x9ad2d6,0xdcd6f1],
  [0xfff3df,0xfbdbc6,0xe7e5e6],
  [0xefa397,0xfad791,0xded4e2,0xb8b1bb],
  [0xffd1ac,0xe4baaf,0xb49d95,0xfef0d5],
  [0x88969d,0xbfc1bf,0xa2abbd,0x6d737b],
  [0xfff7ef,0xcac2b4,0xc3aba2]
];
function design(lot) {
  const hotel=lot.x===32&&lot.z===248;
  if(hotel){lot.style=1;lot.floors=10}
  const nearby=Math.hypot(lot.x,lot.z-320);
  const {x,z,w,d,floors,style:s}=lot, random=rnd(lot.seed||lot.id+27);
  const nx=max(1,Math.round(w/4)), nz=max(1,Math.round(d/4)), stepX=w/nx, stepZ=d/nz;
  const layers=[], base=x-w/2, back=z-d/2;
  const color=new THREE.Color(palettes[s][floor(random()*palettes[s].length)]);
  const variety=random();
  const requested=s===1?3:variety<.4?0:variety<.87?1:2;
  if(isDeck(lot))color.set(0x87a5bc);
  const cut=!isDeck(lot)&&floors>=16?max(0,min(floor((min(nx,nz)-3)/2),requested)):0;
  const setback=s===1?.63:cut===1&&random()>.47?.18+random()*.19:.63+random()*.21;
  let y=0;
  for(let p=0;p<=max(0,cut);p++) {
    const end=p===cut?floors:floor(floors*(setback+(.96-setback)*p/cut));
    const b=box(x,y*4,z,w-2*p*stepX,4*(end-y),d-2*p*stepZ);
    layers.push({p,y,end,b});
    y=end;
  }
  const shapes=[], top=floors*4, crown=layers[layers.length-1].b;
  const rw=crown[3]-crown[0],rd=crown[5]-crown[2];
  function fixture(xx,yy,zz,ww,hh,dd,c,kind='') {
    const p={b:box(xx,yy,zz,ww,hh,dd),c,kind,gone:false};
    if(kind==='wall'||kind==='deck')attachTrusses(p);
    shapes.push(p);
  }
  const pent=s===1?6.7:2.4+random()*2.2;
  if(isDeck(lot)){
    installDeck(fixture,x,top);
    installTower(fixture,x,top,z);
  }else{
    fixture(x,top,z,rw*.42,pent,rd*.41,s===1?trim[1]:grey,'plant');
    if(floors>29 && (s===1||random()>.44)) {
      const step=s===1?7:4;
      fixture(x,top+pent,z,4.7,step,4.7,trim[s],'crown');
      const h=(s===1?16:5)+random()*16;
      fixture(x,top+pent+step,z,.64,h,.64,light,'spire');
    }else if(floors>=19&&s!==1) {
      const h=4+random()*7;
      for(const side of [-1,1])fixture(x+side*rw*.12,top+pent,z,.27,h,.27,grey,'spire');
    }
    for(let k=-1;k<=1;k+=2) {
      fixture(x+rw*k*.33,top,z-rd*.28,min(4,rw*.21),1.55,min(6,rd*.30),light,'vent');
      // A cistern replaces a condenser rather than clipping through a rooftop
      // machine. It inherits the same support, ray and collapse lifecycle.
      const tank=enabled19('architecture21')&&!hotel&&!astoriaLot(lot)&&k===1&&rw>20&&rd>18
        &&(s===2||s===5)&&floors>=6&&(lot.seed||lot.id)%3===1;
      if(tank)fixture(x+rw*.335,top,z+rd*.235,4.62,7.88,4.62,grey,'cistern');
      else if(rw>17)fixture(x+rw*k*.33,top,z+rd*.22,3,1.3,4,grey,'vent');
    }
  }
  const tower={...lot,nx,nz,stepX,stepZ,base,back,color,layers,shapes,top,hotel,astoria:astoriaLot(lot),nearby,sections:[],
    phase:floor(random()*8)/8,ribs:random(),grid:null,mesh:null};
  tower.bounds=box(x,0,z,w,shapes.reduce((a,o)=>max(a,o.b[4]),top),d);
  if(isDeck(tower))for(const p of shapes)for(let k=0;k<3;k++){
    tower.bounds[k]=min(tower.bounds[k],p.b[k]);tower.bounds[k+3]=max(tower.bounds[k+3],p.b[k+3]);
  }
  tower.blocks=layers.map(t=>({b:t.b,layer:t}));
  return tower;
}

function draw(batch,t,parts=t.blocks,roof=true) {
  const {style:s,color,phase}=t, ledge=trim[s];
  const ridge=(a,b,c,d,e,f,paint)=>batch.solid(box(a,b,c,d,e,f),paint);
  for(const {b,layer} of parts) {
    const [l,y,k,r,u,j]=b, a=layer.b;
    const w=r-l,d=j-k,x=(l+r)/2,z=(k+j)/2;
    const wall=t.hotel?9:s;
    const surface=[r===a[3]?wall:7,l===a[0]?wall:7,j===a[5]?wall:7,k===a[2]?wall:7,u===a[4]?8:15,15];
    batch.solid(b,color,surface,phase,-1,t);
    if(u===a[4]) {
      ridge(x,u-.62,z,w+.47,.54,d+.47,ledge);
      ridge(x,u-.95,z,w+.25,.33,d+.25,dark);
      if(!t.hotel&&!isDeck(t)&&!t.astoria){
        // Raised flashing, split at every breach so no trim spans a hole.
        const h=s===1||s===2||s===5?.34:.24;
        if(l===a[0])ridge(l+.10,u-.14,z,.26,h+.14,d,ledge);
        if(r===a[3])ridge(r-.10,u-.14,z,.26,h+.14,d,ledge);
        const west=l===a[0]?.23:0,east=r===a[3]?.23:0;
        if(w>west+east){
          if(k===a[2])ridge(x+(west-east)*.5,u-.14,k+.10,w-west-east,h+.14,.26,ledge);
          if(j===a[5])ridge(x+(west-east)*.5,u-.14,j-.10,w-west-east,h+.14,.26,ledge);
        }
      }
    }
    if(y===0&&u>=4){
      // A detached upper floor exposes the dusty membrane. A full-width
      // cornice on top of it would instead cap the entire ruin in plaster.
      if(u>4)ridge(x,3.74,z,w+.8,.42,d+.8,ledge);
      else {
        for(const side of [0,2])for(const end of [0,3]){
          if(a[side+end]!==b[side+end])continue;
          const c=b[side+end]+(end?.15:-.15);
          if(side===0)ridge(c,3.74,z,.5,.32,d+.08,soot[1]);
          else ridge(x,3.74,c,w+.8,.32,.5,soot[1]);
        }
      }
    }
    if(!t.hotel&&!isDeck(t)&&(s===1||s===3||s===4||(s===0&&t.ribs<.35))) {
      const stride=s===1?8:t.ribs>.6?12:t.ribs>.2?8:4;
      for(let i=0;i<4;i++) if(surface[i]===s) {
        const span=i<2?d:w, start=i<2?k:l;
        const inset= i<2?a[2]:a[0];
        for(let at=inset+max(0,ceil((start-inset)/stride))*stride;at<start+span-.15;at+=stride) {
          const width=s===1?.68:stride===4?.24:.44;
          if(i<2)ridge(i===0?r:l,y,at+.18,.43,u-y,width,ledge);
          else ridge(at+.18,y,i===2?j:k,width,u-y,.43,ledge);
        }
      }
    }
    if(s===0||s===4) {
      const band=t.ribs>.76?16:40;
      for(let h=ceil((y+1)/band)*band;h<u-1;h+=band) {
        ridge(x,h,z,w+.46,.64,d+.46,t.ribs>.76?light:dark);
      }
    }
  }
  if(!roof)return;
  // Imported rooftop equipment is heavier than a whole row of windows.
  // Remember its range in the static mesh so wall hits need not rebuild it.
  const recordDeck=isDeck(t)&&t.stop===undefined;
  if((recordDeck||t.astoria)&&t.stop===undefined)t.roofStart=batch.idx.length;
  for(const part of t.shapes)if(!part.gone) {
    if(recordDeck)part.roofIndex=batch.idx.length;
    const {b,c,kind}=part;
    if(kind==='plant'&&part.sector!==undefined){tornPlant(batch,part);continue}
    const [l,y,k,r,u,j]=b, x=(l+r)/2,z=(k+j)/2,w=r-l,d=j-k;
    if(isDeck(t)&&drawTower(batch,part,x,y,z))continue;
    if((kind==='cistern'||kind==='crown')&&equipment21(batch,part,t))continue;
    if(t.astoria&&kind==='vent'){
      stamp19(batch,'RoofUnit',x,y,z,2,w/4,(u-y)/1.52,d/4);
      continue;
    }
    batch.solid(b,c);
    if(kind==='deck'||kind==='canopy'||kind==='wall'){
      drawDeck(batch,b,kind,x,y,z);
    }else if(kind==='plant') {
      if(t.astoria)stamp19(batch,'Plant',x,y,z,2,w/11.76,(u-y)/6.7,d/26.24);
      ridge(x,u-.3,z,w+.46,.34,d+.46,light);
      ridge(x,y+.45,z,w+.05,.63,d+.05,dark);
      for(const side of [-1,1])ridge(x,y+1.13,z+side*d*.5,w*.88,max(.26,u-y-1.72),.11,dark);
    }else if(kind==='crown') {
      ridge(x,u-.6,z,w+.5,.6,d+.5,light);
      ridge(x,y+1.1,z,w+.3,.42,d+.3,grey);
    }else if(kind==='vent') {
      ridge(x,u,z,w*.79,.11,d*.8,dark);
      ridge(x,u+.12,z,w*.08,.06,d*.8,grey);
    }else if(kind==='spire') {
      ridge(x,u,z,.56,.65,.56,alarm);
      if(u-y>11) {
        ridge(x,y,z,1.49,(u-y)*.34,1.49,grey);
        ridge(x,y+(u-y)*.5,z,2.5,.4,2.5,light);
      }
    }
  }
}

const ink=new THREE.Color(0x171b1e),bronze=new THREE.Color(0x544032),leaf=new THREE.Color(0xd9a653);
const ivory=new THREE.Color(0xfff1d5),stone=new THREE.Color(0xd5c4af),mort=new THREE.Color(0x796c59);
const jade=new THREE.Color(0x144739),red=new THREE.Color(0x85251c),glass=new THREE.Color(0xe4efff);
const bulb=new THREE.Color(0xffc06c), white=new THREE.Color(0xffffff);
const signPaint=[jade,jade,red,new THREE.Color(0x243b52),bronze,ink,bronze,jade];
const plaster=[9,9,9,9,9,9],glowLayer=[-2,-2,-2,-2,-2,-2];

// Each run of decorative geometry is owned by a structural cell. A hit
// invalidates only that run of indices, including overhanging marquee bays.
function frontage(batch,t) {
  if(!isDeck(t)&&t.nearby>209)return;
  const {hotel,nx,nz,base,back,stepX,stepZ,style:s}=t;
  const classic=s===1||s===2||s===5, close=t.nearby<109;
  const lotRandom=rnd(t.seed||t.id);
  const brand=2+floor(lotRandom()*6);
  const finish=classic?trim[s]:s===3?bronze:grey;
  for(let f=0;f<4;f++){
    const side=f<2,w=side?t.d:t.w,bays=side?nz:nx,span=w/bays;
    const frontageFacesRoad=f===0?t.x<0:f===1?t.x>0:f===2?t.z<320:t.z>320;
    if(!isDeck(t)&&!t.astoria&&!hotel&&!frontageFacesRoad&&t.nearby>103)continue;
    const principal=hotel&&(f===1||f===2);
    // Local u runs from left to right as seen from outside. Positive v
    // projects out of the building, y is the world-space bottom edge.
    function bounds(u,y,v,width,h,d) {
      const a=u-w/2,q=v-d*.5;
      if(f===0)return box(base+t.w+q,y,t.z-a,d,h,width);
      if(f===1)return box(base-q,y,t.z+a,d,h,width);
      if(f===2)return box(t.x+a,y,back+t.d+q,width,h,d);
      return box(t.x-a,y,back-q,width,h,d);
    }
    const block=(u,y,v,width,h,d,c,layer=null)=>{
      batch.solid(bounds(u,y,v,width,h,d),c,layer,0,f^1);
    };
    const panel=(u,y,v,width,h,layer,tx,ty,tw,th,c=white)=>{
      batch.panel(bounds(u,y,v,width,h,.01),f,layer,tx,ty,tw,th,c);
    };
    const strip=(u,y,v,width,h,c)=>panel(u,y,v,width,h,-1,0,0,1,1,c);
    function section(col,level,build) {
      const x=f===0?nx-1:f===1?0:f===2?col:nx-1-col;
      const z=f===0?nz-1-col:f===1?col:f===2?nz-1:0;
      const start=batch.idx.length,first=batch.pos.length;
      const collider=build();
      const run={key:(level*nz+z)*nx+x,face:f,first,last:batch.pos.length,start,end:batch.idx.length,b:collider,mask:null};
      t.sections.push(run);
      if(collider)for(let a=0;a<3;a++){
        t.bounds[a]=min(t.bounds[a],collider[a]);t.bounds[a+3]=max(t.bounds[a+3],collider[a+3]);
      }
    }
    if(isDeck(t)){
      towerFace(batch,t,f,bays,span,section,block,bounds);
      continue;
    }
    if(t.astoria){
      astoriaFace(batch,t,f,bays,span,section,panel,bounds,glass,white,brand);
      continue;
    }
    const canopyStart=f===1?bays-4:1;
    for(let col=0;col<bays;col++) {
      const center=span*(col+.5),end=col===bays-1,left=center-span*.5;
      const cIndex=col-canopyStart, entrance=principal&&cIndex>=0&&cIndex<3;
      const cat=hotel?1:(brand+floor(col/3)-2)%6+2;
      section(col,0,()=>{
        const width=span-.28;
        const colColor=hotel?ivory:finish;
        const shopColor=hotel?jade:signPaint[cat];
        const detail=(close&&frontageFacesRoad)||hotel;
        const name=entrance?0:cat;
        const room=entrance?0:(col+t.id+f)%4;
        if(detail)block(center,.02,.095,span,3.8,.11,ink);
        panel(center,.16,.12,width,3.22,11,.5*(room%2)+.005,.5*floor(room/2)+.005,.49,.49,glass);
        block(center,0,.33,span,.23,.34,ink);
        block(left,0,.46,hotel?.62:.35,3.91,.48,colColor,classic?plaster:null);
        if(end)block(w-.09,0,.46,hotel?.56:.33,3.91,.48,colColor,classic?plaster:null);
        if(detail) {
          block(left,.015,.51,hotel?.81:.47,.53,.53,classic?mort:dark);
          block(left,3.06,.53,hotel?.79:.44,.34,.45,classic?ivory:dark);
          block(center,2.77,.25,width,.095,.15,bronze);
          for(const j of [-1,1]){
            const u=center+j*span*.245;
            block(u,.15,.224,.073,3.21,.11,ink);
            strip(u,.19,.228,.027,3.14,leaf);
          }
          if(entrance) {
            block(center,.04,.3,.135,2.77,.19,bronze);
            for(const sign of [-1,1]) {
              block(center+sign*.16,.97,.357,.043,.66,.095,leaf);
              block(center+sign*.95,.14,.278,.046,2.62,.12,leaf);
            }
            block(center,.03,.87,span,.07,.87,stone);
            block(center,.08,.82,span-.075,.03,.79,red);
          }
          if(hotel||col%2===0) {
            // Art Deco brass wall lantern in a stepped bronze cradle.
            block(left,1.42,.65,.36,1.21,.25,bronze);
            block(left,1.55,.755,.25,.94,.18,bulb,glowLayer);
            block(left,2.48,.81,.41,.13,.36,leaf);
            block(left,1.47,.81,.41,.11,.36,leaf);
            strip(left,1.54,.757,.036,.96,bronze);
          }
        }else strip(center,.16,.134,.093,3.23,bronze);
        if(entrance) {
          const out=3.21;
          block(center,3.34,out,span,1.28,out+.03,jade);
          block(center,3.33,out+.105,span,.09,out+.105,leaf);
          block(center,4.52,out+.14,span,.12,out+.14,leaf);
          block(center,4.65,out+.09,span,.095,out+.09,bronze);
          panel(center,3.4,out+.015,span,1.15,12,cIndex/3,.002,1/3,.120);
          for(let j=0;j<7;j++){
            block(left+.29+span*j/7,3.27,out-.16,.091,.081,.094,bulb,glowLayer);
          }
          for(const dist of [.9,1.87])block(center,3.29,dist,2.82,.095,.21,bulb,glowLayer);
          if(cIndex!==1) {
            const post=center+(cIndex===0?-1:1)*span*.38;
            block(post,.1,out-.55,.18,3.3,.18,leaf);
            block(post,.05,out-.47,.35,.47,.35,bronze);
            block(post,3.05,out-.43,.39,.27,.39,leaf);
            const side=cIndex===0?-1:1;
            block(post+side*.4,3.41,out+.06,.095,1.09,.135,leaf);
          }
          return bounds(center,3.27,out+.12,span,1.48,out+.12);
        }
        const lush=detail&&(hotel||classic||name===2||name===6);
        const out=lush?1.13:.43;
        const layout=col%3,n=min(3,bays-col+layout);
        block(center,3.17,out,span,.63,out,shopColor);
        panel(center,3.19,out+.015,span,.585,12,layout/n,name/8+.003,1/n,.119);
        if(detail){
          block(center,3.12,out+.048,span,.061,out+.048,classic?leaf:light);
          if(lush){
            block(center,3.76,out+.057,span,.09,out+.057,bronze);
            for(let k=0;k<8;k++)strip(left+k*span/8+.1,3.075,out+.058,.18,.063,k%2?stone:shopColor);
          }
        }
        return bounds(center,3.12,out,span,.7,out);
      });

      if(hotel)for(let level=1;level<t.floors;level++)section(col,level,()=>{
        const y=level*4;
        const seed=(col*5+level*13+f*7)%16;
        // Full width jambs, flush glass, raised bronze glazing bars.
        strip(center,y,.019,span,4,bronze);
        panel(center,y+.41,.035,span-.53,3.17,10,(seed%4)*.25+.003,floor(seed/4)*.25+.003,.244,.244,glass);
        block(left,y,.425,.56,4.005,.47,white,plaster);
        if(end)block(w-.16,y,.425,.45,4.005,.47,white,plaster);
        block(center,y+.39,.25,span-.34,.115,.26,mort);
        block(center,y+3.46,.32,span,.49,.34,white,plaster);
        block(center,y+2.89,.145,span-.52,.075,.132,ink);
        for(const sign of [-1,1]) {
          const u=center+sign*.86;
          block(u,y+.45,.162,.083,3.02,.16,bronze);
          if(principal)strip(u,y+.5,.164,.021,2.83,leaf);
        }
        if(principal) {
          for(const sign of [-1,1]) {
            block(left+sign*.172,y,.505,.072,4,.09,ivory);
            block(center+sign*(span/2-.304),y+.47,.21,.062,2.99,.23,mort);
          }
          block(left,y,.55,.13,4,.13,white,plaster);
          block(center,y+.26,.534,span,.146,.54,white,plaster);
          strip(center,y+.158,.5,span,.103,mort);
          block(center,y-.04,.441,span-.57,.27,.21,jade);
          for(let k=0;k<6;k++)strip(left+.472+k*.578,y-.027,.445,.065,.247,leaf);
          block(center,y-.11,.506,span,.085,.24,ivory);
          // A shallow wrought-iron Juliet balcony every third storey.
          if(level%3===2&&col%3!==0){
            block(center,y+.26,.855,span-.5,.2,.86,stone,plaster);
            block(center,y+1.23,.862,span-.47,.072,.089,bronze);
            for(let k=0;k<11;k++)strip(left+.33+k*(span-.67)/10,y+.465,.83,.051,.77,ink);
          }
        }
        if(level===t.floors-1) {
          block(center,y+3.12,.87,span,.22,.87,ivory,plaster);
          block(center,y+3.34,.73,span,.34,.74,bronze);
          block(center,y+3.68,1.04,span,.32,1.06,ivory,plaster);
          for(let k=0;k<6;k++)block(left+.27+k*span/6,y+3.28,.94,.27,.39,.37,stone);
        }
        return null;
      });
      if(!hotel&&close&&frontageFacesRoad&&(classic||t.ribs>.54)) {
        const high=min(t.layers[0].end,t.nearby<75?7:4);
        for(let l=1;l<high;l++)section(col,l,()=>{
          const y=4*l;
          block(left,y,.285,.23,4,.31,finish);
          if(classic){
            block(center,y+.33,.375,span,.15,.39,stone,plaster);
            block(center,y+3.66,.35,span,.18,.37,mort);
          }else block(center,y+.052,.295,span,.18,.315,light);
          return null;
        });
      }
    }
    if(hotel&&f===2)for(let l=0;l<3;l++)section(0,l+4,()=>{
      // The beacon is cut into storeys so a hit can't leave floating letters.
      const y=16+l*4,u=-1.62;
      block(u,y,-.92,2.57,4,.52,red);
      for(const sign of [-1,1])block(u+sign*1.285,y,-.84,.113,4,.67,leaf);
      panel(u,y,-.891,2.47,4,13,.01,(2-l)/3,.98,1/3,white);
      block(-.27,y+.51,-1.11,1.23,.2,.19,bronze);
      block(-.27,y+3.33,-1.11,1.23,.2,.19,bronze);
      if(l!==1)block(u,y+(l===0?0:3.88),-.83,2.74,.12,.77,leaf);
      return bounds(u,y,-.83,2.7,4,.73);
    });
  }
}

// Greedy three-dimensional packing keeps a punctured building a collection
// of a few large boxes rather than tens of thousands of individual meshes.
function pack(t,source) {
  const cells=source.slice(), parts=[], {nx,nz,stepX,stepZ,base,back}=t, plane=nx*nz;
  for(const layer of t.layers) {
    const {p,y,end}=layer;
    for(let f=y;f<end;f++) for(let z=p;z<nz-p;z++) for(let x=p;x<nx-p;x++) {
      const i=f*plane+z*nx+x;
      if(!cells[i])continue;
      let w=1,d=1,h=1;
      while(x+w<nx-p&&cells[i+w])w++;
      width:while(z+d<nz-p) {
        for(let a=0;a<w;a++)if(!cells[i+d*nx+a])break width;
        d++;
      }
      height:while(f+h<end) {
        for(let a=0;a<d;a++)for(let b=0;b<w;b++)if(!cells[i+h*plane+a*nx+b])break height;
        h++;
      }
      for(let a=0;a<h;a++)for(let b=0;b<d;b++) {
        const q=i+a*plane+b*nx;
        cells.fill(0,q,q+w);
      }
      const b=[base+x*stepX,f*4,back+z*stepZ,base+(x+w)*stepX,(f+h)*4,back+(z+d)*stepZ];
      for(let side=0;side<6;side++)if(Math.abs(b[side]-layer.b[side])<1e-5)b[side]=layer.b[side];
      parts.push({b,layer});
    }
  }
  return parts;
}
function fracture(t) {
  const {nx,nz,floors}=t, stride=nx*nz;
  t.trimByBay=new Map();
  for(const run of t.sections){
    if(!t.trimByBay.has(run.key))t.trimByBay.set(run.key,[]);
    t.trimByBay.get(run.key).push(run);
  }
  t.grid=new Uint8Array(stride*floors);
  for(const {p,y,end} of t.layers)for(let f=y;f<end;f++)for(let z=p;z<nz-p;z++) {
    const a=f*stride+z*nx;
    t.grid.fill(1,a+p,a+nx-p);
  }
  const index=t.chunk.geometry.index;
  t.saved=index.array.slice(t.start,t.end);
  t.staticRoof=t.roofStart!==undefined;
  const end=t.roofStart??t.stop;
  index.array.fill(0,t.start,end);
  index.addUpdateRange(t.start,end-t.start);index.needsUpdate=true;
}
function checkSupport(t) {
  const {grid,nx,nz}=t, n=grid.length, plane=nx*nz;
  const queue=new Int32Array(n);
  let head=0,tail=0,cut=n;
  // A floor with less than a fifth of the original load paths gives way.
  outer:for(const {y,end,p} of t.layers) for(let f=y;f<end;f++) {
    let count=0;
    for(let i=f*plane;i<(f+1)*plane;i++)count+=grid[i];
    if(count<(nx-2*p)*(nz-2*p)*.19){ cut=f*plane;break outer; }
  }
  function visit(i) {if(grid[i]===1){grid[i]=2;queue[tail++]=i}}
  if(cut>0) for(let i=0;i<plane;i++)visit(i);
  while(head<tail) {
    const i=queue[head++],x=i%nx,z=floor((i%plane)/nx);
    if(x>0)visit(i-1);if(x+1<nx)visit(i+1);
    if(z>0)visit(i-nx);if(z+1<nz)visit(i+nx);
    if(i>=plane)visit(i-plane);if(i+plane<cut)visit(i+plane);
  }
  let loose=null,count=0;
  for(let i=0;i<n;i++) {
    if(grid[i]===1) {
      if(!loose)loose=new Uint8Array(n);
      loose[i]=1;count++;
      grid[i]=0;
    } else if(grid[i]===2)grid[i]=1;
  }
  // Carry supported roof equipment through the collapse as a separate load.
  const roof=[];
  for(const prop of t.shapes) {
    if(prop.gone)continue;
    const b=prop.b, x=floor(((b[0]+b[3])*.5-t.base)/t.stepX),z=floor(((b[2]+b[5])*.5-t.back)/t.stepZ);
    if(isDeck(t)&&b[2]<runway.anchor&&['wall','deck','canopy'].includes(prop.kind))continue;
    // The aft apron is cantilevered off the final row of roof plates.
    const key=n-plane+clamp(z,0,nz-1)*nx+clamp(x,0,nx-1);
    if(!grid[key]){
      if(loose?.[key])roof.push({...prop,b:b.slice()});
      prop.gone=true;
    }
  }
  if(isDeck(t)){
    const standing=kind=>t.shapes.some(s=>s.kind===kind&&!s.gone);
    if(!standing('Pier'))for(const s of t.shapes)if(s.kind==='Vault')s.gone=true;
    if(!standing('Vault'))for(const s of t.shapes)if(s.kind==='Fin'||s.kind==='Mast')s.gone=true;
    for(const roofPart of t.shapes)if(!roofPart.gone&&roofPart.kind==='canopy'&&roofPart.b[2]>=runway.anchor){
      if(!t.shapes.some(s=>s.kind==='wall'&&!s.gone&&s.b[2]===roofPart.b[2]))roofPart.gone=true;
    }
  }
  if(cut<n&&t.breaks)for(const key of t.breaks.keys())if(key>=cut)t.breaks.delete(key);
  return {loose,count,roof};
}

// Cosmetic fracture detail grows from the surviving material. Use the
// original cell index as seed so another hit never re-rolls the old rim.
const soot=[0x392c28,0x63554b,0x443d36,0x948478,0x2d2827].map(c=>new THREE.Color(c));
const ember=new THREE.Color(0xff430f);
const spallColors=[0x725f52,0xc0ad98,0x8c8274,0xb7ac9a,0x4f453e].map(c=>new THREE.Color(c));
const exposedIron=new THREE.Color(0x875b43), channel=new THREE.Color(0x494954);
const tungsten=new THREE.Color(0x886039), frost=new THREE.Color(0x576b74);
const aggregate=new THREE.Color(0xdac6a6);

// Each intact room backing a new opening owns a single ragged beam end.
// Everything fits inside the 38 cm sweep margin against the structural
// wall. The intact city never visits this path or submits extra geometry.
function exposedFloors(batch,t) {
  if(!t.breaks?.size)return;
  const {grid,nx,nz,base,back,stepX,stepZ}=t,plane=nx*nz;
  let budget=64;
  const v=new V(),n=new V();
  function facet(a,b,c,paint){
    const index=batch.pos.length/3;
    n.subVectors(b,a).cross(v.subVectors(c,a)).normalize();
    for(const p of [a,b,c]){
      batch.pos.push(p.x,p.y,p.z);
      batch.norm.push(n.x,n.y,n.z);
      batch.tint.push(paint.r,paint.g,paint.b);
      batch.uv.push(0,0,-1);
    }
    batch.idx.push(index,index+1,index+2);
  }
  // The clipped slab's own sign changes give exact points on its exposed
  // contour. Chip only the rim, so a widened hole sheds the old fragments.
  let chips=128;
  for(const bay of t.breaks.values()){
    if(!chips)break;
    for(const patch of bay.patches){
      if(patch.face!==4)continue;
      const {field,n,bounds:b,su,sv}=patch;
      const random=rnd(bay.key*131+t.id);
      for(let j=0;j<n&&chips;j++)for(let i=0;i<n&&chips;i++)for(const axis of [0,2]){
        if(!chips)break;
        const k=j*(n+1)+i,a=field[k],c=field[k+(axis===0?1:n+1)];
        // Skip shared seams. A spall centred there could jut through the
        // wall below a neighbouring bay that has a different cut profile.
        if((axis===0?j:i)===0||(a<0)===(c<0))continue;
        const f=a/(a-c),out=a>0?1:-1;
        const x=b[0]+(i+(axis===0?f:0))/su,z=b[2]+(j+(axis===2?f:0))/sv;
        if(min(x-b[0],z-b[2],b[3]-x,b[5]-z)<.24)continue;
        const at=(s,h,d)=>axis===0?new V(x+out*d,b[4]-h,z-out*s):new V(x+out*s,b[4]-h,z+out*d);
        const r=.084+random()*.11;
        const l=at(-r,.28,-.081),q=at(r,.25,-.081),u=at(0,.02,-.081);
        const tip=at(0,.025+random()*.24,.08+random()*.12);
        facet(l,q,tip,spallColors[0]);facet(q,u,tip,aggregate);facet(u,l,tip,spallColors[2]);
        chips--;
      }
    }
  }
  for(const key of t.breaks.keys()){
    const i=key%nx,k=floor(key/nx)%nz,y=floor(key/plane)*4;
    for(const axis of [0,2])for(const out of [-1,1]){
      const u=axis===0?i:k;
      if(u-out<0||u-out>=(axis===0?nx:nz))continue;
      if(!grid[key-out*(axis===0?1:nx)])continue;
      const random=rnd((t.id+13)*379+key*41+(axis*2+out)*5);
      const x=base+(i+.5-(axis===0?out*.5:0))*stepX;
      const z=back+(k+.5-(axis===2?out*.5:0))*stepZ;
      const width=axis===0?stepZ:stepX;
      // Local axes are along the wall, up, then toward the open room.
      const at=(s,h,d)=>axis===0?new V(x+out*d,y+h,z-out*s):new V(x+out*s,y+h,z+out*d);
      const beam=(s,h,d,w,height,depth,paint,skin=null)=>{
        const p=at(s,h,d);
        batch.solid(box(p.x,p.y,p.z,axis===0?depth:w,height,axis===0?w:depth),paint,skin);
      };
      const span=width*.5-.24;
      const lip=s=>{
        const depth=.11+.135*random(),h=3.64+.13*random();
        return [at(s,3.58,-.012),at(s,h,depth*.79),at(s,3.83+.076*random(),depth),at(s,3.965,-.012)];
      };
      let a=lip(-span);
      facet(a[0],a[1],a[2],spallColors[0]);facet(a[0],a[2],a[3],spallColors[1]);
      for(let j=1;j<=5;j++){
        const b=lip(span*((j-2.5)*.4));
        for(let l=0;l<3;l++){
          facet(a[l],b[l],b[l+1],spallColors[l===1?floor(random()*4):l===0?4:3]);
          facet(a[l],b[l+1],a[l+1],spallColors[l===1?floor(random()*4):l===0?0:1]);
        }
        a=b;
      }
      facet(a[2],a[1],a[0],spallColors[4]);facet(a[3],a[2],a[0],spallColors[2]);
      // A broken tie hangs from concrete, bending down and back at the tip.
      if(random()<.73){
        const s=(random()-.5)*span*1.52;
        const ring=(u,h,d)=>[at(u-.025,h,d-.015),at(u+.025,h,d-.015),at(u,h,d+.026)];
        let edge=ring(s,3.81,.052);
        for(const tip of [ring(s+.04,3.55,.274),ring(s+.46*(random()-.5),3.29-random()*.67,.14+random()*.19)]){
          for(let j=0;j<3;j++){
            const r=(j+1)%3,paint=j?exposedIron:spallColors[4];
            facet(edge[j],tip[r],tip[j],paint);facet(edge[j],edge[r],tip[r],paint);
          }
          edge=tip;
        }
      }
      // Some light fittings survive on the wall under the exposed lintel.
      if(random()<.58){
        const s=(random()-.5)*span*.84,w=.59+random()*.68;
        beam(s,3.23,.047,w+.16,.17,.111,channel);
        beam(s,3.273,.106,w,.061,.014,random()<.58?tungsten:frost,glowLayer);
      }
      if(--budget<=0)return;
    }
  }
}
function tornEdges(batch,t) {
  const {nx,nz,grid,stepX,stepZ,base,back}=t,plane=nx*nz;
  let budget=266;
  for(const {p,y,end} of t.layers) for(let f=y;f<end;f++)for(let k=p;k<nz-p;k++)for(let i=p;i<nx-p;i++) {
    const key=f*plane+k*nx+i;
    if(grid[key])continue;
    const outerX=i===p||i===nx-p-1, outerZ=k===p||k===nz-p-1;
    const random=rnd((key+5)*41+(t.seed||29));
    const center=[base+(i+.5)*stepX,f*4+2,back+(k+.5)*stepZ],size=[stepX,4,stepZ];
    for(let axis=0;axis<3;axis++)for(let sign=-1;sign<=1;sign+=2) {
      if((axis===0&&(i+sign<0||i+sign>=nx))||(axis===2&&(k+sign<0||k+sign>=nz))) continue;
      const other=key+sign*(axis===0?1:axis===1?plane:nx);
      if(!grid[other])continue;
      const depth=axis!==0&&outerX?0:axis!==2&&outerZ?2:-1;
      if(axis===1&&sign===-1&&(depth!==-1||random()<.26)) {
        const count=depth===-1?1:4;
        for(let q=0;q<count;q++) {
          const x=center[0]+(random()-.5)*size[0],z=center[2]+(random()-.5)*size[2];
          const w=.12+random()*.72,h=w*.34;
          const at=batch.pos.length;
          batch.solid(box(x,f*4-.04,z,w,h+.07,w*.6),soot[floor(random()*soot.length)]);
          for(let a=at;a<batch.pos.length;a+=3) {
            if(batch.pos[a+1]>f*4) {
              batch.pos[a]+=w*.19;
              if(batch.pos[a+2]>z)batch.pos[a+1]-=h*.93;
            }
          }
          if(--budget<=0)return;
        }
      }
      if(depth===-1&&random()>.18)continue;
      const normal=depth<0?(axis===2?0:2):depth;
      const tangent=3-normal-axis, outside=normal===0?(i===p?-1:1):(k===p?-1:1);
      const edge=center[axis]+sign*size[axis]*.5;
      const front=depth===-1?center[normal]:center[normal]+outside*size[normal]*.5;
      const fixed=center[tangent]-size[tangent]*.5;
      const shards=depth===-1?1:3;
      for(let j=0;j<shards;j++) {
        const a=fixed+j*size[tangent]/shards;
        const span=size[tangent]/shards;
        const height=.14+random()*.48,thick=.36+random()*.96;
        const bounds=[0,0,0,0,0,0];
        bounds[tangent]=a;bounds[tangent+3]=a+span;
        bounds[axis]=edge-(sign===1?height:.12);
        bounds[axis+3]=edge+(sign===1?.12:height);
        bounds[normal]=front-(outside===1?thick:.09);
        bounds[normal+3]=front+(outside===1?.09:thick);
        const start=batch.pos.length;
        batch.solid(bounds,soot[floor(random()*soot.length)]);
        const low=random()>.5;
        for(let v=start;v<batch.pos.length;v+=3) {
          if((batch.pos[v+axis]-edge)*sign<0) {
            if((batch.pos[v+tangent]===a)===low)batch.pos[v+axis]+=height*.95*sign;
            if((batch.pos[v+normal]-front)*outside<0)batch.pos[v+axis]+=height*.35*sign;
          }
        }
        if(--budget<=0)return;
        if(depth!==-1&&random()>.42) {
          const at=a+span*random(), bend=(random()-.5)*.58;
          const len=.24+random()*.64;
          bounds[tangent]=at-.036;bounds[tangent+3]=at+.036;
          bounds[normal]=front-.045;bounds[normal+3]=front+.045;
          bounds[axis]=edge-(sign===1?len:.12);
          bounds[axis+3]=edge+(sign===1?.12:len);
          const begin=batch.pos.length;
          batch.solid(bounds,random()<.23?ember:soot[4]);
          for(let v=begin;v<batch.pos.length;v+=3)
            if((batch.pos[v+axis]-edge)*sign<0)batch.pos[v+tangent]+=bend;
          if(--budget<=0)return;
        }
      }
    }
  }
}

function distance2(b,x,y,z) {
  const dx=max(0,b[0]-x,x-b[3]),dy=max(0,b[1]-y,y-b[4]),dz=max(0,b[2]-z,z-b[5]);
  return dx*dx+dy*dy+dz*dz;
}

// Slab intersection on a radius-expanded box. Boundary contacts moving away
// or parallel must not block a launch, a wall slide or walking on a rooftop.
function cast(b,o,d,limit,r,result) {
  let lo=-Infinity,hi=Infinity,axis=0,sign=0;
  for(let i=0;i<3;i++) {
    const at=i===0?o.x:i===1?o.y:o.z, dir=i===0?d.x:i===1?d.y:d.z;
    const bottom=b[i]-r,top=b[i+3]+r;
    if(Math.abs(dir)<1e-9) {
      if(at<bottom||at>top||(r>0&&(at<=bottom+1e-6||at>=top-1e-6)))return false;
    } else {
      const start=((dir>0?bottom:top)-at)/dir;
      const end=((dir>0?top:bottom)-at)/dir;
      if(start>lo){lo=start;axis=i;sign=dir>0?-1:1}
      hi=min(hi,end);
      if(hi<lo||hi<1e-6||lo>limit)return false;
    }
  }
  if(result) {
    result.t=max(0,lo);result.axis=axis;result.sign=sign;
  }
  return true;
}

function rubble(scene,traces) {
  const gritFX=splinters(scene);
  const random=rnd(587), spin=()=>random()*2-1, dummy=new THREE.Object3D();
  // Each cross section has a different broken edge. Top, bottom and side
  // triangles have their own normals, catching the sun as a panel tumbles.
  function shard(profile) {
    const n=profile.length,vertices=[];
    const top=profile.map(([x,z])=>[x,.5+spin()*.11,z]);
    const base=profile.map(([x,z])=>[x*(.79+random()*.16),-.47+spin()*.08,z*(.76+random()*.29)]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      if(i>0&&i<n-1)vertices.push(...top[0],...top[j],...top[i],...base[0],...base[i],...base[j]);
      vertices.push(...top[i],...top[j],...base[j],...base[j],...base[i],...top[i]);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.userData.base=base;
    geometry.computeVertexNormals();
    return geometry;
  }
  const profiles=[
    [[-.45,-.24],[-.29,-.45],[.49,-.13],[.36,.18],[-.32,.53]],
    [[-.58,-.34],[.32,-.52],[.51,-.22],[.42,.51],[-.03,.47],[-.57,.14]],
    [[-.54,-.27],[.18,-.46],[.58,.36],[-.16,.5]],
    [[-.53,-.42],[.53,-.2],[.02,.52]],
    [[-.52,-.13],[-.38,-.48],[.24,-.39],[.49,-.23],[.41,.03],[.52,.41],[-.11,.48],[-.35,.31]]
  ];
  const ownsConcrete=!scene.userData.concreteMap;
  const pools=profiles.map((profile,k)=>{
    const maxCount=[340,113,116,384,400][k];
    const mat=k===3?new THREE.MeshStandardMaterial({roughness:.085,metalness:.78,envMapIntensity:1.75}):new THREE.MeshLambertMaterial();
    if(k===4){
      mat.vertexColors=true;
      mat.map=scene.userData.concreteMap??(scene.userData.concreteMap=castConcrete(rnd(1128)));
    }
    const mesh=new THREE.InstancedMesh(k===4?slab(rnd(9663)):shard(profile),mat,maxCount);
    // Keep the vertex program stable on the first hit (instanceColor).
    mesh.setColorAt(0,grey);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;
    mesh.count=0;mesh.receiveShadow=k!==3;
    if(k===4){mesh.name='Fallen cornices';mesh.castShadow=true}
    scene.add(mesh);
    return {mesh,maxCount,live:[],cursor:0,k};
  });
  const remains=remnants(scene,pools[4].mesh.material,rnd);
  const panel=new THREE.InstancedMesh(curtainWall(),pools[4].mesh.material,96);
  panel.name='Torn curtain walls';
  panel.setColorAt(0,grey);panel.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  panel.count=0;panel.castShadow=panel.receiveShadow=true;panel.frustumCulled=false;
  scene.add(panel);
  pools.push({mesh:panel,maxCount:96,live:[],cursor:0,k:5});
  const slabPaint=[0xe9ddd2,0x92725e,0xb6b6b3,0x726963,0x8c9398,0xe8e5de,0x645852,0xbab5a8].map(c=>new THREE.Color(c));
  const grit=[0xd2c4a9,0x876855,0xa39d90,0x413e3d,0x6d6b68,0xaaa79c,0x403d38].map(c=>new THREE.Color(c));
  const glassTones=[0xafdaff,0xd7e9ef,0x7d9bac,0xd7eef9].map(c=>new THREE.Color(c));
  let splashWait=0;
  function splash(p,width) {
    if(width<.72||splashWait>0)return;
    splashWait=.29;
    scene.userData.onChipSplash?.(p,clamp(.19+width*.071,.22,.71));
  }
  function throwPiece(k,p,r,dir) {
    const pool=pools[k],id=pool.live.length<pool.maxCount?pool.live.length:pool.cursor++%pool.maxCount;
    const a=pool.live[id]||(pool.live[id]={p:new V(),v:new V(),s:new V(),rot:new V()});
    const size=k===3?.09+random()**2*.65:k===0?.085+random()**3*.35:.65+random()**1.5*min(2.4,r*.39);
    a.p.set(spin(),spin(),spin()).multiplyScalar(min(3,r*.48)).add(p);
    a.v.set(spin(),spin()*.8+.36,spin()).multiplyScalar(5+13*random());
    if(dir){
      a.p.addScaledVector(dir,-.48);
      a.v.addScaledVector(dir,-4-10*random());
    }
    a.s.set(size,k===3?.016:size*(.12+random()*.28),size*(.37+random()*.57));
    a.life=3.4+3.8*random();a.age=0;a.rest=a.wet=false;
    a.rot.set(spin(),spin(),spin()).multiplyScalar(12/(.51+size));
    for(let i=0;i<3;i++)gritFX.emit(a.p,a.v,k===3);
    const colors=k===3?glassTones:grit;
    pool.mesh.setColorAt(id,colors[floor(random()*colors.length)]);
    pool.mesh.instanceColor.needsUpdate=true;
  }
  function scatter(p,r,dir,count=24) {
    for(let i=0;i<count;i++)throwPiece(i%8===0&&r>2?1+floor(random()*2):i%2===0?0:3,p,r,dir);
  }
  function spall(t,y,direction) {
    const n=clamp(ceil((t.w+t.d)/2.1),14,49);
    const p=new V(),v=new V();
    for(let i=0;i<n;i++){
      const along=random()<.5, sign=spin()>.0?1:-1;
      p.set(t.x+(along?sign:spin())*t.w*.51,max(1.5,y+spin()*2),t.z+(along?spin():sign)*t.d*.51);
      v.set(along?-sign*1.9:spin()*.49,-.41,along?spin()*.49:-sign*1.9).addScaledVector(direction,-.62);
      throwPiece(1+i%2,p,6.6,v);
      throwPiece(3,p,3,v);throwPiece(0,p,4,v);
    }
  }
  // The bounded ring shares one mesh. Only awake slabs integrate motion.
  // Check the column at the end of the horizontal step, starting above the
  // vertical step so a large fall cannot skip a surviving four-metre floor.
  const ground=p=>scene.userData.ground?.(p.x,p.z)??0;
  function bedPlane({t,p}){
    const i=floor((p.x-t.base)/t.stepX),k=floor((p.z-t.back)/t.stepZ);
    if(i>=0&&k>=0&&i<t.nx&&k<t.nz){
      for(let f=min(t.floors,floor(p.y/4))-1;f>=0;f--)if(t.grid[(f*t.nz+k)*t.nx+i])return 4*f+4;
    }
    return ground(p);
  }
  function recheck(t) {
    for(let i=4;i<=5;i++)for(const a of pools[i].live)if(a.t===t&&a.rest&&bedPlane(a)<a.floor-.001)a.rest=false;
  }
  function disturb(point,radius,dir,pulse) {
    let touched=remains.disturb(point,radius,pulse);
    for(const {live,k,mesh} of pools){
      if(!mesh.count||(pulse&&k<4))continue;
      for(const a of live) {
        if(a.wet)continue;
        if(k<4&&(!a.age||a.age>=a.life))continue;
        if(pulse&&(a.t.id!==pulse.id||Math.abs(a.p.y-point.y)>3.8))continue;
        const reach=radius+a.s.x*.4;
        const d2=a.p.distanceToSquared(point);
        if(d2>=reach*reach)continue;
        const force=min(15,4+radius)*(1-Math.sqrt(d2)/reach)**.65/(.8+a.s.x*.09);
        const angle=Math.atan2(a.p.x-point.x,a.p.z-point.z)+spin()*.41;
        a.v.x+=force*(Math.sin(angle)+.23*(dir?.x??0));
        a.v.z+=force*(Math.cos(angle)+.23*(dir?.z??0));
        a.v.y=max(a.v.y,force*(.69+.38*random()));
        a.v.clampLength(0,20);
        a.rest=false;
        if(k>=4){
          a.spin=clamp(a.spin+spin()*force*.52,-7,7);
          touched=true;
        }
      }
    }
    return touched;
  }
  function bedding(contact,span,t,count,impactDir=null,face=-1) {
    const glazed=face>=0;
    const pool=pools[glazed?5:4],mesh=pool.mesh;
    const s=min(1.3,span/28);
    for(let i=0;i<count;i++){
      const id=pool.live.length<pool.maxCount?pool.live.length:pool.cursor++%pool.maxCount;
      const a=pool.live[id]||(pool.live[id]={p:new V(),s:new V(),rot:new V(),v:new V()});
      const w=(1.87+random()**1.21*4.83)*s;
      const x=spin(),z=spin();
      a.p.copy(contact);
      a.p.x+=x*(impactDir?s:t.w*.28);a.p.z+=z*(impactDir?s:t.d*.28);
      a.p.y+=impactDir?spin()*s:1.55+random();
      a.v.set(x*4,random()*4-2,z*4);
      if(impactDir)a.v.multiplyScalar(2).addScaledVector(impactDir,-3.5);
      a.t=t;a.rest=a.wet=a.stamped=false;a.seed=(id+1)*127+t.id;
      const beam=i%4===0;
      a.s.set(w,(.32+random()*.91)*s,w*(beam?.098+random()*.13:.35+random()*.53));
      a.rot.set(spin()*.37,spin()*3.14,spin()*.23);
      a.spin=spin()*4;
      if(glazed){
        const axis=face<2,sign=face%2?-1:1;
        a.p.copy(contact);
        a.v.set(axis?sign*5:spin()*2,-1-random()*3,axis?spin()*2:sign*5);
        a.s.set((axis?t.stepZ:t.stepX)*(.71+random()*.35),.47,.66+random()*3.33);
        a.rot.set(spin()*.48,(axis?Math.PI*.5:0)+spin()*.28,spin()*.21);
        a.spin=spin()*1.47;
      }
      // The lowest corner sets the landing height. Yaw is applied last
      // so spinning around the up axis cannot change the measured height.
      dummy.rotation.set(a.rot.x,0,a.rot.z,'YXZ');
      dummy.scale.copy(a.s);dummy.updateMatrix();
      const m=dummy.matrix.elements;
      a.clearance=0;
      for(const [x,y,z] of mesh.geometry.userData.base)a.clearance=max(a.clearance,-(m[1]*x+m[5]*y+m[9]*z));
      a.clearance=min(.92,a.clearance*.96);
      mesh.setColorAt(id,slabPaint[floor(random()*slabPaint.length)]);
    }
    mesh.instanceColor.needsUpdate=true;
    mesh.count=pool.live.length;
  }
  function moveSlab(a,dt) {
    const {p,v,rot,clearance}=a;
    if(a.wet){
      // Dense masonry keeps rotating after splashdown. Drag damps the
      // horizontal momentum while the vertical speed approaches 4 m/s.
      const decay=Math.exp(-3.7*dt),travel=(1-decay)/3.7;
      p.addScaledVector(v,travel);p.y-=4*(dt-travel);
      v.multiplyScalar(decay);v.y-=4*(1-decay);
      rot.y+=a.spin*travel;a.spin*=decay;
      if(p.y< -6-a.s.x){a.rest=true;dummy.matrix.makeScale(0,0,0);return}
      dummy.position.copy(p);dummy.scale.copy(a.s);
      dummy.rotation.set(rot.x,rot.y,rot.z,'YXZ');dummy.updateMatrix();
      return;
    }
    p.x+=dt*v.x;p.z+=dt*v.z;
    a.floor=bedPlane(a);
    p.y+=(v.y-19*dt)*dt;
    v.y-=38*dt;
    rot.y+=a.spin*dt;
    if((scene.userData.ground?.isWater?.(p.x,p.z)??(a.floor<=-4.9))&&a.floor<=(scene.userData.flood?.level??-4.9)+.1&&p.y<=a.floor+clearance){
      a.wet=true;
      splash(p,a.s.x);
      v.y=clamp(v.y,-13,-2.5);
    }else if(p.y<=a.floor+clearance){
      p.y=a.floor+clearance;
      if(!a.stamped&&a.floor<=0&&v.y< -4.5&&a.s.x>2.65){
        a.stamped=true;
        traces.strike(p,v.x,v.z,clamp(a.s.x*.81,1.8,5.1),.84);
      }
      if(v.y<-6){
        v.y=min(-.21*v.y,4.5);v.x*=.52;v.z*=.52;a.spin*=-.42;
      }else if(v.y<=0){
        a.rest=true;a.since=clock;v.set(0,0,0);a.spin=0;
      }
    }
    const tip=clamp((p.y-a.floor-clearance)*.68,0,1),c=Math.cos(rot.y),s=Math.sin(rot.y);
    let pitch=rot.x+tip*s,roll=rot.z+tip*c*.65;
    if(a.floor<0&&!(scene.userData.ground?.isWater?.(p.x,p.z)??(a.floor<=-4.9))&&tip<1) {
      // Fit a short tangent along each local axis as the slab comes to
      // rest on the sloping crater wall. No extra queries while sleeping.
      const h=scene.userData.ground;
      pitch-=(1-tip)*clamp((h(p.x+s,p.z+c)-h(p.x-s,p.z-c))*.5,-.5,.5);
      roll+=(1-tip)*clamp((h(p.x+c,p.z-s)-h(p.x-c,p.z+s))*.5,-.5,.5);
    }
    dummy.position.copy(p);dummy.scale.copy(a.s);
    dummy.rotation.set(pitch,rot.y,roll,'YXZ');
    dummy.updateMatrix();
    if(a.rest){a.landedX=pitch;a.landedZ=roll}
  }
  // Swap the final live slot into the hole. This removes old debris from the
  // draw call and the physics sweep without reallocating instance buffers.
  function retire(mesh,live,i){
    const last=live.pop();
    if(i===live.length)return;
    live[i]=last;
    mesh.instanceMatrix.copyAt(i,mesh.instanceMatrix,live.length);
    mesh.instanceColor.copyAt(i,mesh.instanceColor,live.length);
    mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
  }
  let clock=0,shadowAt=0;
  function update(dt) {
    clock+=dt;
    gritFX.update(dt);
    splashWait=max(0,splashWait-dt);
    let slabsMoved=false,decay=remains.update(dt);
    for(const pool of pools) {
      const {mesh,live,k}=pool;
      let changed=false;
      for(let i=live.length-1;i>=0;i--) {
        const e=live[i];
        if(e.rest&&!e.wet&&scene.userData.flood?.level>0&&scene.userData.ground?.isWater?.(e.p.x,e.p.z)){
          e.wet=true;e.rest=false;e.v.y=-1
        }
        if(k>=4){
          if(e.rest){
            const s=rubbleScale(clock-e.since,e.seed);
            if(s===1)continue;
            decay=true;
            if(s===0){retire(mesh,live,i);continue}
            dummy.position.copy(e.p);dummy.position.y=e.floor+e.clearance*s;
            dummy.rotation.set(e.landedX,e.rot.y,e.landedZ,'YXZ');
            dummy.scale.copy(e.s).multiplyScalar(s);
            dummy.updateMatrix();instance(mesh,i,dummy.matrix);changed=true;
            continue;
          }
          moveSlab(e,dt);
          if(e.wet&&e.rest){retire(mesh,live,i);slabsMoved=true;continue}
          instance(mesh,i,dummy.matrix);changed=slabsMoved=true;
          continue;
        }
        e.age+=dt;
        if(e.age>=e.life){retire(mesh,live,i);continue}
        if(!e.rest) {
          e.v.y-=(e.wet?15:22)*dt;
          if(k===3||e.wet)e.v.multiplyScalar(Math.exp(-dt*(e.wet?4:.76)));
          e.p.addScaledVector(e.v,dt);
          const level=e.p.y<1?ground(e.p):0,plane=e.s.y*.51+level;
          if(e.wet||(scene.userData.ground?.isWater?.(e.p.x,e.p.z)??(level<=-4.9))&&e.p.y<plane){
            if(!e.wet){splash(e.p,e.s.x);e.v.y=max(e.v.y,-9);e.wet=true}
            if(e.p.y< -6-e.s.x)e.age=e.life;
          }else if(e.p.y<plane) {
            e.p.y=plane;
            e.v.y*=-.24;e.v.x*=.48;e.v.z*=.48;
            if(e.v.y<1.1)e.rest=true;
          }
        }else if(e.life-e.age>.85)continue;
        dummy.position.copy(e.p);dummy.scale.copy(e.s).multiplyScalar(clamp((e.life-e.age)/.85,0,1));
        dummy.rotation.set(e.rest?0:e.age*e.rot.x,e.rest?i:e.age*e.rot.y,e.rest?0:e.age*e.rot.z,'XYZ');
        dummy.updateMatrix();instance(mesh,i,dummy.matrix);changed=true;
      }
      if(changed)mesh.instanceMatrix.needsUpdate=true;
      mesh.count=live.length;
    }
    if(decay&&clock>=shadowAt){shadowAt=clock+.12;slabsMoved=true}
    return slabsMoved;
  }
  return {scatter,spall,bedding,recheck,disturb,update,spread:remains.spread,
    reset(){gritFX.reset();remains.reset();clock=shadowAt=splashWait=0;for(const pool of pools){pool.cursor=0;pool.live.length=0;pool.mesh.count=0}},
    dispose(){
      gritFX.dispose();remains.dispose();
      if(ownsConcrete){pools[4].mesh.material.map.dispose();delete scene.userData.concreteMap}
      for(const {mesh,k} of pools){
        scene.remove(mesh);mesh.geometry.dispose();
        if(k!==5)mesh.material.dispose();
        mesh.dispose();
      }
    }};
}

// Preserve the original shop and window triangles in their compact GPU
// format. Copy their contiguous runs only once instead of expanding thousands
// of normals and colours into JS arrays on the frame the foundation fails.
function fallingMesh(batch,rows,geometry,start,mat){
  const attributes=geometry.attributes;
  let length=batch.pos.length,indices=batch.idx.length;
  for(const row of rows)for(const run of row.trim){
    indices+=run.end-run.start;
    length+=run.last-run.first;
  }
  const pos=new Float32Array(length),uv=new Float32Array(length);
  const normal=new Int8Array(length),tint=new Uint8Array(length);
  const index=length/3>=65535?new Uint32Array(indices):new Uint16Array(indices);
  pos.set(batch.pos);uv.set(batch.uv);
  for(let i=0;i<batch.pos.length;i++){
    normal[i]=Math.round(batch.norm[i]*127);
    tint[i]=Math.round(batch.tint[i]*255);
  }
  let at=batch.pos.length,idx=0;
  for(let i=0;i<rows.length;i++){
    const row=rows[i],limit=rows[i+1]?.start??batch.idx.length;
    const begin=row.start;
    row.start=idx;
    for(let k=begin;k<limit;k++)index[idx++]=batch.idx[k];
    for(const run of row.trim){
      const {first,last}=run,offset=(at-first)/3;
      pos.set(attributes.position.array.subarray(first,last),at);
      uv.set(attributes.skinUVW.array.subarray(first,last),at);
      normal.set(attributes.normal.array.subarray(first,last),at);
      tint.set(attributes.color.array.subarray(first,last),at);
      for(let j=run.start;j<run.end;j++)index[idx++]=geometry.index.array[j]+offset;
      at+=last-first;
    }
  }
  for(let i=0;i<length;i+=3){
    pos[i]-=start.x;pos[i+1]-=start.y;pos[i+2]-=start.z;
  }
  const output=new THREE.BufferGeometry();
  output.setAttribute('position',new THREE.BufferAttribute(pos,3));
  output.setAttribute('normal',new THREE.BufferAttribute(normal,3,true));
  output.setAttribute('color',new THREE.BufferAttribute(tint,3,true));
  output.setAttribute('skinUVW',new THREE.BufferAttribute(uv,3));
  output.setIndex(new THREE.BufferAttribute(index,1));
  const mesh=new THREE.Mesh(output,mat);
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

// Roof machinery is carried by different sides of its base. Four heavy
// quadrants can peel apart, land independently and shed lighter louvers.
function splitPlant(roof){
  if(!roof.length)return [];
  // A distant fan or antenna would hold its entire plant aloft.
  const auxiliary=roof.filter(o=>o.kind==='vent'||o.kind==='spire'||o.kind==='cistern').map(o=>[o]);
  roof=roof.filter(o=>o.kind!=='vent'&&o.kind!=='spire'&&o.kind!=='cistern');
  const plant=roof.find(o=>o.kind==='plant');
  if(!plant)return roof.length?[roof,...auxiliary]:auxiliary;
  const b=plant.b,w=b[3]-b[0],d=b[5]-b[2];
  if(w<6||d<6)return [roof,...auxiliary];
  const x=b[0]+w*.44,z=b[2]+d*.56;
  const groups=[];
  for(let i=0;i<4;i++){
    const x0=i&1?x:b[0],x1=i&1?b[3]:x;
    const z0=i&2?z:b[2],z1=i&2?b[5]:z;
    groups.push([{...plant,sector:i,b:[x0,b[1],z0,x1,b[4],z1]}]);
  }
  for(const piece of roof)if(piece!==plant){
    const c=piece.b;
    const index=((c[0]+c[3])*.5>x?1:0)+((c[2]+c[5])*.5>z?2:0);
    groups[index].push(piece);
  }
  return groups.concat(auxiliary);
}

export function createBuildings(scene,lots) {
  const traces=impactTraces(scene),stats={area:0,collapses:0};
  const hardware=salvage29(scene,(x,z)=>scene.userData.ground?.(x,z)??0)
  function detach(t,p){
    const batch=new Batch(),b=p.b
    draw(batch,{...t,shapes:[{...p,gone:false}]},[],true)
    const mesh=batch.mesh(mat)
    mesh.name=p.kind
    const center=new V((b[0]+b[3])*.5,(b[1]+b[4])*.5,(b[2]+b[5])*.5)
    hardware.split(mesh,center,()=>true,point=>{
      let shelf=-Infinity
      for(const fixture of t.shapes){
        if(fixture.gone)continue
        const a=fixture.b
        if(a[4]<=b[1]+.01&&point.x>=a[0]&&point.x<=a[3]&&point.z>=a[2]&&point.z<=a[5])
          shelf=max(shelf,a[4])
      }
      if(Number.isFinite(shelf))return shelf
      const i=floor((point.x-t.base)/t.stepX),k=floor((point.z-t.back)/t.stepZ)
      if(t.grid&&i>=0&&i<t.nx&&k>=0&&k<t.nz){
        const plane=t.nx*t.nz
        for(let f=t.floors-1;f>=0;f--)if(t.grid[f*plane+k*t.nx+i])return (f+1)*4
      }
      return scene.userData.ground?.(point.x,point.z)??0
    },7,false)
    mesh.geometry.dispose()
  }
  const towers=lots.map(design), field=skylineMap(towers), mat=architectureMaterial(scene,field), dust=rubble(scene,traces);
  const salvage=createSalvage(scene,Batch,mat,rnd);
  const borough=neighborhood(scene,towers);
  const buckets=new Map(), chunks=[], changed=new Set(), falling=[],detailing=new Map();
  for(const t of towers) {
    const key=isDeck(t)?'tower':t.astoria?'astoria:'+t.id:t.hotel?'hotel':t.nearby<209?'street:'+floor(t.x/86)+':'+floor(t.z/86):floor(t.x/256)+':'+floor(t.z/256);
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(t);
  }
  for(const group of buckets.values()) {
    const batch=new Batch();
    for(const t of group) {
      t.start=batch.idx.length;draw(batch,t);t.stop=batch.idx.length;
      frontage(batch,t);t.end=batch.idx.length;
    }
    const mesh=batch.mesh(mat,true);
    mesh.geometry.index.setUsage(THREE.DynamicDrawUsage);
    for(const t of group)t.chunk=mesh;
    if(isDeck(group[0]))towerLOD(mesh,group[0]);
    if(group[0].astoria)astoriaLOD(mesh,group[0]);
    scene.add(mesh);chunks.push(mesh);
  }
  // A 32 m arc used to test every city block once per interpolated ray.
  // Bake overlapping neighbourhoods after frontage() has expanded the
  // bounds. Keep insertion order so shared walls resolve exactly as before.
  // Detached and moving parts are tested separately below.
  const cells=new Map(),empty=[],span=48,pad=40;
  function cell(x,z){return Math.floor(x/span)*65536+Math.floor(z/span)}
  for(const t of towers){
    const b=t.bounds;
    for(let x=floor((b[0]-pad)/span);x<=floor((b[3]+pad)/span);x++)
    for(let z=floor((b[2]-pad)/span);z<=floor((b[5]+pad)/span);z++){
      const key=x*65536+z;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(t);
    }
  }
  function nearby(o,reach){
    return reach<=pad?(cells.get(cell(o.x,o.z))??empty):towers;
  }
  function remove(mesh) {if(mesh){scene.remove(mesh);mesh.geometry.dispose()}}
  // Keep the previous draw intact until all the clipped panes and
  // matching trim masks of this lot can be committed together.
  const surfaces=new Map();
  function stageSurface(t,continuous,pristine){
    detailing.delete(t);
    t.blocks=pack(t,t.grid);
    if(pristine)t.chunk.geometry.index.array.set(t.saved,t.start);
    surfaces.set(t,{cursor:t.breaks.values(),continuous});
  }
  function redraw(t,wide,continuous=false,packed=false) {
    const prepared=surfaces.delete(t);
    if(prepared){
      const ix=t.chunk.geometry.index;
      const end=t.staticRoof?t.roofStart:t.stop;
      ix.array.fill(0,t.start,end);
      ix.addUpdateRange(t.start,end-t.start);ix.needsUpdate=true;
    }
    const staged=wide||prepared||detailing.has(t);
    detailing.delete(t);
    field.mark(t);
    borough.prune?.(t);
    if(!packed)t.blocks=pack(t,t.grid);
    if(t.staticRoof&&isDeck(t)&&t.blocks.length){
      // A ship scraping the tower base should not regenerate the entire
      // launch tunnel. Mask only the original indices of detached fixtures.
      const ix=t.chunk.geometry.index;
      for(let i=0;i<t.shapes.length;i++){
        const p=t.shapes[i];
        if(!p.gone||p.masked)continue;
        const begin=p.roofIndex,end=t.shapes[i+1]?.roofIndex??t.stop;
        p.masked=true;
        if(end<=begin)continue;
        ix.array.fill(0,begin,end);
        ix.addUpdateRange(begin,end-begin);ix.needsUpdate=true;
      }
    }else if(t.staticRoof&&(!t.blocks.length||t.shapes.some(p=>p.gone))){
      const ix=t.chunk.geometry.index;
      ix.array.fill(0,t.roofStart,t.stop);
      ix.addUpdateRange(t.roofStart,t.stop-t.roofStart);ix.needsUpdate=true;
      t.staticRoof=false;
    }
    remove(t.mesh);t.mesh=null;
    const prevShell=t.shell;t.shell=null;
    if(t.blocks.length) {
      // Build the surface first. Its clipped floor fields also locate the
      // cosmetic aggregate packed with the surviving structure below.
      // Beam strikes update the cut faces and collision patches immediately.
      // Let the beam move on before baking cracks and bevels.
      const queue=continuous||staged&&t.breaks?.size>8?[]:null;
      t.shell=buildShell(t,Batch,mat,queue,prevShell);
      if(queue?.length)detailing.set(t,{queue,wait:true,delay:continuous?.17:0});
      const batch=new Batch();draw(batch,t,t.blocks,!t.staticRoof);
      if(!queue?.length){tornEdges(batch,t);exposedFloors(batch,t)}
      t.mesh=batch.mesh(mat);
      t.mesh.name='Damaged structure '+t.id;
      scene.add(t.mesh);
      if(t.shell&&t.shell!==prevShell)scene.add(t.shell);
    }
    if(t.shell!==prevShell)remove(prevShell);
    const ix=t.chunk.geometry.index;
    for(const run of t.sections)if(!t.grid[run.key]){
      // An untouched face keeps all source indices. During a sweep the cut
      // shell owns only the rim. Replace its mask in the same frame as the
      // new shell, including when a collapse has removed the entire bay.
      const bay=t.shell&&t.breaks.get(run.key);
      const patch=bay?.patches.find(p=>p.face===run.face);
      const mask=patch?.whole?null:patch?.masks?.get(run)??false;
      if(mask===run.mask)continue;
      run.mask=mask;
      if(mask===false)ix.array.fill(0,run.start,run.end);
      else ix.array.set(mask??t.saved.subarray(run.start-t.start,run.end-t.start),run.start);
      ix.addUpdateRange(run.start,run.end-run.start);ix.needsUpdate=true;
    }
  }
  function refine(dt){
    if(!detailing.size)return false;
    for(const job of detailing.values())job.delay-=dt;
    for(const [t,job] of detailing){
      if(job.delay>0)continue;
      if(job.wait){job.wait=false;continue}
      if(job.queue.length){
        refineShell(t,Batch,job.queue);
        return false;
      }
      // The final swap reuses every baked bay. A fresh hit drops the old
      // job in redraw and keeps any already-complete, untouched cells.
      detailing.delete(t);
      redraw(t,false,false,true);
      return true;
    }
    return false;
  }
  // For a wide first hit the neighbour's cut shell and the full falling
  // facade can both cost a frame. Keep the intact exterior during the
  // initial pressure pulse. Queries already use the surviving grid plus
  // the stationary, detached upper outline. Commit before the next hit.
  const pending=new Map();
  function queueDrop(t,loose,count,point,roof,pristine){
    // A follow-up pulse can detach an already perforated facade. Its
    // current trim must remain masked, including during preparation.
    if(pristine)t.chunk.geometry.index.array.set(t.saved,t.start);
    surfaces.delete(t);
    detailing.delete(t);
    t.blocks=pack(t,t.grid);
    const top=pack(t,loose).concat(roof);
    for(const run of t.sections)if(run.b&&loose[run.key])top.push({b:run.b});
    const cursor=t.blocks.length&&t.breaks?.size>8?t.breaks.values():null;
    pending.set(t,{loose,count,point:point.clone(),roof,top,age:0,cursor,started:false});
  }
  function startDrop(t,until=Infinity){
    const job=pending.get(t);
    if(!job)return;
    if(job.cursor){
      if(!prepareShell(t,Batch,job.cursor,until))return false;
      job.cursor=null;
    }
    job.build??=assemble(t,job.loose,job.count,job.point,job.roof);
    if(!advanceDrop(job.build,until))return false;
    pending.delete(t);
    const ix=t.chunk.geometry.index;
    t.staticRoof=false;
    ix.array.fill(0,t.start,t.stop);
    ix.addUpdateRange(t.start,t.stop-t.start);ix.needsUpdate=true;
    falling.at(-1).age=min(.085,job.age);
    redraw(t,true,false,true);
    return true;
  }
  function supportingLevel(t,feet) {
    const plane=t.nx*t.nz;
    let target=0;
    for(const i of feet)for(let j=i-plane;j>=0;j-=plane)if(t.grid[j]){
      target=max(target,4*(1+floor(j/plane)));break;
    }
    return target;
  }
  function lostSupport(t) {
    dust.recheck(t);salvage.recheck(t);
    for(const a of falling)if(a.t===t&&a.target>0){
      const height=supportingLevel(t,a.feet);
      if(height>=a.target)continue;
      a.target=height;
      // A lower support changes the measured contact, never the pose.
    }
  }
  function advanceDrop(build,until){
    do{
      if(build.next().done)return true;
    }while(performance.now()<until);
    return false;
  }
  function collapse(t,loose,count,impact,roof) {
    advanceDrop(assemble(t,loose,count,impact,roof),Infinity);
  }
  // Never draw a half-built tower. All its branches enter the scene
  // together, with the original panels still in place up to that frame.
  function* assemble(t,loose,count,impact,roof) {
    // Find the envelope directly. Only the final wings need packed
    // collision shapes, so avoid building a temporary whole tower.
    const bounds=new THREE.Box3(),probe=new V();
    for(let i=0;i<loose.length;i++)if(loose[i]){
      probe.set(t.base+(i%t.nx)*t.stepX,4*floor(i/(t.nx*t.nz)),t.back+(floor(i/t.nx)%t.nz)*t.stepZ);
      bounds.expandByPoint(probe);
    }
    bounds.max.add(probe.set(t.stepX,4,t.stepZ));
    const middle=bounds.getCenter(new V()),width=bounds.getSize(new V());
    const base=bounds.min.y,top=bounds.max.y,plane=t.nx*t.nz;
    // Fall to the first surviving floor underneath this cluster. No distant
    // roof or unrelated neighbour can catch an unsupported corner.
    const feet=[];
    for(let i=base/4*plane;i<(base/4+1)*plane;i++)if(loose[i])feet.push(i);
    const target=supportingLevel(t,feet);
    // The bottom of a progressive fracture can be a single thin surviving
    // strip. Its upper floors still scatter glass across the whole site.
    const footprint=[];
    for(let i=0;i<plane;i++)for(let j=i+base/4*plane;j<loose.length;j+=plane)if(loose[j]){
      footprint.push(j);break;
    }
    // A few disconnected corner bays may be much lower than the next
    // supported slab. They chip away locally, without bending the crown.
    let bearing=base;
    for(let f=base/4;f<top/4;f++){
      let weight=0;
      for(let n=f*plane;n<(f+1)*plane;n++)weight+=loose[n];
      if(weight>=footprint.length*.41){bearing=4*f;break}
    }
    const random=rnd(count+t.id*911+base), parts=[];
    const height=top-base;
    // Load shifts towards the damaged side first. Entire upper storeys tilt
    // together around the fracture line before splitting off independently.
    const heading=Math.atan2(impact.x-middle.x,impact.z-middle.z)+(random()>.5?.47:-.47);
    const towards=new V(Math.sin(heading),0,Math.cos(heading));
    const hinge=new V(towards.z,0,-towards.x);
    const lean=min(.146,10.5/height,5.1/max(width.x,width.z))*(.91+.14*random());
    const {owners,groups}=rupturePlan(t,loose,base,top,count,towards);
    const machines=splitPlant(roof);
    for(let k=0;k<machines.length;k++)groups.push({equipment:true,load:machines[k],sector:k,split:machines.length>1});
    for(const group of groups) {
      const equipment=!!group.equipment;
      const pieces=equipment?group.load:pack(t,group.cells);
      const area=new THREE.Box3();
      for(const {b} of pieces){
        area.expandByPoint(new V(b[0],b[1],b[2]));
        area.expandByPoint(new V(b[3],b[4],b[5]));
      }
      const low=area.min.y,high=area.max.y;
      const batch=new Batch();
      // Move the existing window, sign and cornice geometry with its storey.
      // Original facade indices are still intact at this point.
      function pullTrim(key,row){
        const runs=t.trimByBay.get(key);
        if(!runs)return;
        for(const run of runs){
          row.trim.push(run);
          if(run.b)pieces.push({b:run.b.slice()});
        }
      }
      const rows=equipment?null:floorBreaks(batch,t,group,owners,pullTrim);
      if(equipment)draw(batch,{...t,shapes:pieces},[],true);
      const start=area.getCenter(new V()).setY(low);
      const mesh=equipment?batch.mesh(mat):fallingMesh(batch,rows,t.chunk.geometry,start,mat);
      mesh.name=(equipment?'Rooftop load ':'Falling masonry ')+t.id;
      if(equipment)mesh.geometry.translate(-start.x,-start.y,-start.z);
      mesh.position.copy(start);
      for(const piece of pieces){
        const b=piece.b;
        b[0]-=start.x;b[3]-=start.x;b[1]-=low;b[4]-=low;b[2]-=start.z;b[5]-=start.z;
        piece.foot=b[1];piece.cap=b[4];
      }
      const radial=start.clone().sub(middle).setY(0);
      const reach=radial.dot(towards);
      const side=equipment?(group.sector&1?.85:-.7):group.branch===1?1:group.branch===2?.2:-1;
      const outward=radial.normalize().multiplyScalar(group.split?(equipment?3.7+random()*4:7.2+random()*8):0);
      // A shared rigid initial motion followed by torsion at separated seams.
      // Keep pressure on the lower shell, with rooftop equipment leaving last.
      const lag=equipment?.17+.032*group.sector:group.lift*.032+.037*group.branch;
      parts.push({pieces,mesh,start,inv:new THREE.Quaternion(),twist:new THREE.Euler(),
        velocity:new V(),offset:new V(),rows,lost:0,
        lag,reach,equipment,side,height:high-low,
        dx:outward.x+random()*2-1,dz:outward.z+random()*2-1,
        tip:(equipment?.58:.24+random()*.28)*side,yaw:random()*.61-.305,
        released:false,shed:false});
      yield;
    }
    for(const part of parts)scene.add(part.mesh);
    const span=max(width.x,width.z);
    if(count>15)dust.spall(t,base+1,towards);
    scene.userData.onCollapse?.(new V(middle.x,base+.6,middle.z),span,'release');
    falling.push({t,parts,target,feet,footprint,middle,span,count,age:0,hinge,towards,base,lean,bearing,frames:0});
    if(falling.length>12)finish(0);
  }
  // Independent rigid spans use the same collision, impulse and reset
  // paths as a falling floor. Start the far sections a beat later.
  function dropSpans(t,spans) {
    if(!spans.length)return 0;
    let lost=0;
    for(let i=0;i<spans.length;){
      const rows=[spans[i++]];
      const size=[3,5,2,4,3][Math.floor(rows[0].z/4.5)%5];
      while(rows.length<size&&i<spans.length&&rows.at(-1).z-spans[i].z===runway.spacing)rows.push(spans[i++]);
      const pieces=rows.flatMap(row=>row.pieces),span=rows.length*runway.spacing;
      lost+=pieces.length;
      const middle=new V(runway.x,runway.top,rows.at(-1).z+span*.5);
      const target=middle.z<72?-5.1:0,lag=(i-rows.length)*.018;
      const batch=new Batch();
      draw(batch,{...t,shapes:pieces},[],true);
      const mesh=batch.mesh(mat);
      mesh.name='Falling launch span '+t.id;
      mesh.geometry.translate(-middle.x,-middle.y,-middle.z);
      mesh.position.copy(middle);
      scene.add(mesh);
      for(const p of pieces){
        if(p.trusses)p.trusses=p.trusses.map(tr=>({...tr,center:tr.center.clone().sub(middle)}));
        for(const k of [0,3]){p.b[k]-=middle.x;p.b[k+1]-=middle.y;p.b[k+2]-=middle.z}
        p.foot=p.b[1];p.cap=p.b[4];
      }
      const toward=new V(0,0,-1),side=Math.sin(i*1.63)>.01?1:-1;
      const part={mesh,pieces,start:middle.clone(),inv:new THREE.Quaternion(),twist:new THREE.Euler(),
        velocity:new V(),offset:new V(),lag,firstHit:.15+Math.sqrt((middle.y-target)/18.5)+lag,
        crush:.5,reach:0,equipment:true,height:pieces.reduce((h,p)=>max(h,p.cap),0),side,dx:1.75*side,dz:-i*.13,tip:-.32+.34*Math.sin(i*1.335),
        yaw:side*(.04+.219*Math.abs(Math.sin(i))),released:false,shed:false};
      falling.push({t,spans:true,parts:[part],target,feet:[],middle,span,count:pieces.length,age:0,
        hinge:new V(-1,0,0),towards:toward,base:middle.y,lean:.18,breakAt:.19,widthAlong:span});
      if(falling.length>12)finish(0);
    }
    return lost;
  }
  function finish(i) {
    const a=falling[i];
    for(const p of a.parts)remove(p.mesh);
    const point=a.landContact?.clone()??new V(a.middle.x,a.target+.35,a.middle.z);
    point.y+=.37;
    if(a.landContact||!a.wet){
      scene.userData.onCollapse?.(point,a.span,'settle');
      dust.scatter(point,min(26,a.span),null,min(26,a.count));
    }
    falling.splice(i,1);
  }
  const hit={};
  const ribOrigin=new V(),ribDirection=new V(),ribFrame=new THREE.Quaternion();
  const localOrigin=new V(),localDirection=new V(),splinter=new V();
  function ray(origin,dir,maxDist,radius=0) {
    let distance=maxDist,id=null,axis=0,sign=0,rotation=null,moving=false;
    function test(b,t) {
      if(!cast(b,origin,dir,distance,radius,hit))return;
      distance=hit.t;id=t.id;axis=hit.axis;sign=hit.sign;rotation=null;
    }
    const reach=maxDist*max(Math.abs(dir.x),Math.abs(dir.z))+radius;
    for(const t of nearby(origin,reach)) {
      if(!cast(t.bounds,origin,dir,distance,radius,null))continue;
      for(const p of t.blocks)test(p.b,t);
      for(const p of t.shapes)if(!p.gone){
        test(p.b,t);
        if(p.trusses)for(const tr of p.trusses){
          localOrigin.subVectors(origin,tr.center).applyQuaternion(tr.inv);
          localDirection.copy(dir).applyQuaternion(tr.inv);
          if(cast(tr.b,localOrigin,localDirection,distance,radius,hit)){
            distance=hit.t;id=t.id;axis=hit.axis;sign=hit.sign;rotation=tr.rotation;
          }
        }
      }
      const job=pending.get(t);
      if(job)for(const p of job.top)test(p.b,t);
      // Retained trim affects rendering only. Collision for a damaged bay
      // belongs to its cut shell even when one side is still unbroken.
      for(const p of t.sections)if(p.b&&(!t.grid||t.grid[p.key]))test(p.b,t);
      if((t.shell||job||surfaces.has(t))&&t.blocks.length&&queryShell(t,origin,dir,distance,radius,cast,hit)) {
        id=t.id;distance=hit.t;axis=hit.axis;sign=hit.sign;rotation=null;
      }
    }
    for(const a of falling)for(const part of a.parts) {
      localOrigin.subVectors(origin,part.mesh.position).applyQuaternion(part.inv);
      localDirection.copy(dir).applyQuaternion(part.inv);
      for(const p of part.pieces){
        if(p.spent)continue;
        if(cast(p.b,localOrigin,localDirection,distance,radius,hit)){
          distance=hit.t;id=a.t.id;axis=hit.axis;sign=hit.sign;rotation=part.mesh.quaternion;moving=true;
        }
        if(a.spans&&p.trusses)for(const tr of p.trusses){
          ribOrigin.subVectors(localOrigin,tr.center).applyQuaternion(tr.inv);
          ribDirection.copy(localDirection).applyQuaternion(tr.inv);
          if(cast(tr.b,ribOrigin,ribDirection,distance,radius,hit)){
            distance=hit.t;id=a.t.id;axis=hit.axis;sign=hit.sign;moving=true;
            rotation=ribFrame.multiplyQuaternions(part.mesh.quaternion,tr.rotation);
          }
        }
      }
    }
    const debris=salvage.ray(origin,dir,distance,radius);
    if(debris)return debris;
    if(id===null)return null;
    const normal=new V().setComponent(axis,sign);
    if(rotation)normal.applyQuaternion(rotation);
    return {point:origin.clone().addScaledVector(dir,distance),normal,distance,id,building:true,moving};
  }
  let damageCost=0;
  function damage(point,radius,dir,pulse=null,continuous=false) {
    if(!(radius>0))return 0;
    const begin=performance.now();
    traces.clearNear(point,radius);
    const {x,y,z}=point, r2=radius*radius;
    const vertical=pulse?Math.min(radius,3.8):radius;
    let stroke=cutVolume(point,radius,vertical,pulse,dir);
    let band=vertical;
    const within=b=>band===radius||(y>=b[1]-band&&y<=b[4]+band);
    function hitProp(p) {
      if(within(p.b)&&distance2(p.b,x,y,z)<=r2)return true;
      if(p.trusses)for(const tr of p.trusses){
        localOrigin.subVectors(point,tr.center).applyQuaternion(tr.inv);
        if(distance2(tr.b,localOrigin.x,localOrigin.y,localOrigin.z)<=r2)return true;
      }
      return false;
    }
    let removed=0;
    for(const t of nearby(point,radius)) {
      if((pulse&&pulse.id!==t.id)||distance2(t.bounds,x,y,z)>r2)continue;
      if(pending.has(t))startDrop(t);
      if(surfaces.has(t))finishFields(t);
      const pristine=!t.grid;
      // A deep, wide breach shears through the loaded floor band.
      // Keep the material above the opening for the fall instead of
      // vaporising an entire hotel or a quarter of a tall tower.
      const shear=!pulse&&t.floors>=5&&radius>=16&&y>0&&y<t.top-4
        &&radius>=.46*min(t.w,t.d)&&Math.hypot(x-t.x,z-t.z)<radius*.63;
      const extent=shear?min(5.8,radius*.26):vertical;
      if(band!==extent){
        band=extent;
        stroke=cutVolume(point,radius,band,pulse,dir);
      }
      if(!t.grid){
        // The tall launch canopy projects over the channel. Its enclosing
        // box also contains empty air under the deck and beside setbacks.
        // Do not unbatch a pristine tower or regenerate its 3D trusses for
        // a bridge impact that has touched none of its actual surfaces.
        if(!t.layers.some(hitProp)&&!t.shapes.some(hitProp)
          &&!t.sections.some(run=>run.b&&hitProp(run)))continue;
        fracture(t);changed.add(t);
      }
      let lost=0,bays=0;
      const intact=t.shapes.filter(p=>!p.gone)
      for(const p of intact)if(!p.gone&&hitProp(p)) {
        const mass=({Pier:215,Vault:390,Fin:132,Mast:127,Apron:166,plant:104,crown:78,
          vent:47,cistern:82,spire:54,canopy:53,wall:48,deck:54})[p.kind]??58
        p.stress=(p.stress||0)+radius*radius
        if(p.stress<mass){
          dust.scatter(point,min(4,radius),dir,5);removed++
          continue
        }
        p.gone=true;lost++;
        if(p.kind==='plant'||p.kind==='crown')for(const a of intact)
          if(a.b[1]>=p.b[4]&&['crown','spire'].includes(a.kind))a.gone=true;
      }
      const {nx,nz,stepX,stepZ,base,back,grid}=t;
      const cut=idx=>{
        if(!hitBay(t,idx,stroke))return;
        if(grid[idx]){
          grid[idx]=0;
          bays++;
          stats.area+=stepX*stepZ;
          // A neighbouring room may now expose its partition or floor.
          for(const next of [idx+nx*nz,idx+1,idx+nx]){
            const bay=t.breaks.get(next);if(bay)bay.dirty=true;
          }
        }
        lost++;
      };
      for(const p of t.sections)if(p.b&&grid[p.key]&&within(p.b)&&distance2(p.b,x,y,z)<r2+1e-7)cut(p.key);
      const left=max(0,floor((x-radius-base)/stepX)), right=min(nx-1,floor((x+radius-base)/stepX));
      const near=max(0,floor((z-radius-back)/stepZ)), far=min(nz-1,floor((z+radius-back)/stepZ));
      for(let f=max(0,floor((y-band)/4));f<=min(t.floors-1,floor((y+band)/4));f++) {
        const dy=max(0,4*f-y,y-4*f-4)*(radius/band);
        for(let k=near;k<=far;k++)for(let i=left;i<=right;i++) {
          const idx=(f*nz+k)*nx+i;
          if(!grid[idx]&&!t.breaks?.has(idx))continue;
          const dx=max(0,base+i*stepX-x,x-base-(i+1)*stepX);
          const dz=max(0,back+k*stepZ-z,z-back-(k+1)*stepZ);
          if(dx*dx+dy*dy+dz*dz<r2+1e-7)cut(idx);
        }
      }
      let detached=false;
      if(lost) {
        const held=new Set(intact.filter(p=>!p.gone))
        const {loose,count,roof}=checkSupport(t);
        for(const part of intact)if(part.gone){
          if(held.has(part)&&roof.some(a=>a.kind===part.kind&&a.b[0]===part.b[0]&&a.b[2]===part.b[2]))continue
          detach(t,part)
        }
        lostSupport(t);
        if(loose){
          detached=true;
          stats.area+=count*stepX*stepZ;
          stats.collapses++;
          traces.clearWall(t.id);
          if((shear&&pristine||pulse&&continuous)&&count>=180&&!isDeck(t))
            queueDrop(t,loose,count,point,roof,pristine);
          else collapse(t,loose,count,point,roof);
        }else if(!pulse&&bays>=6){
          // A direct break can consume an entire low-rise without leaving
          // any unsupported storeys. Still leave debris at that footprint.
          const gone=!grid.includes(1);
          const p=gone?new V(t.x,1.3,t.z):
            new V(clamp(x,t.base,t.base+t.w),clamp(y,.4,t.top),clamp(z,t.back,t.back+t.d));
          if(gone){
            stats.collapses++;
            traces.clearWall(t.id);
            scene.userData.onCollapse?.(p,max(t.w,t.d),'settle');
          }
          dust.bedding(p,gone?max(t.w,t.d):min(24,max(12,radius*2.7)),t,
            gone?min(50,ceil(bays*.64)):clamp(ceil(bays*.12),2,8),gone?null:dir);
        }
        if(isDeck(t))lost+=dropSpans(t,severedBays(t));
        removed+=lost+count;
      }
      if(!pending.has(t)&&(lost||(!t.mesh&&t.blocks.length))){
        const wide=pulse?continuous:radius>=17;
        if(wide&&!isDeck(t)&&t.breaks?.size>8&&lost&&!detached&&t.grid.includes(1))
          stageSurface(t,continuous,pristine);
        else redraw(t,radius>=17,continuous);
      }
    }
    // A follow-up hit transfers momentum into the struck branches. Their
    // meshes and collision shapes remain paired all the way to touchdown.
    const heavy=salvage.disturb(point,radius,dir,pulse);
    const stirred=dust.disturb(point,radius,dir,pulse)||heavy;
    for(const a of falling) {
      if(a.age<=0||(pulse&&a.t.id!==pulse.id))continue;
      let nearest=vertical*vertical;
      for(const part of a.parts) {
        const local=localOrigin.subVectors(point,part.mesh.position).applyQuaternion(part.inv);
        let closest=vertical*vertical;
        for(const {b,trusses,spent} of part.pieces){
          if(spent)continue;
          if(a.spans&&trusses)for(const tr of trusses){
            ribOrigin.subVectors(local,tr.center).applyQuaternion(tr.inv);
            const d=distance2(tr.b,ribOrigin.x,ribOrigin.y,ribOrigin.z);
            if(d<closest){
              closest=d;
              if(d<nearest){
                nearest=d;
                const [x0,y0,z0,x1,y1,z1]=tr.b;
                splinter.set(clamp(ribOrigin.x,x0,x1),clamp(ribOrigin.y,y0,y1),clamp(ribOrigin.z,z0,z1));
                splinter.applyQuaternion(tr.rotation).add(tr.center).applyQuaternion(part.mesh.quaternion).add(part.mesh.position);
              }
            }
          }
          const d2=distance2(b,local.x,local.y,local.z);
          if(d2>=closest)continue;
          closest=d2;
          // A wide impact can hit a floor from across the street. Shed
          // material from the floor itself, never from empty air.
          if(d2<nearest){
            nearest=d2;
            splinter.set(clamp(local.x,b[0],b[3]),clamp(local.y,b[1],b[4]),clamp(local.z,b[2],b[5]));
            splinter.applyQuaternion(part.mesh.quaternion).add(part.mesh.position);
          }
          if(!d2)break;
        }
        if(closest>=vertical*vertical)continue;
        const push=min(13,2+radius*.85)*(part.released?.4:1)*(1-.7*Math.sqrt(closest)/vertical);
        if(dir)part.velocity.addScaledVector(dir,push);
        part.velocity.y=clamp(part.velocity.y,-6,5);
        part.velocity.x+=clamp(part.mesh.position.x-x,-8,8)*push*.055;
        part.velocity.z+=clamp(part.mesh.position.z-z,-8,8)*push*.055;
        part.velocity.clampLength(0,16);
      }
      if(nearest<vertical*vertical){
        dust.bedding(splinter,min(18,radius*2.7),a.t,clamp(ceil(radius*.65),2,9),dir||localDirection.set(0,0,0));
        removed++;
      }
    }
    if(removed||stirred)dust.scatter(point,min(16,radius),dir,pulse?18:min(28,5+Math.round(removed*.8)));
    damageCost+=performance.now()-begin;
    return removed||Number(stirred);
  }
  const rupturePoint=new V();
  function shedRow(a,part,row){
    const {mesh,start}=part;
    rupturePoint.set(row.x-start.x,row.y-start.y+1.63,row.z-start.z)
      .applyQuaternion(mesh.quaternion).add(mesh.position);
    if(part.wet)return;
    rupturePoint.y=max(rupturePoint.y,part.bed+.55);
    if(row.edge>=2)dust.bedding(rupturePoint,6,a.t,1,null,row.face);
    else dust.bedding(rupturePoint,min(35,a.span),a.t,1,a.towards);
    dust.scatter(rupturePoint,3.8,null,row.edge>=2?7:4);
    scene.userData.onFloorShear?.(rupturePoint,a.towards,row.edge>=2);
  }
  const localUp=new V(),pointOfContact=new V(),blowout=new V();
  // x/z extent is per storey. The lowest corner changes as the mass
  // tilts. Project that corner onto world up instead of timing a wipe.
  function clearance(row,part){
    const {mesh,start}=part;
    return mesh.position.y+(row.y-start.y)*localUp.y
      +((localUp.x>0?row.x0:row.x1)-start.x)*localUp.x
      +((localUp.z>0?row.z0:row.z1)-start.z)*localUp.z;
  }
  function breakStorey(a,part,row,speed){
    const {mesh,start}=part;
    pointOfContact.set(row.x-start.x,row.y-start.y,row.z-start.z)
      .applyQuaternion(mesh.quaternion).add(mesh.position);
    pointOfContact.y=max(pointOfContact.y,part.bed+.12);
    if(row.edge>=2){
      blowout.set(...normals[row.face]).applyQuaternion(mesh.quaternion).setY(0).normalize();
      const p=pointOfContact.clone();
      p.y+=1.03;
      scene.userData.onFloorPressure?.(p,row.span,{dir:blowout.clone(),width:row.span,speed,ground:part.bed<=4});
      if(!part.preserved||part.rows.length>=4&&part.lost===part.rows.length-1){
        salvage.frame(a,part,row,pointOfContact,speed);
        part.preserved=true;
      }
    }
    shedRow(a,part,row);
  }
  function impact(a,part){
    part.released=true;
    const contact=part.mesh.position.clone().setY(part.bed+.35);
    if(part.wet){
      a.wet=true;
      scene.userData.onRiverImpact?.(contact,a.span);
      return;
    }
    a.landContact??=contact;
    if(part.bed<=0){
      const size=clamp(a.span*(part.equipment?.18:.28),1.85,10.5);
      traces.strike(contact,part.dx+2*a.towards.x,part.dz+2*a.towards.z,size,.98);
    }
    if(a.count>16){
      dust.bedding(contact,a.span,a.t,part.equipment?5:10);
      // Street furniture is hit by the first outward lip, which may
      // be tens of metres from the centre of a long floor plate.
      const lip=part.rows?.[part.lost];
      let edge=contact;
      if(lip?.edge>=2){
        edge=new V(lip.x-part.start.x,lip.y-part.start.y,lip.z-part.start.z)
          .applyQuaternion(part.mesh.quaternion).add(part.mesh.position);
        edge.y=part.bed+.35;
      }
      scene.userData.onFloorImpact?.(edge,a.span,a.towards,part.equipment);
    }
    dust.scatter(contact,min(33,a.span),null,min(39,a.count));
  }
  function cutRows(part){
    const {mesh,start}=part,first=part.rows[part.lost];
    const cut=first?first.y-start.y:part.height;
    const indexCount=mesh.geometry.index.count,offset=first?first.start:indexCount;
    mesh.geometry.setDrawRange(offset,indexCount-offset);
    // Keep the remaining pick volume on exactly the visible storeys.
    for(const p of part.pieces){
      p.spent=p.cap<=cut;
      p.b[1]=max(cut,p.foot);
    }
  }
  function submerged(a,part){
    const depth=part.height+4+min(a.span*.42,18);
    const sink=(a.age-part.entry)/clamp(.42+part.height*.029,.53,1.42);
    part.mesh.position.y=part.bed-depth*sink*(1.34-.34*sink);
    return sink>=1;
  }
  function moveTower(a,dt,damping,travel){
    // Acceleration is shared until the first impact. The angular velocity
    // starts from the missing supports and the glass stays locked to its
    // frame. Loads on upper storeys only turn once the shock reaches them.
    const time=max(0,a.age-.085);
    const travelTime=a.contact==null?time:max(0,a.contact-.085);
    const after=a.contact==null?0:max(0,a.age-a.contact);
    const s=clamp((time+.028)/1.32,0,1);
    const angle=a.lean*s*s*(3-2*s);
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const speed0=29*travelTime;
    const v=max(10.5,.67*speed0);
    const drop=14.5*travelTime*travelTime;
    for(let j=a.parts.length-1;j>=0;j--){
      const part=a.parts[j],{mesh,start,reach,rows,equipment}=part;
      if(part.done){
        if(!equipment)remove(mesh);
        a.parts.splice(j,1);continue;
      }
      const lever=start.y-a.base;
      const delay=part.lag*.56+min(1.05,max(0,start.y-a.bearing)*.013);
      const shock=max(0,after-delay),k=clamp(shock/(.59+min(.41,lever*.012)),0,1);
      const split=k*k*(3-2*k);
      const side=lever*sin+reach*(cos-1)+1.08*s*s;
      const kick=split*(equipment?.52:.77);
      // The reaction from below absorbs part of the momentum. Subsequent
      // layers accelerate into their own contacts, never into a timer.
      const dtLoad=after*(1-(equipment?.082:.043)*min(1,after*3));
      const travelY=drop+v*dtLoad+6.6*dtLoad*dtLoad;
      const y=a.base+lever*cos-reach*sin-travelY;
      part.offset.addScaledVector(part.velocity,travel);
      part.velocity.multiplyScalar(damping);
      mesh.position.set(start.x+part.dx*kick+part.offset.x,y+part.offset.y,start.z+part.dz*kick+part.offset.z);
      mesh.position.addScaledVector(a.towards,side);
      const torque=equipment?.25:.31;
      part.twist.set(part.tip*split*torque+part.offset.z*.018,
        (.079*part.side+part.yaw*.21)*split,
        (-part.tip*.18+.044*part.side)*split-part.offset.x*.018);
      mesh.quaternion.setFromAxisAngle(a.hinge,angle).multiply(part.inv.setFromEuler(part.twist));
      part.inv.copy(mesh.quaternion).invert();
      if(part.entry!=null){
        if(submerged(a,part)){remove(mesh);a.parts.splice(j,1)}
        continue;
      }
      const {x,z}=mesh.position;
      part.bed=a.target>0?a.target:(scene.userData.ground?.(x,z)??0);
      part.wet=(scene.userData.ground?.isWater?.(x,z)??(part.bed<=-4.9))&&part.bed<=(scene.userData.flood?.level??-4.9)+.1;
      if(part.wet){
        if(mesh.position.y<=part.bed){
          part.entry=a.age;
          if(!part.released)impact(a,part);
        }
        continue;
      }
      if(equipment){
        if(mesh.position.y<=part.bed+.36){
          // A rooftop plant outlasts the floor below. Hand its actual
          // mesh to the ground simulation instead of deleting it.
          mesh.position.y=part.bed+.36;
          if(a.parts.some(q=>!q.equipment&&!q.done&&q.entry==null))continue;
          impact(a,part);
          salvage.rooftop(a,part);
          a.parts.splice(j,1);
          a.releaseEnd=a.age+.115;
        }
        continue;
      }
      localUp.set(0,1,0).applyQuaternion(part.inv);
      // Squeeze air through the breached strip before the first
      // supporting plate gives way. The vents follow its moving edge.
      if(!part.vented&&a.age>.11+.24*part.lag&&a.count>48){
        part.vented=true;
        const lip=rows.find(row=>row.y>=a.bearing&&row.edge>=2);
        if(lip&&lip.y<=a.bearing+4){
          const p=new V(lip.x-start.x,lip.y-start.y+.85,lip.z-start.z)
            .applyQuaternion(mesh.quaternion).add(mesh.position);
          const dir=new V(...normals[lip.face]).applyQuaternion(mesh.quaternion).setY(0).normalize();
          scene.userData.onFloorPressure?.(p,lip.span,{dir,width:lip.span,speed:14,ground:false});
          if(!part.wet)dust.scatter(p,3.8,dir,6);
        }
      }
      let count=0;
      while(part.lost<rows.length){
        const row=rows[part.lost];
        const piled=min(3.2,max(0,row.y-a.base)*.066);
        const delta=clearance(row,part)-part.bed-piled;
        if(delta>.08||a.age<.12)break;
        if(row.y>=a.bearing)a.contact??=a.age;
        if(!part.released)impact(a,part);
        const speed=after?v+13.2*dtLoad:speed0;
        breakStorey(a,part,row,speed);
        part.lost++;count++;
      }
      if(count){
        cutRows(part);
        part.done=part.lost===rows.length;
      }
      if(!part.shed&&shock>.06&&a.count>24&&!part.done){
        part.shed=true;
        const lip=rows.at(-1);
        if(lip.edge>=2&&lip!==rows[part.lost])shedRow(a,part,lip);
      }
    }
  }
  function moveSpans(a,damping,travel){
    const shift=clamp((a.age-.08)/(a.breakAt+.76),0,1);
    const angle=a.lean*shift*shift*(3-2*shift);
    const clear=min(a.widthAlong*.19,4)*Math.sin(angle);
    const part=a.parts[0],{mesh,start}=part;
    const separated=max(0,a.age-a.breakAt);
    const twist=clamp(separated/(.97+part.lag),0,1)**1.55;
    const lag=part.lag*clamp(separated/.48,0,1);
    const freeY=a.base+clear-18.5*max(0,a.age-.15-lag)**2;
    part.offset.addScaledVector(part.velocity,travel);
    part.velocity.multiplyScalar(damping);
    mesh.position.set(start.x+part.dx*twist+part.offset.x,freeY+part.offset.y,start.z+part.dz*twist+part.offset.z);
    mesh.position.addScaledVector(a.towards,2.6*shift*shift);
    if(!part.released){
      const {x,z}=mesh.position;
      part.bed=scene.userData.ground?.(x,z)??(z<72?-5.1:0);
      part.wet=(scene.userData.ground?.isWater?.(x,z)??(part.bed<=-4.9))&&part.bed<=(scene.userData.flood?.level??-4.9)+.1;
      if(part.wet&&mesh.position.y<=part.bed)part.entry=a.age;
    }
    const press=part.wet?0:clamp((a.age-part.firstHit)/part.crush,0,1);
    const sink=part.entry==null?0:(a.age-part.entry)/clamp(.42+part.height*.029,.53,1.42);
    if(part.entry!=null)submerged(a,part);
    else if(!part.wet)mesh.position.y=max(part.bed-1.55*press,mesh.position.y);
    const lean=part.side*(.19*sink+.12*press*(2-press));
    part.twist.set(part.tip*twist+part.offset.z*.026+lean,part.yaw*twist,(-part.tip*.84+.15*part.side)*twist-part.offset.x*.026-lean*.53);
    mesh.quaternion.setFromAxisAngle(a.hinge,angle).multiply(part.inv.setFromEuler(part.twist));
    part.inv.copy(mesh.quaternion).invert();
    if((press>0||part.entry!=null)&&!part.released)impact(a,part);
    if(press>=1||sink>=1){remove(mesh);a.parts.pop()}
  }
  function update(dt) {
    let built=false;
    if(pending.size||surfaces.size){
      // Keep time for rendering the new geometry on frames that have
      // already evaluated one or more large impacts.
      const until=performance.now()+max(.65,3.15-damageCost*.67);
      for(const [t,job] of pending){
        if(!built){
          built=true;
          // A cold shader or a slow device must not hold an unsupported
          // roof in the air beyond the initial compression interval.
          // A single short building has only a few branches. Its rooftop
          // sockets and falling equipment must switch within two ticks.
          const due=job.age>=.1||(job.started&&pending.size===1&&t.floors<=10&&!t.astoria);
          job.started=true;
          startDrop(t,due?Infinity:until);
        }
        job.age+=dt;
      }
      if(!built)for(const [t,job] of surfaces){
        built=true;
        if(!prepareShell(t,Batch,job.cursor,until))break;
        redraw(t,true,job.continuous,true);
        if(performance.now()>=until)break;
      }
    }
    const moved=hardware.update(dt)||falling.length>0;
    const damping=Math.exp(-dt*2.4),travel=(1-damping)/2.4;
    for(let i=falling.length-1;i>=0;i--){
      const a=falling[i];
      a.age+=dt;
      if(a.spans)moveSpans(a,damping,travel);
      else moveTower(a,dt,damping,travel);
      if(a.landContact&&!a.deposited&&a.count>16&&a.feet.length&&(a.age>=.83||!a.parts.length)){
        a.deposited=true;
        dust.spread(a);
      }
      if(!a.parts.length&&a.age>=(a.releaseEnd??0))finish(i);
    }
    const refined=!built&&damageCost<2.5&&refine(dt),heavy=salvage.update(dt);
    damageCost=0;
    field.flush();borough.sync();
    return dust.update(dt)||moved||refined||heavy||built;
  }
  function reset() {
    for(const t of changed) {
      const index=t.chunk.geometry.index;
      index.array.set(t.saved,t.start);index.addUpdateRange(t.start,t.end-t.start);index.needsUpdate=true;
      t.saved=null; t.grid=null;t.trimByBay=null;
      remove(t.mesh);t.mesh=null;
      remove(t.shell);t.shell=null;t.breaks=null;
      t.blocks=t.layers.map(layer=>({b:layer.b,layer}));
      for(const p of t.shapes){p.gone=false;p.stress=0;p.masked=false}
      for(const run of t.sections)run.mask=null;
    }
    for(const a of falling)for(const part of a.parts)remove(part.mesh);
    if(changed.size){field.mark();field.flush();borough.sync(true)}
    damageCost=0;surfaces.clear();pending.clear();changed.clear();detailing.clear();falling.length=0;dust.reset();traces.reset();salvage.reset();
    hardware.reset();stats.area=stats.collapses=0;
  }
  function dispose() {
    reset();salvage.dispose();dust.dispose();traces.dispose();borough.dispose();chunks.forEach(remove);mat.dispose();field.texture.dispose();
  }
  // Swept spheres touch a radius-expanded box. Verify the true face before
  // drawing a scratch, so grazing an outside corner cannot mark empty air.
  function scuff(hit,speed,radius=0){
    if(!hit?.building||!(speed>2)||!Number.isFinite(speed)||!(radius>=0))return false;
    const inward=hit.normal.clone().negate();
    const face=ray(hit.point.clone().addScaledVector(hit.normal,.09),inward,radius+.18);
    if(!face||face.id!==hit.id||face.moving||face.normal.dot(hit.normal)<.96)return false;
    return traces.scuff(face,speed);
  }
  return {ray,damage,update,reset,dispose,scuff,stats,get backlog(){return {surfaces:surfaces.size,pending:pending.size,detail:detailing.size}},hardware:hardware.stats,get damagedArea(){return stats.area}};
}
