import {salvage29} from './salvage29.js'
import * as T from 'three'
import {roundRides} from './round26.js'

const V=T.Vector3,pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos
const navy=0x143348,teal=0x13878a,aqua=0x44dad3,red=0xe33932,
 wine=0x831d2a,ivory=0xffebbd,gold=0xf5ab39,light=0xffdf8f,blue=0x28528c
// Drawn once in metres. The same coordinates are used for excavated tiles,
// so the trim stays registered when a shot cuts through a plaza.
export function boardwalk(city){
  const c=document.createElement('canvas')
  c.width=2048;c.height=1024
  const g=c.getContext('2d'),s=2048/398
  g.setTransform(s,0,0,s,407*s,1236*s)
  function rect(x,z,w,d,col){g.fillStyle=col;g.fillRect(x,z,w,d)}
  function disk(x,z,r,col){g.fillStyle=col;g.beginPath();g.arc(x,z,r,0,tau);g.fill()}
  rect(-407,-1236,398,199,'#ad8b71')
  for(let i=0;i<195;i++){
    const z=-1236+1.04*i
    rect(-407,z,400,.94,['#cfa986','#c7a687','#c09a79','#d1ac8e'][i%4])
    for(let j=0;j<68;j++)rect(-407+j*6+i%3*2,z,.085,1,'#775445')
  }
  rect(-400,-1217,166,153,'#658659')
  for(let i=0;i<900;i++)disk(-391+(i*43.1)%148,-1209+(i*28.88)%131,2+i%8,i%2?'#547848':'#6d8a52')
  rect(-342,-1093,50,37,'#a7886f')
  for(const z of [-1224,-1141,-1054])for(const [w,col] of [[13,'#78483a'],[12.4,'#e7c296'],[10.7,'#ad5441'],[9.8,'#d7ad8a']])rect(-407,z-w/2,399,w,col)
  for(const x of [-405,-208,-105,-14])for(const [w,col] of [[14,'#905140'],[13.2,'#efe0b3'],[11,'#248284'],[10.2,'#dab89d']])rect(x-w/2,-1236,w,210,col)
  for(const [x,z,r] of [[-64,-1095,26],[-151,-1095,32],[-151,-1178,32],[-56,-1178,28],[-208,-1054,14],[-208,-1141,18],[-105,-1141,10]]){
    for(const [k,col] of [[1,'#903d36'],[.98,'#f3d09a'],[.94,'#206364'],[.86,'#fff3c8'],[.84,'#ae6050'],[.79,'#eecc9f']])disk(x,z,k*r,col)
    for(let i=0;i<32;i++)disk(x+.9*r*cos(i*tau/32),z+.9*r*sin(i*tau/32),r*.019,'#f5d992')
    g.fillStyle='#ab4a32';g.beginPath()
    for(let i=0;i<32;i++){
      const radius=r*(i%2?.24:i%4?.5:.78)
      g.lineTo(x+radius*sin(i*tau/32),z+radius*cos(i*tau/32))
    }
    g.fill();disk(x,z,.2*r,'#195561');disk(x,z,.15*r,'#ffd177')
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  for(const [i,mat] of [city.pavement,city.divot].entries()){
    const before=mat.onBeforeCompile
    mat.customProgramCacheKey=()=> 'north-star-promenade-'+i
    mat.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer)
      shader.uniforms.pierMap={value:map}
      shader.fragmentShader='uniform sampler2D pierMap;\n'+shader.fragmentShader.replace('vec2 roadUv=streetCoord.xz/4.5;',`
        vec2 wharf=vec2((streetCoord.x+407.)/398.,(-streetCoord.z-1037.)/199.);
        vec3 paving=texture2D(pierMap,wharf).rgb;
        if(all(lessThan(abs(wharf-.5),vec2(.5)))) diffuseColor.rgb=mix(diffuseColor.rgb,paving,smoothstep(-.24,-.01,streetCoord.y));
        vec2 roadUv=streetCoord.xz/4.5;`)
    }
  }
}

