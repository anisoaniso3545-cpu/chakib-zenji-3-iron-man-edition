import * as T from 'three'

// One fixed draw for vent smoke, ballistic spray, foam wakes and fractured
// asphalt. No sprites, canvas allocations or network textures.
export function wreckDust(scene,ground){
 const capacity=196,events=[]
 const geo=new T.PlaneGeometry(2,2)
 const state=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('wreckData',state)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   polygonOffset:true,polygonOffsetFactor:-2,
   vertexShader:`
    attribute vec4 wreckData;
    varying vec4 dataW;
    varying vec2 uvW;
    void main(){
      dataW=wreckData;
      float mode=wreckData.x,t=wreckData.y,seed=wreckData.z,size=wreckData.w;
      vec3 center=instanceMatrix[3].xyz;
      vec2 uv0=position.xy;uvW=uv0;
      vec4 mv0=viewMatrix*vec4(center,1.);
      if(mode<1.5){
        float r=mode<.5?size:size*(.12+1.92*t);
        vec2 X=vec2(cos(seed),sin(seed));
        vec2 axes=vec2(dot(uv0,X),dot(uv0,vec2(-X.y,X.x)));
        mv0=viewMatrix*vec4(center+vec3(axes.x,0.,axes.y)*r,1.);
      }else{
        float phi=seed*31.7+t*.54;
        vec2 spin=vec2(cos(phi),sin(phi));
        uvW=vec2(dot(uv0,spin),dot(uv0,vec2(-spin.y,spin.x)));
        if(mode<2.5){
          center.y+=size*(.6*t+1.4*t*t);
          center.x+=size*t*(.6+.26*sin(phi));
          mv0=viewMatrix*vec4(center,1.);
          mv0.xy+=uv0*size*(.67+1.58*t);
        }else if(mode<3.5){
          center.y+=size*(.08+4.*t*(1.-t));
          center.xz+=size*t*vec2(cos(seed),sin(seed))*1.76;
          mv0=viewMatrix*vec4(center,1.);
          mv0.xy+=uv0*size*vec2(.24+.28*t,.57+.31*t);
        }else{
          mv0.xy+=uv0*size*(.38+1.8*t);
        }
      }
      gl_Position=projectionMatrix*mv0;
    }
   `,
   fragmentShader:`
    varying vec4 dataW;
    varying vec2 uvW;
    float hashW(vec2 v){
      vec3 q=fract(vec3(v.xyx)*.1031);
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noiseW(vec2 v){
      vec2 k=floor(v),f=fract(v);f=f*f*(3.-2.*f);
      return mix(mix(hashW(k),hashW(k+vec2(1.,0.)),f.x),
                 mix(hashW(k+vec2(0.,1.)),hashW(k+vec2(1.)),f.x),f.y);
    }
    void main(){
      float r=length(uvW);
      if(r>1.) discard;
      float m=dataW.x,t=dataW.y,s=dataW.z;
      vec2 p=uvW+vec2(s);
      float noise=.58*noiseW(6.*p)+.29*noiseW(p*15.)+.13*noiseW(38.*p);
      float edge=r+.45*(noise-.5);
      vec3 c;float a;
      if(m<.5){
        float veins=sin(atan(uvW.y,uvW.x+.00001)*11.+noise*7.);
        float crater=1.-smoothstep(.34,.74,edge);
        c=mix(vec3(.016,.012,.011),vec3(.112,.087,.063),.72*noise);
        a=(.77*crater+.54*smoothstep(.83,1.,veins)*(1.-smoothstep(.6,.95,r)))*(1.-smoothstep(.80,1.,t));
      }else if(m<1.5){
        float wave=abs(r-.84+.23*(noise-.5));
        c=vec3(.71,.91,1.);
        a=(1.-smoothstep(.015,.142,wave))*(1.-t)*(.34+noise);
      }else if(m<2.5){
        c=mix(vec3(.042,.039,.045),vec3(.244,.22,.21),noise*noise+.23*t);
        c+=vec3(.58,.126,.01)*(1.-smoothstep(.0,.24,t))*(1.-r);
        a=(1.-smoothstep(.24,.91,edge))*(1.-t)*.63;
      }else if(m<3.5){
        c=mix(vec3(.32,.68,.85),vec3(.91,.97,1.),noise);
        a=(1.-smoothstep(.28,.934,edge))*(1.-t)*(.37+.72*noise);
      }else{
        c=mix(vec3(1.,.162,.017),vec3(1.,.941,.614),1.-smoothstep(.012,.56,edge));
        a=(1.-smoothstep(.12,.89,edge))*(1.-t);
      }
      gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
   `
 })
 const mesh=new T.InstancedMesh(geo,mat,capacity)
 mesh.name='Rift / smoke, impact and spray'
 mesh.visible=false;mesh.frustumCulled=false;mesh.count=0
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(mesh)
 const m=new T.Matrix4()
 let seed=0
 function emit(kind,p,w,life){
   if(events.length>=(fx.light?82:capacity))events.shift()
   seed=(seed+2.399963)%6.283185
   events.push({kind,x:p.x,y:p.y,z:p.z,w,seed,life,t:0})
 }
 function reset(){events.length=0;mesh.visible=false;mesh.count=0;seed=0}
 const fx={
   light:false,reset,
   flare(p,w){emit(4,p,w,.39);emit(2,p,w*1.13,1.58)},
   smoke(p,w){emit(2,p,w,2.52)},
   scar(p,w){emit(0,p,w*1.05,16);emit(2,p,w*.63,2.69)},
   splash(p,w){
     emit(1,p,w*1.37,2.24)
     for(let i=0;i<(fx.light?4:9);i++)emit(3,p,w*(.48+.38*Math.abs(Math.sin(seed))),.86+.25*Math.sin(seed))
   },
   update(dt){
     mesh.count=0
     for(let i=0;i<events.length;){
       const e=events[i]
       if((e.t+=dt)>=e.life){events.splice(i,1);continue}
       let y=e.y
       if(e.kind===0)y=ground(e.x,e.z)+.061
       if(e.kind===1)y=(scene.userData.flood?.level??e.y)+.11
       mesh.setMatrixAt(i,m.makeTranslation(e.x,y,e.z))
       state.setXYZW(i,e.kind,e.t/e.life,e.seed,e.w)
       mesh.count++;i++
     }
     mesh.visible=mesh.count>0
     if(mesh.visible)mesh.instanceMatrix.needsUpdate=state.needsUpdate=true
   },
   count:()=>mesh.count,
   dispose(){mesh.removeFromParent();mesh.dispose();mat.dispose();geo.dispose()}
 }
 return fx
}
