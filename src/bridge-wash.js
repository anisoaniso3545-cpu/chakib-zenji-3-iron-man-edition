import * as T from 'three'

// Water displacement under the broken deck. A low crown folds out into two
// broken foam fronts. Clear sections between crests reveal the sinking plate.
export function bridgeWash(group){
  const limit=24,turn=2*Math.PI,segments=56
  const p=[],tint=[],index=[]
  for(let bank=0;bank<2;bank++){
    const start=p.length/3
    for(let i=0;i<segments;i++){
      const a=i/segments*turn,noise=Math.sin(a*7+bank*3)+.57*Math.cos(a*17)
      const width=.084+.049*noise,crest=.35+.26*Math.sin(13*a)+.22*Math.cos(23*a)
      const radius=1-.31*bank+.039*noise
      const color=bank?.53:1
      const patch=Math.min(1,Math.max(0,.71+.54*Math.sin(a*4+bank)+.33*Math.cos(a*21)))
      for(const [offset,height,alpha] of [[-1,0,0],[0,crest,.8],[.45,crest*.28,.43],[1,0,0]]){
        const r=radius+width*offset
        p.push(r*Math.sin(a),Math.max(0,height)*color,r*Math.cos(a))
        tint.push(.64,.9,1,Math.max(0,alpha*color*(.68+noise*.21)*patch))
      }
      const j=start+i*4,k=start+((i+1)%segments)*4
      for(let u=0;u<3;u++)index.push(j+u,j+u+1,k+u+1,j+u,k+u+1,k+u)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,4))
  geo.setIndex(index)
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.88,
    blending:T.AdditiveBlending,depthWrite:false,fog:false})
  const mesh=new T.InstancedMesh(geo,mat,limit)
  const ink=new T.Color(),matrix=new T.Matrix4(),scale=new T.Vector3()
  mesh.setColorAt(0,ink)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name='Bridge impact foam'
  // A zero-count preflight also covers launches without parallel compilation.
  let primed=false
  mesh.onAfterRender=()=>{primed=true;if(!mesh.count)mesh.visible=false}
  mesh.frustumCulled=false;mesh.count=0
  group.add(mesh)
  const rings=Array.from({length:limit},()=>({life:0}))
  let cursor=0,count=0
  function impact(p,width){
    // Contacts along one joint feed the same wave rather than producing a
    // stack of opaque white circles at nearly the same position.
    for(const a of rings){
      if(a.life>0&&a.age<.27&&(a.x-p.x)**2+(a.z-p.z)**2<11){
        a.force=Math.min(1.7,a.force+.13)
        return
      }
    }
    const a=rings[cursor]
    if(!a.life)count++
    cursor=(cursor+1)%limit
    a.x=p.x;a.z=p.z;a.y=p.y+.058
    a.force=Math.min(1.68,.64+width*.084)
    a.age=0;a.life=1.09+a.force*.61
    a.angle=p.x*3.1+p.z*.48
  }
  function update(dt){
    if(!count)return
    let n=0
    for(const a of rings){
      if(!a.life)continue
      a.age+=dt
      const f=a.age/a.life
      if(f>=1){a.life=0;count--;continue}
      const r=a.force*(.61+5.25*(1-(1-f)**2))
      const rise=Math.min(1,a.age*12)*Math.exp(-a.age*3.7)
      const height=.015+rise*a.force*3.74
      scale.set(r,height,r*.87)
      matrix.makeRotationY(a.angle+f*.23).scale(scale).setPosition(a.x,a.y,a.z)
      mesh.setMatrixAt(n,matrix)
      mesh.setColorAt(n++,ink.setScalar((1-f)**2.41*1.25))
    }
    mesh.count=n;mesh.visible=n>0
    if(n)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  function reset(){
    for(const wave of rings)wave.life=0
    count=cursor=mesh.count=0
    mesh.visible=!primed
  }
  return {impact,update,reset,get active(){return count}}
}
