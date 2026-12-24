import * as T from 'three'
import {offshore} from './coast29.js'
const V=T.Vector3,{abs,min,max}=Math
const center=-1116
const damX=858
export function works(scene){
  const blocks=[],bays=[],falling=[],leaks=[]
  const matrix=new T.Object3D(),vec=new V(),ray=new T.Ray(),test=new T.Box3()
  const flood=scene.userData.flood={level:-5.02,head:46,front:0,open:0}
  const stone=0x9a968c,wall=0x667680,rail=0x253442,amber=0xf5b446,blue=0x266b88
  function section(x,y,z,w,h,d,limit,group){
    const b={x,y,z,limit,group,load:0,stage:0,items:[],
      box:new T.Box3().setFromCenterAndSize(new V(x,y,z),new V(w,h,d))}
    blocks.push(b)
    return (dx,dy,dz,w,h,d,c,stage=3)=>b.items.push({p:new V(x+dx,y+dy,z+dz),size:new V(w,h,d),c,stage})
  }
  for(let i=0;i<18;i++){
    const z=center+(i-8.5)*12
    const bay=[]
    bays.push(bay)
    for(let j=0;j<5;j++){
      const y=.5+11*j,w=24-j*3
      const add=section(damX,y,z,w,11,12,114,'dam')
      bay.push(blocks.at(-1))
      add(0,0,0,w-.06,10.94,11.93,i%2?stone:0x8c928e)
      for(const sign of [-1,1]){
        add(-w/2-.62,0,sign*5.49,1.35,11,.83,wall,2)
        add(-w/2-.21,0,sign*4.6,.48,10.9,.26,amber,1)
      }
      add(-w/2-.15,-4.55,0,.49,.5,11,rail,1)
      if(j===3||j===1){
        add(-w/2-.21,0,0,.57,7.8,7.2,blue,2)
        for(let l=0;l<9;l++)add(-w/2-.56,l*.79-3.1,0,.25,.25,7.2,rail,1)
      }
    }
    const add=section(damX,51.25,z,16,2.5,12,68,'deck')
    bay.push(blocks.at(-1))
    add(0,0,0,16,2.5,11.98,rail)
    for(const s of [-1,1]){
      add(s*7.7,1.78,0,.53,1.1,12,stone,2)
      add(s*7.7,2.4,0,.62,.18,12,amber,1)
      add(s*5.7,1.27,0,.19,.04,12,0xfff0c2)
      if(i%3===0){
        add(s*7,4.4,0,.26,6.6,.26,wall,2)
        add(s*6.4,7.54,0,1.62,.34,.58,0xffcf70,1)
      }
    }
    add(0,1.28,0,.23,.055,6,amber)
  }
  // An elevated pool, enclosed by abutments on the other three sides.
  const pool=new T.Mesh(new T.PlaneGeometry(300,216),new T.MeshStandardMaterial({color:0x186181,roughness:.31,metalness:.38}))
  pool.rotation.x=-Math.PI/2;pool.position.set(1014,46,center);scene.add(pool)
  for(const s of [-1,1]){
    const a=section(1004,21,center+s*115,332,62,14,Infinity,'rim')
    a(0,0,0,332,62,14,wall);a(0,31.2,0,331,.5,13,rail)
  }
  section(1170,21,center,12,62,216,Infinity,'rim')(0,0,0,12,62,216,wall)
  // Two covered city roads. The shoulders clear both carriageways.
  for(const [x,z] of [[312,456],[-416,-560]]){
    for(let i=-3;i<=3;i++){
      const q=z+8*i
      const roof=section(x,6.69,q,19,1.14,8,68,'tunnel')
      roof(0,0,0,19,1.14,7.99,wall)
      roof(0,.61,0,17,.14,7.9,rail,2)
      for(const s of [-1,1]){
        roof(4.2*s,-.6,0,.3,.1,6.96,0xffe6bc,1)
        if(abs(i)===3)roof(s*4.25,0,Math.sign(i)*4.05,3.8,.47,.12,0x3cbda2,1)
        const a=section(x+9*s,3.06,q,.95,6.12,8,58,'tunnel')
        a(0,0,0,.92,6.12,7.97,stone)
        a(-s*.5,-1.16,0,.13,.51,8,blue,2)
        a(-s*.48,-2.61,0,.28,.9,8,rail)
        a(-s*.53,0,-3.8,.2,6.1,.35,wall,2)
        a(-s*.56,-.63,0,.22,.11,8,amber,1)
      }
    }
  }
  const parts=blocks.flatMap(b=>b.items)
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.76}),parts.length)
  mesh.name='East spillway and road galleries';mesh.castShadow=mesh.receiveShadow=true
  scene.add(mesh)
  function put(a){
    matrix.position.copy(a.p);matrix.scale.copy(a.size)
    matrix.rotation.set(0,0,0)
    matrix.updateMatrix();mesh.setMatrixAt(a.id,matrix.matrix)
  }
  parts.forEach((a,i)=>{a.id=i;put(a);mesh.setColorAt(i,new T.Color(a.c))})
  const foam=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xbce9ff,transparent:true,opacity:.68,depthWrite:false}),720)
  foam.count=0;foam.frustumCulled=false;scene.add(foam)
  let time=0
  function detach(b,stage){
    for(const a of b.items)if(a.stage<=stage&&a.stage>b.stage){
      const f=a.id*5.211
      falling.push({a,p:a.p.clone(),v:new V(-5-4*Math.sin(f),1+2*Math.cos(f),3*Math.sin(f*3)),age:0})
    }
    if(stage===3&&b.group==='dam'){
      leaks.push(b);flood.open=leaks.length
    }
    b.stage=stage
  }
  function damage(p,r){
    let n=0
    for(const b of blocks){
      if(b.stage===3||!isFinite(b.limit)||b.box.distanceToPoint(p)>r+.35)continue
      b.load+=r*r;n++
      detach(b,min(3,Math.floor(b.load*3/b.limit)))
    }
    for(const bay of bays){
      for(let j=0;j<5;j++)if(bay[j].stage===3&&bay[j+1].stage<3){
        if(j===4||j>0&&bay[j-1].stage===3)for(let k=j+1;k<6;k++)detach(bay[k],3)
      }
    }
    return n
  }
  function cast(o,d,limit,r){
    if(limit<22&&abs(o.x-312)>34&&abs(o.x+416)>34&&o.x<800)return null
    ray.set(o,d)
    let hit=null
    for(const b of blocks){
      if(b.stage===3)continue
      test.copy(b.box).expandByScalar(r)
      if(!ray.intersectBox(test,vec))continue
      const distance=vec.distanceTo(o)
      if(distance>=limit)continue
      const normal=new V()
      for(const k of ['x','y','z']){
        if(abs(vec[k]-test.min[k])<.0001){normal[k]=-1;break}
        if(abs(vec[k]-test.max[k])<.0001){normal[k]=1;break}
      }
      hit={point:vec.clone(),distance,normal,works:b.group};limit=distance
    }
    return hit
  }
  function update(dt){
    if(!leaks.length&&!falling.length)return
    time+=dt
    if(leaks.length){
      const flow=leaks.reduce((a,b)=>a+Math.max(0,Math.min(1,(flood.head-b.y+5.5)/11)),0)
      flood.front=min(3300,flood.front+dt*93)
      flood.level=min(2.35,flood.level+dt*.56*Math.sqrt(flow))
      pool.position.y=flood.head=max(2.35,flood.head-dt*.17*Math.sqrt(flow))
      let n=0
      for(const b of leaks){
        if(flood.head<b.y-5.5)continue
        const height=min(flood.head,b.y+3)
        const drop=Math.sqrt(max(.1,(height-flood.level)/11))
        for(let i=0;i<min(72,720/leaks.length|0);i++){
          const a=i*11.37,u=(time/drop+i*.618)%1
          matrix.position.set(860-u*(28+6*Math.cos(a)),height-11*(u*drop)**2,b.z+Math.sin(a)*(4+u*3))
          matrix.scale.set(4+u*3,1+2*u,1.8+1.6*u)
          matrix.rotation.set(0,0,Math.atan2(22*drop*drop*u,28));matrix.updateMatrix()
          foam.setMatrixAt(n++,matrix.matrix)
        }
      }
      foam.count=n;foam.instanceMatrix.needsUpdate=true
    }
    for(let i=falling.length-1;i>=0;i--){
      const {a,p,v}=falling[i],t=falling[i].age+=dt
      v.y-=15*dt;p.addScaledVector(v,dt)
      matrix.position.copy(p);matrix.scale.copy(a.size)
      matrix.rotation.set(.31*t,Math.sin(a.id)*.62*t,t*.84)
      if(t>7||p.y< -23||!offshore(p.x,p.z)&&p.y<.3){
        matrix.scale.setScalar(0);falling.splice(i,1)
      }
      matrix.updateMatrix();mesh.setMatrixAt(a.id,matrix.matrix)
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  function reset(){
    for(const b of blocks)b.load=b.stage=0
    leaks.length=falling.length=foam.count=time=0
    flood.front=flood.open=0;flood.level=-5.02;pool.position.y=flood.head=46
    parts.forEach(put);mesh.instanceMatrix.needsUpdate=true
  }
  return {ray:cast,damage,update,reset,flood}
}