import * as T from 'three'
export async function makeRain(scene,city){
 const maps=await Promise.all(JSON.parse(document.getElementById('street').textContent).map(src=>new T.TextureLoader().loadAsync(src)))
 for(let i=0;i<3;i++){let t=maps[i];t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
 const target=new T.WebGLRenderTarget(896,512,{type:T.HalfFloatType})
 const tilt=new T.Matrix4(),vertical=new T.Vector3(),forward=new T.Vector3(),mirror=new T.PerspectiveCamera()
 const climate=scene.userData.climate
 const active={value:0},textures={...climate,asphalt:{value:maps[0]},roadBump:{value:maps[1]},roadRough:{value:maps[2]},reflectedRoad:{value:target.texture},mirrorMatrix:{value:tilt},wet:active}
 const plane=new T.Plane()
 const materials=new Set([city.pavement,city.divot])
 for(const mat of materials){
   const prev=mat.onBeforeCompile
   mat.customProgramCacheKey=()=>mat===city.pavement?'main-wet':'scorched-road'
   mat.onBeforeCompile=(shader,renderer)=>{
     prev.call(mat,shader,renderer)
     Object.assign(shader.uniforms,textures)
     shader.vertexShader='varying vec3 streetCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       streetCoord=(modelMatrix*vec4(position,1.)).xyz;`)
     shader.fragmentShader='varying vec3 streetCoord; uniform sampler2D asphalt,roadBump,roadRough,reflectedRoad;uniform mat4 mirrorMatrix;uniform float wet,wetness,rain,clock;uniform vec3 sunDir;\n'+shader.fragmentShader
     .replace('#include <map_fragment>',`#include <map_fragment>
      vec2 roadUv=streetCoord.xz/4.5;
      float grain=texture2D(asphalt,roadUv).g;
      vec2 slopes=texture2D(roadBump,roadUv).xy-.5;
      float roughRock=texture2D(roadRough,roadUv).r;
      float stain=texture2D(asphalt,streetCoord.xz/51.3).r;
      float stain2=texture2D(asphalt,streetCoord.zx/73.3).r;
      float distToCam=length(cameraPosition-streetCoord);
      vec2 blocks=mod(vec2(streetCoord.x,abs(streetCoord.z)-92.)+52.,104.)-52.;
      float isRoad=1.-step(9.,min(abs(blocks.x),abs(blocks.y)));
      float coat=mix(.13,1.,isRoad)*(1.-smoothstep(.0,.13,abs(streetCoord.y)));
      float patchiness=sin(streetCoord.x*.94+sin(streetCoord.z*1.8))*.4+sin(streetCoord.z*1.26+sin(streetCoord.x*1.41))*.32+sin(dot(streetCoord.xz,vec2(.34,.52)))*.32;
      float pools=smoothstep(.04,.48,patchiness+(stain-stain2)*5.+.43*(grain-.42));
      float blend=coat*mix(.18,.86,wetness)*(.18+.82*pools)*(1.-.47*smoothstep(.16,.33,diffuseColor.g));
      // Bevels, worn thermoplastic, sealed joints and wheel polishing all
      // follow the street grid and fade out before they become subpixel.
      vec2 curb=abs(blocks);
      float across=min(curb.x,curb.y),along=max(curb.x,curb.y);
      float detail=(1.-smoothstep(37.,95.,distToCam))*(1.-smoothstep(.025,.19,abs(streetCoord.y)));
      vec2 slab=mod(curb-9.25,2.25);
      vec2 seam=min(slab,2.25-slab);
      float groove=min(seam.x,seam.y);
      float pavementMask=step(9.23,across)*step(across,14.4);
      float rut=abs(mod(across,4.)-2.);
      float abrasion=1.-smoothstep(.09,.4,abs(rut-.84));
      float binder=smoothstep(.035,.104,abs(across-4.04+.136*(grain-.4)+.04*sin(along*4.)));
      float tires=step(10.,along)*isRoad;
      float paint=smoothstep(.19,.42,diffuseColor.g);
      float erosion=smoothstep(.49,.73,roughRock*.52+grain*.48);
      diffuseColor.rgb*=1.+detail*(pavementMask*(.095-.53*(1.-smoothstep(.008,.04,groove))+.18*(1.-smoothstep(.01,.062,abs(groove-.05))))-
         tires*(.18*abrasion+.38*(1.-binder))-.41*paint*erosion);
      diffuseColor.rgb+=detail*isRoad*vec3(.023,.021,.017)*smoothstep(.55,.78,grain);
      vec3 diffuseStreet=diffuseColor.rgb;
      diffuseColor.rgb*=max(.34,grain*2.15+.27)*(stain2*.46+.78);
      diffuseColor.rgb*=vec3(1.,.956,.904)*(1.-blend*.59-.12*wetness);
     `)
     .replace('#include <opaque_fragment>',`
      vec4 rpos=mirrorMatrix*vec4(streetCoord,1.);
      vec2 ruv=rpos.xy/max(.001,rpos.w)*.5+.5;
      vec3 axis=normalize(cameraPosition-streetCoord);
      float fres=pow(max(1.-axis.y,0.),2.);
      float spread=(1.07-pools)*.17+mix(.095,.037,wetness);
      ruv+=slopes*spread+vec2(.0003,stain*.002);
      // Small capillary waves break the mirror on wet pavement.
      if(rain>.01&&pools>.08&&distToCam<75.){
        vec2 shift=sin(streetCoord.zx*9.14+clock*5.+stain2*9.);
        shift+=cos(streetCoord.xz*11.87-clock*3.1+grain*5.);
        ruv+=.0012*rain*shift;
      }
      vec2 pad=smoothstep(vec2(.0),vec2(.04),min(ruv,1.-ruv));
      vec3 glance=texture2D(reflectedRoad,ruv).rgb;
      float factor=clamp((.123+.565*fres)*blend*wet*pad.x*pad.y,0.,.54);
      factor*=clamp(1.05-roughRock*.24,.6,1.);
      outgoingLight=mix(outgoingLight,glance*vec3(.92,.93,.97),factor);
      vec3 reflectedDir=reflect(-axis,normalize(vec3(slopes.x*.48,1.,slopes.y*.48)));
      outgoingLight+=diffuseStreet*pow(max(0.,dot(sunDir,reflectedDir)),42.)*(.24+.38*wetness)*(1.-rain);
      #include <opaque_fragment>`)
   }
 }
 function render(renderer,camera,sky,water,where,reflections=2){
   if(!reflections){active.value=0;return}
   target.setSize(448*reflections,256*reflections)
   active.value=(1-T.MathUtils.smoothstep(where.y,20,78))*T.MathUtils.smoothstep(climate.wetness.value,.02,.22)
   if(camera.position.y<.03||Math.abs(where.z)<61||active.value<.001){active.value=0;return}
   mirror.position.copy(camera.position);mirror.position.y=-camera.position.y
   forward.copy(camera.getWorldDirection(forward));forward.y*=-1
   vertical.set(0,1,0).applyQuaternion(camera.quaternion);vertical.y*=-1
   mirror.up.copy(vertical);mirror.lookAt(forward.add(mirror.position))
   mirror.fov=Math.min(camera.fov+7,120);mirror.aspect=camera.aspect;mirror.near=.08;mirror.far=4100
   mirror.updateProjectionMatrix();mirror.updateMatrixWorld()
   // Reflect around the asphalt. Using the reflected camera's oblique near
   // plane clips the submerged half-space in hardware and shares shader
   // programs with the main pass. No second family of per-material clipping
   // shaders is needed just to render puddles.
   plane.normal.set(0,1,0);plane.constant=-.008
   plane.applyMatrix4(mirror.matrixWorldInverse)
   const m=mirror.projectionMatrix.elements
   const c=plane.normal
   const span=c.x*Math.sign(c.x)/m[0]+c.y*Math.sign(c.y)/m[5]-c.z+plane.constant*(1+m[10])/m[14]
   if(span<=.0001){active.value=0;return}
   const factor=2/span
   m[2]=c.x*factor;m[6]=c.y*factor;m[10]=c.z*factor+1;m[14]=plane.constant*factor
   mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
   tilt.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   for(const mat of materials)mat.visible=false
   sky.position.copy(mirror.position);water.visible=false
   renderer.setRenderTarget(target);renderer.render(scene,mirror);renderer.setRenderTarget(null)
   sky.position.copy(camera.position);water.visible=true
   for(const mat of materials)mat.visible=true
 }
 return {render}
}
