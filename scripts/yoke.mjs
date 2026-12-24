import {Scene,PerspectiveCamera,Vector3,Matrix4} from 'three'
import {createHero} from '../src/hero.js'
import {strict as assert} from 'node:assert'
const hero=createHero(new Scene()),v=new Vector3()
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
 for(const [name,list] of Object.entries(groups)){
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

// #909, top of each rigid surface in the 960 x 540 reference. Points
// are picked in the 1920 x 1080 original and expressed at half scale.
// At the shoulder seam both guards and the chest can be in silhouette.
const marks=[[271,348],[284,338],[303,328],[321,319],[340,311],[359,303],[378,294],[387,300],
 [397,289],[406,284],[421,279],[432,275],[444,270],[451,263],[459,254],
 [604,244],[610,248],[618,255],[627,266],[638,274],[650,279],[664,285],[676,290],[684,311],
 [694,304],[703,302],[718,309],[739,318],[760,327],[775,335],[786,340],[799,352]]
const samples=marks.map(([x,goal])=>{
   const u=x*scale+x0
   let y=Infinity
   for(const {pts,idx} of [...meshes.torso,...meshes.arms])for(let i=0;i<idx.length;i+=3){
     let a=pts[idx[i+2]]
     for(let j=0;j<3;j++){
       const b=pts[idx[i+j]]
       if((a[0]<=u)!==(b[0]<=u))y=Math.min(y,(a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0])-y0)/scale)
       a=b
     }
   }
   assert(Number.isFinite(y))
   return [x,goal,+y.toFixed(2),+(y-goal).toFixed(2)]
})
const mean=samples.reduce((s,p)=>s+Math.abs(p[3]),0)/samples.length
assert(samples.length===32&&mean<2.1&&samples.every(p=>Math.abs(p[3])<=8),'Collar or guard drift in #909')
console.log('YOKE OK',samples.map(([x,,,d])=>x+':'+Math.round(d)).join(' '),'mean',mean)
}
