import {finishTexture} from './titan19.js'

// Brushed sheet, oxide flecks and small clear reflections. Work in bind space:
// grain stays put as a vertebra twists, a mask separates or a fan spins.
export function polish(material,{scale=1,strength=1}={}){
 const previous=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'-titanSurface3'
 material.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer)
   shader.uniforms.castGrain={value:finishTexture()}
   shader.uniforms.castScale={value:scale}
   shader.uniforms.castDepth={value:strength}
   shader.vertexShader='varying vec3 vBindMetal;\n'+shader.vertexShader
    .replace('void main() {','void main() {\n vBindMetal=position;')
   shader.fragmentShader='varying vec3 vBindMetal;uniform sampler2D castGrain; uniform float castScale, castDepth;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_begin>',`
      vec2 rollUv=(vBindMetal.xy+vec2(.73,-.51)*vBindMetal.z)*castScale;
      float area=length(fwidth(rollUv));
      float coverage=castDepth*smoothstep(.22,.74,metalnessFactor);
      float relief=(1.-smoothstep(.028,.22,area))*coverage;
      vec4 tool=texture2D(castGrain,rollUv);
      vec4 mill=texture2D(castGrain,vec2(rollUv.y,-rollUv.x)*.157);
      float wear=coverage*(1.-smoothstep(.18,.8,area));
      float grit=(tool.b-.5)*relief;
      float scuff=tool.a*relief+mill.a*wear*.34;
      roughnessFactor=clamp(roughnessFactor+.21*grit+.13*scuff+.082*(mill.b-.5)*wear,.132,.97);
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.096*grit),vec3(.39,.335,.268),.24*scuff);
      #include <normal_fragment_begin>
    `)
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 crossU=cross(dFdy(-vViewPosition),normal),crossV=cross(normal,dFdx(-vViewPosition));
      vec3 axisU=crossU*dFdx(rollUv.x)+crossV*dFdy(rollUv.x);
      vec3 axisV=crossU*dFdx(rollUv.y)+crossV*dFdy(rollUv.y);
      vec2 cuts=(tool.rg-.5)*(.095*relief)+(mill.gr-.5)*(.027*wear);
      float invBasis=inversesqrt(max(1.e-20,max(dot(axisU,axisU),dot(axisV,axisV))));
      normal=normalize(normal+invBasis*(axisU*cuts.x+axisV*cuts.y));
    `)
    .replace('#include <opaque_fragment>',`
      vec3 fixedRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float windowStrip=pow(abs(dot(fixedRay,normalize(vec3(.79,.24,.63)))),84.);
      float westLight=pow(abs(dot(fixedRay,normalize(vec3(-.84,.49,.30)))),110.);
      outgoingLight+=(vec3(.73,.88,1.)*windowStrip+vec3(1.,.876,.674)*westLight)
        *coverage*(1.-roughnessFactor)*(.035+.38*diffuseColor.rgb);
      #include <opaque_fragment>
    `)
 }
 return material
}
