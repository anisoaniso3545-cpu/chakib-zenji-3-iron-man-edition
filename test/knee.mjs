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
 for(const held of [false,true]){
 if(held)await page.goto('about:blank')
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:12000})
 const step=n=>page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30);return pilot.state()},n)
 const sceneShot=async(n,name)=>{
   const data=await page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30);return document.querySelector('#game').toDataURL('image/jpeg',.94).split(',')[1]},n)
   writeFileSync(out+'/'+name+'.jpg',Buffer.from(data,'base64'))
 }

 await step(19)
 await page.locator('#patrol').click()
 await step(5)
 const data=await page.evaluate(held=>{
   const p=pilot,v=p.view,c=v.camera,images={},f=[]
   p.actions.incidents.area(p.pos,40,1000,null,'shock')
   p.pos.set(0,48,320);p.vel.setScalar(0);p.setFly(true);p.look(0,0)
   for(let j=0;j<155;j++)p.step(1/30)
   p.keys.add('KeyJ')
   let last='',start=0,ended=false,hit=0
   const seq=[]
   for(let i=0;i<(held?117:99);i++){
      p.step(1/30)
      const st=p.state(),a=st.combat
      if(a.action!==last){last=a.action;seq.push([i,last]);start=i}
      if(last==='cross')p.keys.add('KeyS')
      if(last==='kick')p.keys.delete('KeyJ')
      if(last==='somersault'){p.keys.delete('KeyS');ended=true}
      if(ended&&!hit&&(held?last==='somersault'&&a.phase>.63:last==='idle')){hit=i;dispatchEvent(new KeyboardEvent('keydown',{code:'Digit2'}))}
      const m=p.hero.limbs[1]
      f.push([i,a.airHits,last,a.kneeDrive,st.spring,st.flip,st.position,m.knee.rotation.x,a.salvo])
      if(!held&&(last==='kick'||last==='somersault'||last==='salvo')&&(i-start)%4===0){
        const shot=n=>images[n]=document.querySelector('#game').toDataURL('image/jpeg',.942).split(',')[1]
        shot('jet'+i)
        const {x,y,z}=p.pos,q=1.28+st.yaw
        c.position.set(x+4*Math.sin(q),y+1.24,z+4*Math.cos(q))
        c.lookAt(x,y+.97,z);c.fov=43;c.updateProjectionMatrix();c.updateMatrixWorld()
        v.render(st.time,p.pos,.03,0);shot('jetSide'+i)
      }
   }
   return {images,f,seq,hit}
 },held)
 for(const [name,img] of Object.entries(data.images))writeFileSync(out+'/'+name+'.jpg',Buffer.from(img,'base64'))
 writeFileSync(out+(held?'/knee-held.json':'/knee.json'),JSON.stringify(data.f))
 console.log('Rebound',data.seq,data.f.find(x=>x[1]===3),data.f.at(-1))
 const hit=data.f.find(x=>x[1]===3)
 assert(hit&&hit[3]&&hit[7]<-1.11)
 const flip=data.f.filter(x=>x[2]==='somersault')
 if(held){
   const idx=data.seq.findIndex(([,s])=>s==='somersault')
   assert(idx>0&&data.hit>data.seq[idx][0])
   assert.equal(data.seq[idx+1][1],'salvo')
   assert(data.seq[idx+1][0]>data.hit&&data.seq[idx+1][0]-data.hit<=4)
   assert.equal(data.seq.filter(([,a])=>a==='salvo').length,1)
   assert.equal(data.f.at(-1)[8],6)
   console.log('HELD SALVO OK',data.hit,data.seq[idx+1][0])
 }else assert(flip.length>24&&flip.some(x=>x[5]>5.92)&&flip.at(-1)[6][1]-flip[0][6][1]>2)
 assert(data.f.at(-1)[8]>0)
 assert.deepEqual(errors,[])
 }
}finally{await browser.close()}
