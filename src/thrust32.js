import * as T from 'three'
import baked from '../models/generated/thrust32-data.js'
let shared
function nozzleGeometry(){
 if(shared)return shared
 const g=new T.BufferGeometry(),pts=[],open=[],zones=[]
 for(let i=0;i<baked.faces.length;i++){
   const j=baked.faces[i]
   pts.push(...baked.rest[j]);open.push(...baked.open[j])
   zones.push(baked.groups[Math.floor(i/3)])
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 g.setAttribute('spread',new T.Float32BufferAttribute(open,3))
 g.setAttribute('zone',new T.Uint8BufferAttribute(zones,1))
 g.boundingSphere=new T.Sphere(new T.Vector3(),1.45)
 shared=g
 return g
}
// One upload for all mounts. Interpolate the Blender actuator in its own
// clock so a change of costume or thrust cannot skip the opening motion.
export function nozzle32(group,u,hand){
 const deployment={value:0}
 const material=new T.ShaderMaterial({
  name:'Vector / segmented iris',uniforms:{...u,deployment},
  vertexShader:`
    uniform float deployment;
    attribute vec3 spread;
    attribute float zone;
    varying float region;
    varying vec3 v;
    void main(){
      vec4 mv=modelViewMatrix*vec4(mix(position,spread,deployment),1.);
      region=zone;v=mv.xyz;
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader:`
    varying vec3 v;
    varying float region;
    uniform vec3 tint;
    uniform float intensity,boost;
    void main(){
      vec3 n=normalize(cross(dFdx(v),dFdy(v)));
      vec3 eye=normalize(-v);
      float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
      vec3 ref=reflect(-eye,n);
      float side=smoothstep(-.4,.8,n.y);
      float strip=pow(max(0.,1.-abs(ref.y-.32)),11.);
      vec3 steel=vec3(.11,.15,.22)*(.48+side)+vec3(.8,.96,1.)*(strip*.53+rim*.38);
      vec3 body=steel*(region<.5?.22:region<1.5?1.32:.58)+tint*.08*intensity;
      if(region>2.5)body=(tint*2.+vec3(.29,.33,.41))*intensity*(.67+.55*boost);
      gl_FragColor=vec4(body,1.);
    }`
 })
 const mesh=new T.Mesh(nozzleGeometry(),material)
 mesh.name=hand?'Palm iris':'Heel iris'
 // Hardware stays on the boot/glove even as the gas axis swivels.
 // The auxiliary drive uses its own scaled mount.
 const anchor=group.parent
 const aux=anchor.name==='Comet afterburner'
 const mount=aux?anchor:anchor.parent
 mount.add(mesh)
 mesh.visible=false
 let age=0,last=-1,live=false
 return function actuate(t,thrust,boost,width,length){
   if(!width){live=false;mesh.visible=false;age=0;return}
   const dt=live?Math.min(1/15,Math.max(0,t-last)):0
   last=t;live=true;age=Math.min(.4,age+dt)
   const frame=age*60,lo=Math.floor(frame)
   const k=T.MathUtils.lerp(baked.curve[lo],baked.curve[Math.min(lo+1,24)],frame-lo)
   deployment.value=k*(.52+.25*boost+.2*Math.min(1,thrust))
   u.onset.value=1-T.MathUtils.smoothstep(age,.03,.24)
   mesh.visible=u.taps.value>4
   const size=(hand?.034:.058)*T.MathUtils.smoothstep(thrust,.02,.22)
   mesh.scale.setScalar(size)
   if(!aux){
    mesh.position.copy(anchor.position)
    // The local palm normal follows -Z. The boot is already aligned to -Y.
    mesh.quaternion.copy(anchor.quaternion)
    if(hand)mesh.rotateX(Math.PI*.5)
   }
 }
}
