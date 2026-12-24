import * as T from 'three'

// One static batch per station. The walkers follow the same path as the
// ropes, and each set of barriers can disappear with its own attraction.
export function queueRails(parent,s,collision){
  const root=new T.Group(),parts=[],navy=0x143348,brass=0xf5b54e,cream=0xffefc6
  const p=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion(),scale=new T.Vector3()
  const items=s.queue.nodes,up=new T.Vector3(0,1,0)
  function bar(x,y,z,w,h,d,c,rot=0){
    m.compose(p.set(x,y,z),q.setFromAxisAngle(up,rot),scale.set(w,h,d))
    parts.push([m.clone(),c])
  }
  function rope(a,b){
    const len=a.distanceTo(b),n=Math.max(1,Math.ceil(len/2.5))
    const dx=b.x-a.x,dz=b.z-a.z
    const yaw=Math.atan2(-dz,dx)
    for(const k of [-.78,.78]){
      if(collision){
        const edge=v=>new T.Vector3(v.x+k*dz/len,.65,v.z-k*dx/len)
        for(const y of [.39,.94])collision.strut(edge(a).setY(y),edge(b).setY(y),.1,s.key)
      }
      let last
      for(let j=0;j<=n;j++){
        const x=a.x+dx*j/n+k*dz/len,z=a.z+dz*j/n-k*dx/len
        bar(x,.06,z,.38,.12,.38,navy)
        bar(x,.56,z,.108,1,.108,navy)
        bar(x,1.1,z,.17,.16,.17,brass)
        if(last){
          const u=(last[0]+x)*.5,v=(last[1]+z)*.5
          bar(u,.947,v,len/n,.091,.077,s.color,yaw)
          bar(u,.51,v,len/n,.056,.055,brass,yaw)
        }
        last=[x,z]
      }
    }
  }
  for(let i=1;i<items.length;i++)rope(items[i-1],items[i])
  const {x,z}=s.front
  if(collision){
    for(const k of [-1,1])collision.fixture(x+1.77*k,1.49,z-.78,.16,2.98,.16,s.key)
    collision.fixture(x,3.04,z-.68,4.17,.37,2.84,s.key)
    collision.fixture(x+1.83,.67,z+.31,.74,1.34,.76,s.key)
  }
  for(const k of [-1,1]){
    bar(x+1.77*k,1.49,z-.78,.15,2.98,.15,navy)
    bar(x+1.77*k,1.9,z-.78,.22,.21,.21,brass)
  }
  // Scalloped canopy and an illuminated reader beside the attendant.
  for(let j=0;j<10;j++){
    const u=x+(j-4.5)*.417,c=j%2?s.color:cream
    bar(u,3.12,z-.68,.417,.2,2.84,c)
    bar(u,2.88,z+.684,.417,.37,.14,c)
  }
  bar(x+1.83,.56,z+.31,.65,1.12,.66,s.color)
  bar(x+1.83,1.14,z+.31,.74,.1,.76,brass)
  bar(x+1.83,1.25,z+.31,.49,.18,.39,navy)
  bar(x+1.83,1.28,z+.52,.35,.08,.063,0x58ffbc)
  const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({metalness:.18,roughness:.58}),parts.length)
  parts.forEach(([matrix,col],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,new T.Color(col))})
  batch.receiveShadow=true;batch.castShadow=true;root.add(batch)
  const card=document.createElement('canvas');card.width=512;card.height=128
  const c=card.getContext('2d')
  c.fillStyle='#15364b';c.fillRect(0,0,512,128)
  c.strokeStyle='#ffcb73';c.lineWidth=7;c.strokeRect(5,5,502,118)
  c.textAlign='center';c.textBaseline='middle';c.font='900 72px Arial';c.fillStyle='#ffefcb'
  c.fillText('TICKETS',256,68)
  const tex=new T.CanvasTexture(card);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  const sign=new T.Mesh(new T.PlaneGeometry(3.21,.803),new T.MeshBasicMaterial({map:tex}))
  sign.position.set(x,3.29,z+.786);root.add(sign)
  root.name=s.key+' / admission'
  parent.add(root)
  return root
}
