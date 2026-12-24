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

 await step(19)
 await page.locator('#patrol').click()
 await step(7)
 await press('4')
 const a=await page.evaluate(()=>{
    const p=pilot,v=p.view,c=v.camera,images={},f=[]
    for(let i=0;i<55;i++){
       p.step(1/30)
       const s=p.state()
       const point=p.pos.clone(),palms=p.hero.palms.map(o=>o.getWorldPosition(point).sub(p.pos).toArray())
       f.push([i,s.combat.action,s.combat.phase,palms,s.combat.sweepHits,s.combat.sweepCuts])
       if([0,5,8,11,15,19,22,25,30,35,39,42,45,49].includes(i)){
         const shot=n=>images[n]=document.querySelector('#game').toDataURL('image/jpeg',.94).split(',')[1]
         shot('solar'+i)
         const {x,y,z}=p.pos
         c.position.set(x+.29,y+1.314,z-3.72)
         c.lookAt(x,y+1.2,z);c.fov=39;c.updateProjectionMatrix();c.updateMatrixWorld()
         v.render(p.state().time,p.pos,.03,0);shot('front'+i)
       }
    }
    const a=p.state().combat
    return {f,images,hits:a.sweepHits,cuts:a.sweepCuts,hp:a.patrol.enemies.map(o=>o.hp)}
 })
 for(const [name,img] of Object.entries(a.images))writeFileSync(out+'/'+name+'.jpg',Buffer.from(img,'base64'))
 writeFileSync(out+'/solar.json',JSON.stringify(a.f))
 console.log('SOLAR',a.f[5],a.f[15],a.hits,a.cuts,a.hp)
 assert.deepEqual(errors,[])
 assert(a.hits>0&&a.cuts>0)
 assert(a.f[49][1]!=='sweep')
 await press('4');assert.notEqual((await step(1)).combat.action,'sweep')
 await press('r');assert.equal((await step(3)).combat.sweep,0)
}finally{await browser.close()}
