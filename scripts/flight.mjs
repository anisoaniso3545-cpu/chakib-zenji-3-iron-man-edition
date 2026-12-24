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
 await page.locator('#start').click()
 await press("n")
 const name=process.argv[2]||"flight"
 const data=await page.evaluate(()=>{
   const p=pilot,k=p.keys,h=p.hero,images={},frames=[],poses={}
   // The old free-flight route crosses the new tower apron. Shift the same maneuver over open water.
   p.pos.set(-142,173,394);p.vel.setScalar(0);p.look(-.1,-.078);p.setFly(true);k.add('KeyW');k.add('ShiftLeft')
   for(let f=0;f<=169;f++){
     if(f===32){k.delete('ShiftLeft');k.add('AltLeft')}
     if(f>=32&&f<55)p.look(-.1-(f-31)*.056,-.078)
     if(f===55){k.delete('AltLeft');k.add('ShiftLeft')}
     if(f>=83&&f<108)p.look(-1.388,-.078+.018*(f-82))
     if(f===108){k.clear()}
     if(f>=108&&f<125)p.look(-1.388,.372-.028*(f-107))
     p.step(1/30)
     const st=p.state()
     if([28,39,48,54,55,57,59,61,64,69,101,110,114,118,123,128,134,144,157,169].includes(f)){
       poses[f]=[...h.palms,...h.feet,h.head,h.hip].map(o=>{
         const v=o.getWorldPosition(p.pos.clone()).project(p.view.camera)
         return [Math.round((1+v.x)*720),Math.round((1-v.y)*432)]
       })
       images[f]=document.querySelector('#game').toDataURL("image/jpeg",.965).split(',')[1]
     }
     frames.push([f,+st.speed.toFixed(2),st.position.map(v=>+v.toFixed(1)),st.drift,+st.boost.toFixed(2),st.brakeAge,st.surge,st.slip,st.arrest])
   }
   const hover=(()=>{
   const {hero:h,view:v}=pilot,cam=v.camera,p=pilot.pos.clone()
   // Posterior outline at rest (review frame 1680, not used to fit 995).
   const rows={head:[[193,352,376],[202,351,377],[211,352,371]],fins:[[207,329,389],[214,329,386]],
     torso:[[236,332,387],[260,333,386],[278,339,382],[290,343,385],[308,337,387]],
     arms:[[234,317,398],[244,316,403],[265,312,401],[281,313,409],[290,313,412],[302,314,414],[314,310,423],[321,302,432]],
     legs:[[323,335,390],[340,336,390],[363,340,386],[381,341,382],[402,335,382],[425,340,378],[449,341,378]]}
   const group={fins:h.limbs.map(l=>l.fin),head:[h.head],torso:[h.spine,h.hip],arms:h.limbs.flatMap(l=>[l.arm,l.guard,l.elbow,l.wrist,l.knuckles,l.tips]),legs:h.limbs.flatMap(l=>[l.thigh,l.knee,l.boot])}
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
   const scale=(ymax-ymin)/276
   const x0=proj(h.head)[0]-364*scale,y0=ymin-186*scale
   const normalized=([x,y])=>[Math.round((x-x0)/scale),Math.round((y-y0)/scale)]
   const marks={head:proj(h.head),pelvis:proj(h.hip),belt:xy(p.set(0,.088,.132).applyMatrix4(h.hip.matrixWorld).project(cam)),light:xy(p.set(0,.456,.136).applyMatrix4(h.spine.matrixWorld).project(cam))}
   for(const [i,l] of h.limbs.entries())for(const k of ['arm','elbow','wrist','thigh','knee','boot'])marks[k+i]=proj(l[k])
   for(const [i,palm] of h.palms.entries())marks['palm'+i]=proj(palm)
   for(const k of Object.keys(marks))marks[k]=normalized(marks[k])
   const details={};let sum=0,count=0,common=0,points=0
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
        const error=Math.abs(min-left)+Math.abs(max-right)
        if(name!=='fins'){common+=error;points+=2}
        sum+=error;count+=2
     }
   }

   return {marks,details,scale,headX:proj(h.head)[0],ymin,ymax,mean:sum/count,count,common:common/points,points}
   })()
   return {images,frames,hover,poses}
 })
 for(const [f,img] of Object.entries(data.images))writeFileSync(out+'/'+name+f+'.jpg',Buffer.from(img,'base64'))
 writeFileSync(out+'/'+name+'-poses.json',JSON.stringify(data.poses))
 console.log('HOVER',data.hover.count,data.hover.mean,'common',data.hover.points,data.hover.common)
 writeFileSync(out+'/'+name+'-hover.json',JSON.stringify(data.hover,null,2))
 console.log('FLIGHT',data.frames.filter(([f])=>[28,54,61,69,117,169].includes(f)).map(([f,v])=>[f,v]))
 assert.deepEqual(errors,[])
 const {frames:a,poses:b,hover}=data
 assert(hover.count===50&&hover.mean<2.6&&hover.common<2.65,'Frame 1680 contour drifted')
 assert(a[54][7]<-.76&&b[54][1][1]-b[54][0][1]>116,'No visible bank during slide')
 assert(a[55][6]>.95&&a[61][6]>.1&&a[66][6]===0&&a[61][1]>72,'Ignition feedback or steering delay')
 assert(a[114][8]>.93&&a[169][8]<.001,'Air brake did not complete')
 assert(b[114][0][1]<b[114][4][1]&&b[114][1][1]<b[114][4][1],'Palms did not flare above head')
 assert(b[123][2][1]-b[123][3][1]>23&&Math.abs(b[169][2][1]-b[169][3][1])<9,'Legs did not re-center after slowing')
 console.log('FLIGHT OK')
 assert(data.frames[28][1]>65&&data.frames[54][3]>.95&&data.frames[69][1]>60&&data.frames[169][1]<.3)
}finally{await browser.close()}
