import {Scene,PerspectiveCamera,Vector3,Matrix4} from 'three'
import {createHero} from '../src/hero.js'
import {strict as assert} from 'node:assert'
const hero=createHero(new Scene()),v=new Vector3()
let total=0,count=0
{
 const zoom=1
 const time=(zoom?145:25)/30
 const camera=new PerspectiveCamera(34,1440/864,.01,1000)
 camera.position.set(0,1.13+.534*zoom,zoom?1.425:4.99)
 camera.rotation.set(-.002,0,0,'YXZ')
 camera.setViewOffset(1440,864,-.12*1440,(.05-.102*zoom)*864,1440,864)
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 hero.root.position.set(0,.028,0)
 hero.root.rotation.y=2.76+.045*Math.sin(time*.47)
 hero.update(1/30,{time,suit:0,showcase:true,inspection:zoom,fly:1})
 hero.root.updateMatrixWorld(true)
 const groups={head:[hero.head],torso:[hero.spine,hero.hip],arms:hero.limbs.flatMap(l=>[l.arm,l.guard,l.elbow,l.wrist,l.knuckles,l.tips]),legs:hero.limbs.flatMap(l=>[l.thigh,l.knee,l.boot])}
 const view=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const pixels=(p)=>[(p.x+1)*720,(1-p.y)*432]
 const light=pixels(v.set(0,.369,-.201).applyMatrix4(hero.spine.matrixWorld).applyMatrix4(view))
 const meshes={}
 for(const [name,list] of Object.entries({head:groups.head})){
   meshes[name]=[]
   for(const joint of list)for(const m of joint.children){
     if(!m.isMesh||m.material!==hero.material)continue
     const mat=new Matrix4().multiplyMatrices(view,m.matrixWorld),pos=m.geometry.attributes.position
     const pts=Array.from({length:pos.count},(_,i)=>pixels(v.fromBufferAttribute(pos,i).applyMatrix4(mat)))
     meshes[name].push({pts,idx:m.geometry.index.array})
   }
 }
 const crown=Math.min(...meshes.head.flatMap(m=>m.pts.map(p=>p[1])))
 const scale=(light[1]-crown)/(zoom?429:80)
 const x0=light[0]-scale*(zoom?515:450),y0=crown-scale*(zoom?42:160)

 // Corners of the lit openings, visor point, cheek edges and chin.
 // Measured independently of the 72 outer contour coordinates.
 const hull=hero.head.children.find(m=>m.isMesh&&m.material===hero.material)
 const mat=new Matrix4().multiplyMatrices(view,hull.matrixWorld)
 const vertices=Array.from({length:hull.geometry.attributes.position.count},(_,i)=>{
   const a=v.fromBufferAttribute(hull.geometry.attributes.position,i).clone()
   const [u,w]=pixels(v.copy(a).applyMatrix4(mat))
   return {id:hull.geometry.attributes.plateIndex.getX(i),x:a.x,y:a.y,z:a.z,u:(u-x0)/scale,v:(w-y0)/scale}
 })
 const points=[]
 const point=(tag,t,l,r)=>{if(!t)throw Error(tag);points.push([tag,l,r,+t.u.toFixed(2),+t.v.toFixed(2)])}
 const center=vertices.filter(t=>Math.abs(t.x)<.00001&&t.id===10&&t.z<-.132)
 point('peak',center.sort((a,b)=>b.y-a.y)[0],491,112)
 point('bridge',center.filter(t=>t.y>.099&&t.y<.14).sort((a,b)=>a.y-b.y)[0],491,151)
 point('chin',center.sort((a,b)=>a.y-b.y)[0],491,228)
 for(const s of [-1,1]){
    const side=vertices.filter(t=>t.x*s>.003), eye=side.filter(t=>t.id===8&&t.z<-.104)
    const outer=eye.filter(t=>Math.abs(t.x)>.056).sort((a,b)=>b.y-a.y)
    const inner=eye.filter(t=>Math.abs(t.x)<.026).sort((a,b)=>b.y-a.y)
    const marks=s<0?[[553,141],[552,151],[515,150],[514,160],[526,234]]:[[451,146],[452,155],[475,151],[475,161],[467,233]]
    for(const [i,t] of [outer[0],outer.at(-1),inner[0],inner.at(-1),side.filter(t=>t.id===10&&t.z<-.119).sort((a,b)=>a.y-b.y)[0]].entries())point('visor'+s+' / '+i,t,...marks[i])
 }
 const mean=points.reduce((sum,[,x,y,a,b])=>sum+Math.hypot(x-a,y-b),0)/points.length
 console.log(points,'mean offset in #909',mean)
 assert(points.length===13&&mean<3.1)
}