export function midway(parent,hitbox){
  const box=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,10),ball=new T.SphereGeometry(1,10,7),post=new T.CylinderGeometry(1,1,1,40)
  const mat=new T.MeshStandardMaterial({roughness:.48,metalness:.22,vertexColors:true})
  const lit=new T.MeshBasicMaterial({vertexColors:true}),labels=[]
  const group=(parent,x=0,z=0)=>{const a=new T.Group();a.position.set(x,0,z);parent.add(a);return a}
  const up=new V(0,1,0),zero=new T.Quaternion(),m=new T.Matrix4(),v=new V(),col=new T.Color(),nm=new T.Matrix3()
  function batch(target){
    const layers=[[],[]]
    function part(shape,x,y,z,w,h,d,c,q=zero,glow=false){
      m.compose(new V(x,y,z),q,new V(w,h,d))
      layers[+glow].push({shape,m:m.clone(),c})
    }
    function finish(instances=0){
      const meshes=[]
      layers.forEach((list,k)=>{
        if(!list.length)return
        const n=list.reduce((a,b)=>a+b.shape.attributes.position.count,0)
        const p=new Float32Array(3*n),no=new Float32Array(3*n),rgb=new Uint8Array(3*n),idx=[]
        let base=0
        for(const {shape,m,c} of list){
          col.set(c);nm.getNormalMatrix(m)
          const {position,normal}=shape.attributes
          for(let i=0;i<position.count;i++){
            const start=(base+i)*3
            v.fromBufferAttribute(position,i).applyMatrix4(m).toArray(p,start)
            v.fromBufferAttribute(normal,i).applyNormalMatrix(nm).toArray(no,start)
            rgb[start]=Math.round(col.r*255);rgb[start+1]=Math.round(col.g*255);rgb[start+2]=Math.round(col.b*255)
          }
          for(const j of shape.index.array)idx.push(j+base)
          base+=position.count
        }
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(no,3))
        g.setAttribute('color',new T.BufferAttribute(rgb,3,true));g.setIndex(idx)
        const material=k?lit:mat
        const obj=instances?new T.InstancedMesh(g,material,instances):new T.Mesh(g,material)
        if(instances)obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
        obj.receiveShadow=obj.castShadow=!k;target.add(obj)
        meshes.push(obj)
      })
      return meshes
    }
    const b=(x,y,z,w,h,d,c,yaw=0,glow=false)=>part(box,x,y,z,w,h,d,c,new T.Quaternion().setFromAxisAngle(up,yaw),glow)
    const cyl=(x,y,z,r,h,c,glow=false)=>part(r>=3?post:rod,x,y,z,r,h,r,c,zero,glow)
    function beam(x,y,z,X,Y,Z,r,c,glow=false){
      const axis=new V(X-x,Y-y,Z-z),len=axis.length()
      if(len>.0001)part(rod,(x+X)*.5,(y+Y)*.5,(z+Z)*.5,r,len,r,c,new T.Quaternion().setFromUnitVectors(up,axis.normalize()),glow)
    }
    const orb=(x,y,z,r,c,glow=false)=>part(ball,x,y,z,r,r,r,c,zero,glow)
    return {part,b,cyl,beam,orb,finish}
  }
  function sign(x,y,z,w,h,title,background,ink='#fff2bf',yaw=0){
    labels.push({x,y,z,w,h,title,background,ink,yaw})
  }
  // Art deco gate, twin ticket offices and three pairs of promenade fins.
  const pieces={}
  const gate=group(parent),a=batch(gate),{b,beam,cyl,orb}=a
  const X=-208,Z=-1041
  for(const side of [-1,1]){
    const x=X+side*17
    b(x,7,Z,3.8,14,4.4,navy)
    hitbox(x,7,Z,4,14,4.4,'gate')
    for(let k=-1;k<=1;k++){
      const h=19-2*Math.abs(k)
      b(x+k*1.14,h/2,Z,1.05,h,4.5,k===0?red:teal)
      b(x+k*1.14,h/2,Z+2.3,.22,h-.6,.16,light,0,true)
      b(x+k*1.14,h,Z,1.18,.4,4.8,gold)
    }
    for(const y of [.6,3.2,12.2,14.4])b(x,y,Z,4.4,.48,4.95,gold)
    orb(x,20.1,Z,1.02,light,true);cyl(x,22,Z,.1,3,gold)
    for(let k=0;k<4;k++){
      const z=Z-21-k*35,u=X+side*9.5
      cyl(u,5,z,.15,10,navy);cyl(u,.6,z,.37,1.2,gold)
      hitbox(u,5,z,.32,10,.32,'gate')
      b(u+side*1.4,7.3,z,2.7,4.7,.1,k%2?red:teal)
      b(u+side*1.4,5.3,z,2.76,.25,.13,gold)
      orb(u,10,z,.42,light,true)
      if(k<3){
        for(let l=0;l<12;l++){
          const y=j=>9.5-2.7*sin(j*pi/12)
          beam(u,y(l),z-l*35/12,u,y(l+1),z-(l+1)*35/12,.05,navy)
          orb(u,y(l)-.17,z-l*35/12,.17,l%3?light:aqua,true)
        }
      }
    }
  }
  b(X,13.3,Z,34,5.7,2.1,navy)
  hitbox(X,13.3,Z,34,5.7,2.1,'gate')
  sign(X,13.4,Z+1.09,29,4.32,'NORTHSTAR PIER','#102d43')
  for(const y of [10.45,16.22]){
    b(X,y,Z,35,.46,2.45,gold)
    for(let k=-20;k<=20;k++)orb(X+k*.765,y,Z+1.24,.15,light,true)
  }
  for(let i=0;i<3;i++)b(X,16.73+i*.52,Z,23-6*i,.58,1.6,i===1?gold:teal)
  for(let j=0;j<16;j++){
    const dot=k=>[X+sin(pi*k/8)*(k%2?1.18:k%4?2.36:4.2),19.6+cos(pi*k/8)*(k%2?1.18:k%4?2.36:4.2),Z+.56]
    beam(...dot(j),...dot(j+1),.29,gold,true);beam(X,19.6,Z+.56,...dot(j),.25,light,true)
  }
  orb(X,19.6,Z+.75,.98,ivory,true)
  a.finish()
  const market=group(parent),shops=batch(market)
  {
  const {b,orb,cyl}=shops
  for(const [x,z,w,c,title] of [
    [-238,-1043,14,teal,'RIPTIDE  <'],[-178,-1043,14,red,'SUNDIAL  >'],
    [-366,-1071,17,red,'HOT DOGS'],[-269,-1071,18,blue,'ARCADE'],
    [-65,-1157,16,teal,'SALT WATER TAFFY'],[-46,-1157,14,red,'SODA'],
    [-179,-1210,15,teal,'PHOTO LAB'],[-125,-1210,15,blue,'SOUVENIRS'],
    [-131,-1064,16,red,'FUNNEL CAKES'],[-53,-1064,15,teal,'ICE CREAM']
  ]){
    for(let tier=0;tier<3;tier++){
      const y=tier*1.18+.59
      b(x,y,z,w,1.18,6,c)
      b(x,y+.53,z+3.03,w,.052,.095,gold)
    }
    for(const side of [-1,1]){
      const u=x+side*(w*.5-.25)
      b(u,1.73,z+3.07,.26,3.46,.24,ivory)
      b(u,2.83,z+3.24,.49,.59,.22,navy)
      b(u,2.83,z+3.36,.34,.45,.05,light)
    }
    hitbox(x,2.98,z,w,5.96,6,'market')
    b(x,2.02,z+3,w-.5,1.96,.14,navy);b(x,1.1,z+3.33,w+.33,.15,.86,ivory)
    for(let i=0;i<10;i++){
      const u=x+w*((i+.5)/10-.5)
      b(u,3.92,z,w/10+.01,.74,7.92,i%2?ivory:c)
      b(u,3.43,z+3.85,w/10,.39,.2,i%2?ivory:c)
      b(u,1.36,z+3.2,.36,.4,.32,[gold,teal,light,red][i%4])
      if(i%2)cyl(u,2,z+3,.079,2.44,gold)
    }
    b(x,5,z,w*.88,1.9,.37,navy)
    sign(x,5,z+.198,w*.85,1.68,title,'#153346')
    for(const t of [-1,1])orb(x+t*w*.44,5,z,.32,light,true)
  }
  // Picnic furniture, timber benches and striped parasols.
  for(const [x,z] of [[-43,-1196],[-69,-1196],[-43,-1175],[-69,-1175],[-247,-1084],[-381,-1083],[-87,-1066]]){
    cyl(x,1.93,z,.084,3.86,navy);cyl(x,1,z,1.8,.15,ivory)
    for(let j=0;j<10;j++)shops.part(new T.CylinderGeometry(.13,1,1,2,1,false,j*tau/10,tau/10),x,3.58,z,3.4,1.34,3.4,j%2?ivory:x%2?red:teal)
    for(const dir of [-1,1]){
      b(x,.59,z+dir*2.15,3.2,.12,.58,red)
      for(const s of [-1,1])b(x+s*1.22,.3,z+dir*2.15,.22,.59,.56,navy)
    }
  }
  for(let i=0;i<5;i++){
    const x=-390+74*i
    for(const k of [-1,1]){
      const u=x+k*9
      b(u,.55,-1047,5,.25,.79,navy)
      for(const y of [.87,1.14])b(u,y,-1046.68,5,.21,.16,gold)
      for(const p of [-1,1])b(u+p*2,.55,-1046.7,.17,1.09,.59,navy)
    }
  }
  // Long planters frame pedestrian lanes without blocking cross paths.
  const sprig=new T.IcosahedronGeometry(1,0),sprigs=sprig.attributes.position.count
  sprig.setIndex(Array.from({length:sprigs},(_,i)=>i))
  const {part,beam}=shops
  function border(x,z,across,l){
    hitbox(x,.5,z,across?l:2.4,1,across?2.4:l,'market')
    const bed=(h,w,d,color)=>b(x,h,z,across?l:w,d,across?w:l,color)
    bed(.37,2.38,.74,navy);bed(.66,2.58,.16,gold);bed(.82,2.29,.21,0x346847)
    for(let i=0;i<l;i++){
      const dx=x+(across?i-l*.5+.5:.5*sin(i)),dz=z+(across?.5*sin(i):i-l*.5+.5)
      part(sprig,dx,1.1,dz,1,.65+sin(i)*.14,1,[0x388854,0x589747,0x478439][i%3])
      for(const k of [-1,1])part(sprig,dx+k*.36,1.56,dz+.24*cos(i),.31,.27,.25,[ivory,red,gold][(i+2+k)%3])
    }
    for(const k of [-1,1]){
      const u=x+(across?l*.47*k:0),v=z+(across?0:l*.47*k)
      hitbox(u,2.25,v,.28,4.5,.28,'market')
      shops.cyl(u,2.22,v,.135,4.44,navy);shops.cyl(u,4.08,v,.31,.52,gold)
      orb(u,4.65,v,.56,light,true)
    }
  }
  for(const z of [-1081,-1119,-1161,-1198])for(const x of [-222,-194,-95,-32])border(x,z,false,14)
  for(const x of [-173,-132,-66])border(x,-1128,true,17)
  for(const x of [-357,-294,-247])border(x,-1216,true,25)
  for(const x of [-380,-328,-286,-258,-84,-116,-50])border(x,-1044,true,13)
  hitbox(-208,.975,-1234,384,1.95,.16,'market')
  // Brass railings and posts on the ocean side.
  for(let i=0;i<=96;i++){
    const u=-400+4*i
    shops.cyl(u,.95,-1234,.108,1.9,teal)
    if(i%4===0)orb(u,2.15,-1234,.29,light,true)
  }
  for(const h of [.48,1.06,1.82])b(-208,h,-1234,384,.112,.128,h>1.3?gold:navy)
  // A striped harbour light rises out of the cafe court.
  const tower=group(parent,-56,-1178),l=batch(tower)
  for(let i=0;i<9;i++){
    const r=6-i*.314
    l.part(new T.CylinderGeometry(r-.314,r,3.54,24),0,1.77+i*3.54,0,1,1,1,i%2?ivory:red)
    if(i%2)for(let k=0;k<4;k++){
      const theta=k*pi*.5
      l.b(r*sin(theta),1.77+i*3.54,r*cos(theta),1.18,1.84,.22,navy,theta)
      l.b(r*sin(theta),.87+i*3.54,r*cos(theta),1.47,.16,.52,gold,theta)
    }
  }
  hitbox(-56,20.5,-1178,9.5,41,9.5,'tower')
  l.cyl(0,32,0,5.1,.94,navy);l.cyl(0,33.15,0,3.05,2,teal)
  l.cyl(0,36,0,2.28,3.8,light,true)
  l.part(new T.CylinderGeometry(.42,4,3.1,24),0,39.46,0,1,1,1,red)
  l.orb(0,41,0,.76,gold)
  for(let i=0;i<24;i++){
    const theta=i*pi/12,X=4.83*sin(theta),Z=4.83*cos(theta)
    l.cyl(X,33.15,Z,.077,1.64,navy)
    l.beam(X,34,Z,4.83*sin(theta+pi/12),34,4.83*cos(theta+pi/12),.11,gold)
    if(i%3===0)l.cyl(.55*X,36,.55*Z,.16,4.1,navy)
  }
  l.finish()
  shops.finish()
  pieces.tower=tower
  }
  const orbit=group(parent,-64,-1095),swings=group(parent,-151,-1095)
  const rides=roundRides(orbit,swings,{hitbox,group,batch,ball,rod,box,sign})
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=2048
  const g=canvas.getContext('2d'),geometry=new T.BufferGeometry(),p=[],uv=[],idx=[]
  let top=0
  for(const {x,y,z,w,h,title,background,ink,yaw} of labels){
    const height=top?128:320
    g.fillStyle=background;g.fillRect(0,top,2048,height)
    g.textBaseline='middle';g.fillStyle=ink
    g.font='900 '+height*.91+'px Arial'
    const tw=g.measureText(title).width
    g.save();g.translate(64,top+height*.535);g.scale(1920/tw,1);g.fillText(title,0,0);g.restore()
    const offset=p.length/3
    for(const j of [-1,1])for(const i of [-1,1]){
      p.push(x+.5*w*i*cos(yaw),y+.5*h*j,z-.5*w*i*sin(yaw))
      uv.push(i<0?.003:.997,1-(top+(j<0?height-3:3))/2048)
    }
    idx.push(offset,offset+1,offset+2,offset+1,offset+3,offset+2)
    top+=height
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(idx)
  const letters=new T.CanvasTexture(canvas);letters.colorSpace=T.SRGBColorSpace;letters.anisotropy=4
  const signs=new T.MeshBasicMaterial({map:letters}),main=geometry.clone()
  main.setDrawRange(0,6)
  // Two marquees reuse the boardwalk letter atlas. Their vertices are local
  // to the ride so each sign also follows its own collapse.
  for(const [i,target] of [orbit,swings].entries()){
    const n=labels.length-2+i,fascia=new T.BufferGeometry()
    fascia.setAttribute('position',new T.Float32BufferAttribute(p.slice(n*12,n*12+12),3))
    fascia.setAttribute('uv',new T.Float32BufferAttribute(uv.slice(n*8,n*8+8),2))
    fascia.setIndex([0,1,2,1,3,2])
    target.add(new T.Mesh(fascia,signs))
  }
  geometry.setDrawRange(6,idx.length-18)
  gate.add(new T.Mesh(main,signs));market.add(new T.Mesh(geometry,signs))

  Object.assign(pieces,{gate,market,swings,orbit})
  const broken=new Set(),fragments=salvage29(parent,(x,z)=>parent.parent.parent.userData.ground?.(x,z)??0)
  return {
    fragments:fragments.stats,
    chip(key,position,stage,trim){
      // Secondary trusses and electric strips can fail before the track.
      // Moving seat buffers and main supports remain intact until collapse.
      const band=stage===1?4.8:9.6
      const select=q=>q.distanceToSquared(position)<band*band
      if(trim){
        for(const m of trim)fragments.split(m,position,select,null,2)
      }else{
        pieces[key]?.traverse(o=>{
          if(o.isMesh&&!o.isInstancedMesh)
            fragments.split(o,position,q=>select(q)&&(stage===2||q.y>=position.y||o.material.isMeshBasicMaterial),null,2)
        })
      }
    },
    collapse(key,box,cut=-Infinity){
      const part=pieces[key]
      if(!part||broken.has(key))return false
      if(key==='market'||key==='gate'||key==='tower'){
        const center=box.getCenter(new V()),half=box.getSize(new V()).multiplyScalar(.5)
        const inside=p=>p.y>=cut&&p.y>=box.min.y-.45&&(key==='tower'||
          Math.abs(p.x-center.x)<half.x+.52&&Math.abs(p.z-center.z)<half.z+1.12)
        part.traverse(o=>{if(o.isMesh)fragments.split(o,center,inside,null,3)})
        return true
      }
      broken.add(key)
      part.userData.age=0;part.userData.before29=[]
      part.traverse(o=>{if(o.isMesh)part.userData.before29.push([o,o.visible])})
      const middle=part.position.clone()
      middle.y=key==='tower'?18:7
      if(key==='gate')middle.set(-208,9,-1043)
      part.updateWorldMatrix(true,true)
      part.traverseVisible(o=>{
        if(!o.isMesh||o.isInstancedMesh)return
        fragments.split(o,middle,()=>true,null,7,false)
        o.visible=false
      })
      // Seats share matrices between tiers and materials. Keep their colour,
      // rotation and spacing while the moving frame tips onto the plaza.
      return true
    },
    reset(){
      for(const key of broken){
        const part=pieces[key]
        for(const [mesh,flag] of part.userData.before29??[])mesh.visible=flag
        part.userData.before29=null
        const seen=new Set()
        part.traverse(o=>{
          if(!o.userData.start29)return
          if(!seen.has(o.instanceMatrix)){
            o.instanceMatrix.array.set(o.userData.start29);o.instanceMatrix.needsUpdate=true
            seen.add(o.instanceMatrix)
          }
          delete o.userData.start29
        })
      }
      broken.clear();fragments.reset()
      rides.orbit.reset();rides.swings.reset()
    },
    rides,
    update(dt,dusk,near=true){
      lit.color.setScalar(.96+dusk*1.85)
      if(!broken.has('orbit'))rides.orbit.update(dt,near)
      if(!broken.has('swings'))rides.swings.update(dt,near)
      fragments.update(dt)
      for(const key of broken){
        const part=pieces[key]
        if(part.userData.age>=5)continue
        const t=part.userData.age+=dt
        const done=new Set()
        part.traverseVisible(o=>{
          if(!o.isInstancedMesh||done.has(o.instanceMatrix))return
          done.add(o.instanceMatrix)
          const base=o.userData.start29??(o.userData.start29=o.instanceMatrix.array.slice())
          for(let i=0;i<o.count;i++){
            const age=Math.max(0,t-(i%5)*.064)
            m.fromArray(base,i*16)
            const x=m.elements[12],y=m.elements[13],z=m.elements[14]
            const k=Math.min(1,age*.82),slide=k*(2-k)
            const landing=Math.sqrt(Math.max(0,y-.77)/10)
            const after=Math.max(0,age-landing)
            const level=Math.max(.77,y-10*age*age)+Math.max(0,after*(landing*.36-after)*9.81)
            m.multiply(new T.Matrix4().makeRotationZ(slide*(i%2?1.18:-1.34)))
            o.setMatrixAt(i,m.setPosition(x+Math.sin(i*17)*slide*3,level,z+Math.cos(i*13)*slide*3))
          }
          o.instanceMatrix.needsUpdate=true
        })
      }
    }
  }
}
