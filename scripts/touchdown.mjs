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

 const test=await page.evaluate(()=>{
   const results=[]
   const p=pilot,v=p.view,c=v.camera
   const images={}
   function snap(key,side){
     const x=p.pos.x,y=p.pos.y,z=p.pos.z
     c.position.set(x+side*2.7,y+1.01,z-1.6);c.lookAt(x,y+.74,z-.08);c.fov=39;c.updateProjectionMatrix();c.updateMatrixWorld()
     v.render(p.state().time,p.pos,.03,0)
     images[key]=document.querySelector('#game').toDataURL('image/jpeg',.952).split(',')[1]
   }
   const list=Array.from({length:25},(_,i)=>[i,[30,60,20][i%3],19+(i%5),i%3===1])
   list.push([1,30,1,false])
   for(const [suit,fps,height,interrupt] of list){
     if(p.state().mode!=='home'){p.pause();p.menu()}
     p.setSuit(suit);p.play(false,true)
     if(p.state().suit!==suit)throw Error('Missing touchdown model '+suit)
     p.pos.set(0,height,352);p.vel.setScalar(0);p.look(0,0);p.setFly(true)
     for(let i=0;i<15;i++)p.step(1/30)
     p.keys.add('KeyC')
     let contact=-1,max=0,flare=0,low=999,tip=999,foot=999,move=0,free=0
     for(let i=0;i<fps*2.52;i++){
       p.step(1/fps)
       const s=p.state()
       if(contact<0&&s.landed)contact=i
       const t=contact>=0?(i-contact)/fps:-1
       max=Math.max(s.kneel,max);flare=Math.max(s.flare,flare)
       if(t>=0)p.keys.delete('KeyC')
       if(s.kneel>.994){
         const bone=p.hero.limbs[1]
         const pos=p.pos.clone()
         const minY=node=>{
           let y=Infinity
           for(const m of node.children)if(m.isMesh&&m.material===p.hero.material){
             const pts=m.geometry.attributes.position
             for(let n=0;n<pts.count;n++)y=Math.min(y,pos.fromBufferAttribute(pts,n).applyMatrix4(m.matrixWorld).y)
           }
           return y-p.pos.y
         }
         low=Math.min(low,minY(bone.knee));foot=Math.min(foot,minY(bone.boot))
         tip=Math.min(tip,minY(bone.wrist),minY(bone.tips),minY(bone.knuckles))
       }
       if(t>=.22&&interrupt)p.keys.add('KeyW')
       if(t>.36&&t<.39){move=s.speed;free=s.kneel}
       if(suit===0&&t>=0&&[1,5,11,17,21,24,28].includes(i-contact)){
          images['drop-back'+(i-contact)]=document.querySelector('#game').toDataURL('image/jpeg',.95).split(',')[1]
          snap('drop'+(i-contact),1)
          if(i-contact===5)snap('reverse',-1)
       }
     }
     results.push({suit,fps,height,interrupt,max,flare,low:+low.toFixed(3),tip:+tip.toFixed(3),foot:+foot.toFixed(3),contact,move,free,last:p.state().kneel})
     p.keys.clear()
   }
   return {results,images}
 })
 for(const [name,bytes] of Object.entries(test.images))writeFileSync(out+'/'+name+'.jpg',Buffer.from(bytes,'base64'))
 console.table(test.results)
 assert.deepEqual(errors,[])
 for(let s of test.results){
   assert(s.contact>=0&&s.last<.01)
   if(s.height===1){assert(s.max===0);continue}
   assert(s.max>.99&&s.flare>.4)
   assert(s.low>-.014&&s.low<.033&&s.tip>-.017&&s.tip<.035&&Math.abs(s.foot)<.011)
   if(s.interrupt)assert(s.move>5&&s.free<.04)
 }
 console.log('TOUCHDOWN OK')
}finally{await browser.close()}
