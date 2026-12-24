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
 const shots=await page.evaluate(()=>{
    const p=pilot,v=p.view,c=v.camera
    p.pos.set(10,0,316);p.crowd.reset();p.step(1/30)
    p.hero.root.visible=false
    const frames={}
    p.crowd.alarm(p.pos.clone().set(8,0,320),22)
    const start=p.crowd.stats()
    for(let i=0;i<42;i++){
       if(i)p.crowd.update(1/30,p.pos,p.land.ground)
       if(![0,3,7,10,14,18,24,30,39].includes(i))continue
       const u=Math.max(0,i-8)/30
       c.position.set(9.55,1.27,315.2-u*1.94);c.lookAt(13.3,1,318-Math.min(4.5,u*4.9));c.fov=39;c.updateProjectionMatrix();c.updateMatrixWorld()
       v.render(p.state().time+i/30,p.pos,.03,0)
       frames[i]=document.querySelector('#game').toDataURL('image/jpeg',.962).split(',')[1]
    }
    return {frames,start,end:p.crowd.stats()}
 })
 for(const [i,bytes] of Object.entries(shots.frames))writeFileSync(out+'/crowd'+i+'.jpg',Buffer.from(bytes,'base64'))
 console.log(shots.start,shots.end)
 assert.deepEqual(errors,[])
 assert(shots.end.running>0)
 console.log('NEIGHBORS OK')
}finally{await browser.close()}
