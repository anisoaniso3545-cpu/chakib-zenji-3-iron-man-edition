// Project the unmodified production mesh into the two hangar views. Only
// translation and a uniform scale align game coordinates to the movie.
// Values are hand-read edges of the 960 × 540 copies, uncertain by 2–3 px.
import {Scene,PerspectiveCamera,Vector3,Matrix4} from 'three'
import {createHero} from '../src/hero.js'
import {strict as assert} from 'node:assert'
const full={
  head:[[168,450,481],[184,450,481],[195,452,480]],
  arms:[[224,424,519],[232,421,521],[240,421,521],[264,421,529],[288,411,529],[304,408,525],[328,403,524],[335,403,524]],
  torso:[[240,429,497],[264,436,496],[280,438,490],[296,436,489],[304,436,493]],
  legs:[[344,431,502],[368,431,502],[392,431,503],[416,432,514],[440,436,518],[464,435,518]]
}
const close={
 head:[[81,451,599],[117,442,609],[153,441,611],[189,447,601],[225,454,594]],
 arms:[[333,296,754],[351,267,801],[387,257,813],[423,250,816]],
 torso:[[279,439,633],[297,395,675],[333,386,688],[387,357,697],[423,345,708]]
}
const hero=createHero(new Scene()),v=new Vector3()
let total=0,count=0
// Read on the larger 1920 × 1080 copy. Separate legs here so the opening
// between the knees is measured independently of the stance width.
const greaves={left:[[350,432,461],[361,431,459],[372,431,457],[385,431,454],[398,431,457],[411,431,461],[425,432,463],[436,434,460],[447,435,458],[458,435,456]],right:[[350,468,503],[361,471,503],[372,474,503],[385,479,504],[398,482,505],[411,485,511],[425,488,517],[436,491,518],[447,494,517],[458,497,517]]}
for(const [zoom,ref] of [[0,full],[1,close]]){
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
 if(!zoom){
   const leg=l=>[l.thigh,l.knee]
   groups.left=leg(hero.limbs[1])
   groups.right=leg(hero.limbs[0])
 }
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
 console.log(zoom?'#909':'#722','light',light.map(Math.round),'crown',crown.toFixed(2),'scale',scale.toFixed(4),'crop', (x0+scale*(zoom?224:370)).toFixed(2),(y0+scale*(zoom?21:142)).toFixed(2))
 let legs=0
 for(const [name,marks] of Object.entries(zoom?ref:{...ref,...greaves})){
   const rows=[]
   for(const [y,left,right] of marks){
     let low=Infinity,high=-Infinity
     const h=y*scale+y0
     for(const {pts,idx} of meshes[name])for(let i=0;i<idx.length;i+=3){
       let a=pts[idx[i+2]]
       for(let j=0;j<3;j++){
         const b=pts[idx[i+j]]
         if((a[1]<=h)!==(b[1]<=h)){
           const x=(a[0]+(b[0]-a[0])*(h-a[1])/(b[1]-a[1])-x0)/scale
           low=Math.min(low,x);high=Math.max(high,x)
         }
         a=b
       }
     }
     assert.ok(Number.isFinite(low)&&Number.isFinite(high))
     const multiplier=zoom?80/429:1
     const delta=multiplier*(Math.abs(left-low)+Math.abs(right-high))
     if(name in greaves)legs+=delta
     else {total+=delta;count+=2}
     rows.push(y+'('+Math.round(low)+'…'+Math.round(high)+') '+Math.round(low-left)+'/'+Math.round(high-right))
   }
   console.log(name,rows.join('  '))
 }
 if(!zoom){
   assert(legs/40<1.7)
   console.log('LEG CONTOUR OK 40',legs/40)
 }
}
assert(total/count<=2.4,'Hangar silhouette drifted relative to the two reference poses')
console.log('Mean absolute horizontal edge error for',count,'edge points, normalised to 80px from crown to core:',(total/count).toFixed(2),'px')
