import * as T from 'three'

// One extra draw, independent from the rigid cornices. The GPU evaluates
// tumbling, first contact, a short rebound, settling and gradual removal.
export function splinters(scene){
  const max=2688,g=new T.InstancedBufferGeometry()
  const attribute=(name,n)=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(max*n),n)
    g.setAttribute(name,a.setUsage(T.DynamicDrawUsage))
    return a
  }
  g.setAttribute('position',new T.Float32BufferAttribute([-.52,0,-.38,.69,0,-.2,.09,0,.55,-.13,.32,.01],3))
  g.setIndex([0,2,1,0,1,3,1,2,3,2,0,3])
  const launch=attribute('launch',4),motion=attribute('motion',4),info=attribute('info',4)
  const time={value:0}
  const mat=new T.ShaderMaterial({uniforms:{time},vertexShader:`
    attribute vec4 launch,motion,info;
    uniform float time;
    varying vec3 tint;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
      float t=time-launch.w,life=info.z-t;
      if(life<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
      float hit=info.x,afterHit=max(0.,t-hit),k=min(t,hit);
      vec3 p=launch.xyz+motion.xyz*k;p.y-=11.*k*k;
      float bounce=min(.35,afterHit);
      p.xz+=motion.xz*(.38*bounce);
      p.y+=11.*bounce*(.35-bounce);
      float spin=info.y+15.*t*(1.+fract(info.y));
      vec3 q=position*motion.w*smoothstep(0.,.61,life);
      q.y*=info.w>.5?.14:.78;
      q.yz=rot(spin*(1.-smoothstep(.0,.35,afterHit)))*q.yz;
      q.xz=rot(info.y+7.*(k+bounce))*q.xz;
      tint=mix(vec3(.32,.276,.24),vec3(.11,.23,.33),step(.5,info.w))*(.4+.76*fract(info.y*4.3));
      tint+=vec3(.55,.65,.71)*pow(max(0.,sin(spin)),24.)*info.w*(1.-step(.3,afterHit));
      gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);
    }`,fragmentShader:`varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`})
  const m=new T.Mesh(g,mat)
  m.name='Glazing and aggregate';m.frustumCulled=false;g.instanceCount=0;scene.add(m)
  let cursor=0,dirty=false,until=0,seed=31
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function emit(p,v,glass){
    const x=v.x*.82+rand()*12-6,y=v.y*.74+rand()*7,z=v.z*.82+rand()*12-6
    const grass=scene.userData.ground
    let hit=(y+Math.sqrt(y*y+44*Math.max(.1,p.y)))/22
    const floor=grass?.(p.x+x*hit,p.z+z*hit)??0
    if(floor<-.1)hit=(y+Math.sqrt(y*y+44*Math.max(.1,p.y-floor)))/22
    if(grass?.isWater?.(p.x+x*hit,p.z+z*hit))hit=100
    const i=cursor++%max,life=3.4+rand()*2.2
    launch.setXYZW(i,p.x,p.y+.03,p.z,time.value)
    motion.setXYZW(i,x,y,z,.075+rand()**2*.29)
    info.setXYZW(i,hit,rand()*6.28,life,+glass)
    until=Math.max(until,time.value+life);dirty=true
  }
  function update(dt){
    time.value+=dt
    if(dirty){
      g.instanceCount=Math.min(max,cursor)
      launch.needsUpdate=motion.needsUpdate=info.needsUpdate=true
      dirty=false
    }
    if(time.value>=until)cursor=g.instanceCount=0
  }
  return {emit,update,reset(){time.value=cursor=g.instanceCount=until=0;dirty=false;seed=31},
    dispose(){scene.remove(m);g.dispose();mat.dispose()}}
}