import {chromium} from 'playwright-core'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out='test/v17'
mkdirSync(out,{recursive:true})
const page=await browser.newPage({viewport:{width:1440,height:864}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const shot=async n=>page.screenshot({path:out+'/'+n+'.jpg',quality:94})
const press=k=>page.keyboard.press(k)
try{
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:12000})
 const step=n=>page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30);return pilot.state()},n)
 const sceneShot=async(n,name)=>{
   const data=await page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30);return document.querySelector('#game').toDataURL('image/jpeg',.94).split(',')[1]},n)
   writeFileSync(out+'/'+name+'.jpg',Buffer.from(data,'base64'))
 }
 await step(25)
 await page.locator('#start').click();await page.keyboard.press('i')
 const data=await page.evaluate(()=>{
   const {hero:h,view:v}=pilot,cam=v.camera,p=pilot.pos.clone()
   const frame=()=>document.querySelector('#game').toDataURL('image/jpeg',.962).split(',')[1]
   const images={}
   for(let f=0;f<12;f++)pilot.step(1/30)
   images.stance=frame()
   // Boundary observations from frame 995. X and Y in the 960 x 540 review copy.
   const rows={head:[[173,465,492],[185,466,491]],torso:[[207,449,510],[222,445,506],[245,447,506],[262,453,498],[275,453,498]],
     arms:[[219,432,524],[237,426,526],[255,416,533],[270,411,536],[287,407,536],[299,403,538]],
     legs:[[310,445,505],[330,444,507],[349,441,507],[369,440,503],[390,440,502],[416,440,498],[434,437,499],[445,436,499]]}
   const group={head:[h.head],torso:[h.spine,h.hip],arms:h.limbs.flatMap(l=>[l.arm,l.guard,l.elbow,l.wrist,l.knuckles,l.tips]),legs:h.limbs.flatMap(l=>[l.thigh,l.knee,l.boot])}
   const xy=p=>[(p.x+1)*720,(1-p.y)*432]
   const proj=o=>xy(o.getWorldPosition(p).project(cam))
   const meshes={}
   for(const [name,nodes] of Object.entries(group)){
     meshes[name]=[]
     for(const j of nodes)for(const m of j.children){
       if(!m.isMesh||m.material!==h.material||!m.visible)continue
       const pos=m.geometry.attributes.position
       const pts=Array.from({length:pos.count},(_,i)=>xy(p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).project(cam)))
       meshes[name].push({pts,idx:m.geometry.index.array})
     }
   }
   const ymin=Math.min(...meshes.head.flatMap(m=>m.pts.map(pt=>pt[1])))
   const ymax=Math.max(...meshes.legs.flatMap(m=>m.pts.map(pt=>pt[1])))
   const scale=(ymax-ymin)/297
   const x0=proj(h.head)[0]-478*scale,y0=ymin-160*scale
   const normalized=([x,y])=>[Math.round((x-x0)/scale),Math.round((y-y0)/scale)]
   const marks={head:proj(h.head),pelvis:proj(h.hip),belt:xy(p.set(0,.088,.132).applyMatrix4(h.hip.matrixWorld).project(cam)),light:xy(p.set(0,.456,.136).applyMatrix4(h.spine.matrixWorld).project(cam))}
   for(const [i,l] of h.limbs.entries())for(const k of ['arm','elbow','wrist','thigh','knee','boot'])marks[k+i]=proj(l[k])
   for(const [i,palm] of h.palms.entries())marks['palm'+i]=proj(palm)
   for(const k of Object.keys(marks))marks[k]=normalized(marks[k])
   const details={};let sum=0,count=0
   for(const [name,lines] of Object.entries(rows)){
     details[name]=[]
     for(const [y,left,right] of lines){
        const h0=y*scale+y0
        let min=Infinity,max=-Infinity
        for(const {pts,idx} of meshes[name])for(let i=0;i<idx.length;i+=3){
          let a=pts[idx[i+2]]
          for(let j=0;j<3;j++){
            const b=pts[idx[i+j]]
            if((a[1]<=h0)!==(b[1]<=h0)){
              const x=(a[0]+(b[0]-a[0])*(h0-a[1])/(b[1]-a[1])-x0)/scale
              min=Math.min(min,x);max=Math.max(max,x)
            }
            a=b
          }
        }
        details[name].push([y,Math.round(min),Math.round(max),Math.round(min-left),Math.round(max-right)])
        sum+=Math.abs(min-left)+Math.abs(max-right);count+=2
     }
   }
   pilot.keys.add('KeyW');pilot.keys.add('ShiftLeft')
   const runup={}
   let launch
   function scan(x,y,scale){
   // Measurements in the 960 x 540 review projection of #1095. The arm rows
   // use the two *outside* edges. At the elbows the join reads as one surface.
   const reference={
      arms:[[267,393,573],[276,374,582],[286,364,583],[295,359,583],[309,356,581],[325,353,578],[340,351,577]],
      trunk:[[295,422,522],[305,425,522],[315,430,518],[326,437,513],[338,440,512]],
      hips:[[362,438,520],[378,436,524],[392,431,524],[400,429,523]],
      near:[[428,423,478],[448,421,470],[472,416,454],[488,417,453],[508,421,447]],
      far:[[432,485,509],[447,484,507],[467,484,506],[485,484,508],[511,482,511]]
   }
   const groups={
     arms:h.limbs.flatMap(l=>[l.arm,l.guard,l.elbow,l.wrist,l.knuckles,l.tips]),
     trunk:[h.spine],hips:[h.hip,...h.limbs.map(l=>l.thigh)],
     near:[h.limbs[0].thigh,h.limbs[0].knee],far:[h.limbs[1].thigh,h.limbs[1].knee,h.limbs[1].boot]
   }
   const distances={},points={}
   for(const [name,nodes] of Object.entries(groups)){
     const lines=reference[name].map(([y])=>[y,Infinity,-Infinity])
     for(const j of nodes)for(const m of j.children){
       if(!m.isMesh||m.material!==h.material||!m.visible)continue
       const pos=m.geometry.attributes.position,idx=m.geometry.index.array
       const pts=Array.from({length:pos.count},(_,i)=>{
         const [u,v]=xy(p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).project(cam))
         return [(u-x)/scale+310,(v-y)/scale+190]
       })
       for(let i=0;i<idx.length;i+=3){
         let a=pts[idx[i+2]]
         for(let j=0;j<3;j++){
           const b=pts[idx[i+j]]
           for(const row of lines){
             if((a[1]<=row[0])===(b[1]<=row[0]))continue
             const hit=a[0]+(b[0]-a[0])*(row[0]-a[1])/(b[1]-a[1])
             row[1]=Math.min(row[1],hit);row[2]=Math.max(row[2],hit)
           }
           a=b
         }
       }
     }
     points[name]=lines.map(row=>row.map(Math.round))
     distances[name]=lines.flatMap(([,a,b],i)=>[a-reference[name][i][1],b-reference[name][i][2]])
   }
   const stats=d=>d.reduce((sum,n)=>sum+Math.abs(n),0)/d.length
   return {points,distances,error:stats(Object.values(distances).flat()),palms:h.palms.flatMap(n=>{
     const [u,v]=xy(n.getWorldPosition(p).project(cam));return [(u-x)/scale+310,(v-y)/scale+190]
   }),crop:[x,y,scale],reference}
   }
   for(let f=0;f<=123;f++){
     pilot.step(1/30)
     if([66,67,68,69].includes(f)){
       h.head.updateWorldMatrix(true,true)
       const crown=Math.min(...h.head.children.filter(m=>m.isMesh&&m.material===h.material).flatMap(m=>{
         const pos=m.geometry.attributes.position
         return Array.from({length:pos.count},(_,i)=>xy(p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).project(cam))[1])
       }))
       const belt=xy(p.set(0,.154,.151).applyMatrix4(h.hip.matrixWorld).project(cam)),scale=(belt[1]-crown)/130
       const x=proj(h.head)[0]-156*scale,y=crown-27*scale
       if(f===68)launch=scan(x,y,scale)
       runup[f]=[x,y,scale,...h.palms.flatMap(node=>{const [u,v]=proj(node);return [(u-x)/scale+310,(v-y)/scale+190]})].map(n=>+n.toFixed(3))
     }
     if([20,34,52,61,65,66,67,68,71,75,82,88,93,105,123].includes(f))images['rise'+f]=frame()
   }
   return {images,summary:{runup,marks,scale,x:x0+365*scale,y:y0+132*scale,details,count,error:sum/count,rows,launch}}
 })
 const name=process.argv[2]||'current'
 for(const [file,bytes] of Object.entries(data.images))writeFileSync(out+'/'+name+'-'+file+'.jpg',Buffer.from(bytes,'base64'))
 const {rows,...metrics}=data.summary
 writeFileSync(out+'/'+name+'-rear.json',JSON.stringify(data.summary,null,2))
 console.log(JSON.stringify(metrics))
 assert.deepEqual(errors,[])
 assert(metrics.count===42&&Number.isFinite(metrics.error))
 assert(metrics.error<=2.1,'Rear contour drifted relative to frame 995')
 const [x,y,scale,lx,ly,rx,ry]=metrics.runup[68]
 const crown=y+27*scale
 const {launch}=metrics
 assert.equal(Object.values(launch.distances).flat().length,52)
 console.log('RUNWAY CONTOUR',launch.error)
 assert(launch.error<6,'Runway stride no longer follows #1095')
 assert(Math.abs(crown/864-217/540)<.012,'Runway crown framing changed')
 assert(Math.abs(scale*130/864-130/540)<.008,'Runway body scale changed')
 assert(Math.abs(rx-lx-206)<15&&Math.abs((ly+ry)/2-359)<20,'Hand positions differ from the launch pose')
 console.log('REAR OK')
}finally{await browser.close()}
