import * as T from 'three'
const V=T.Vector3
// The air gates follow two avenues and the open river channel.
const locations=[[0,69,192],[0,46,68],[0,40,-89],[0,55,-196],[104,51,-196],[208,35,-196],[208,17,-92],[208,5,0],[91,4,0],[0,3,0],[-100,4,0],[-208,12,0],[-208,30,92],[-208,56,196],[-208,76,300],[-104,80,300],[0,80,300]]
export function makeCourse(scene){
 const gates=locations.map(p=>new V(...p))
 const plane=new T.Group()
 const material=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,toneMapped:false,depthWrite:false,side:T.DoubleSide})
 const shape=(r,thick,color,alpha,amt=Math.PI*2,rot=0)=>{
  let mesh=new T.Mesh(new T.TorusGeometry(r,thick,6,80,amt),material(color,alpha))
  mesh.rotation.z=rot;plane.add(mesh)
 }
 shape(1,.027,0xff7625,1);shape(.96,.008,0xffffdd,1)
 for(let j=0;j<4;j++)shape(1.07,.012,0xffe6b0,1,.96,j*Math.PI/2)
 const next=new T.Mesh(new T.TorusGeometry(1,.02,6,80),material(0xffbc68,.6))
 scene.add(plane,next)
 const race=document.getElementById('race'),marker=document.getElementById('marker')
 let i=-1,seconds=0,prev=new V()
 function clear(){plane.visible=false;next.visible=false;i=-1;race.textContent='';marker.textContent=''}
 function start(pos){clear();i=0;seconds=0;prev.copy(pos)}
 function update(dt,pos,camera,notify,ping){
  if(i<0)return
  seconds+=dt
  let g=gates[i]
  const catchR=g.y<=6?6.8:10
  const closest=new T.Line3(prev,pos).closestPointToPoint(g,true,new V())
  if(closest.distanceTo(g)<catchR&&dt>0){
    i++;ping()
    if(i===gates.length){
      const result=seconds.toFixed(2)
      clear();notify('Finish   /   '+result+' s',6)
      return
    }
    g=gates[i]
  }
  prev.copy(pos)
  plane.visible=true;plane.position.copy(g);plane.lookAt(camera.position)
  plane.scale.setScalar(g.y<=6?6.8:10)
  plane.rotateZ(seconds*.55)
  next.visible=i<gates.length-1
  if(next.visible){next.position.copy(gates[i+1]);next.lookAt(camera.position);next.scale.setScalar(next.position.y<=6?6.8:10)}
  race.textContent='GATE  '+(i+1)+' / '+gates.length+'    ·    '+seconds.toFixed(1)+' s'
  const point=g.clone().applyMatrix4(camera.matrixWorldInverse)
  const behind=point.z>=0
  if(behind)point.z=-.01
  point.applyMatrix4(camera.projectionMatrix)
  const limit=Math.max(1,Math.abs(point.x)/.89,Math.abs(point.y)/.69)
  if(behind&&Math.abs(point.x)<.1)point.x=.86
  marker.style.left=(50+50*point.x/limit)+'%'
  marker.style.top=(50-50*point.y/limit-(limit===1?8:0))+'%'
  marker.textContent=(behind?'↩ ':'')+Math.round(g.distanceTo(pos))+' m'
 }
 clear()
 return {start,clear,update,get active(){return i>=0},get index(){return i},gates}
}
