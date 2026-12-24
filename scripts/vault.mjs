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

 await step(20)
 await page.locator('#start').click()
 await step(16)
 const a=await page.evaluate(()=>{
    const p=pilot,v=p.view,c=v.camera,images={},f=[]
    p.pos.set(.4,.021,348);p.vel.setScalar(0);p.look(0,0);p.setFly(false)
    for(let i=0;i<20;i++)p.step(1/30)
    for(const code of ['KeyS','KeyV'])dispatchEvent(new KeyboardEvent('keydown',{code}))
    for(const code of ['KeyS','KeyV'])dispatchEvent(new KeyboardEvent('keyup',{code}))
    for(let i=0;i<44;i++){
       p.step(1/30)
       const s=p.state()
       const point=p.pos.clone(),feet=p.hero.feet.map(o=>o.getWorldPosition(point).sub(p.pos).y)
       f.push([i,s.spring,s.flip,s.position,s.yaw,feet,s.flying])
       if(i%3===0||i===4){
         const {x,y,z}=p.pos
         c.position.set(x+3.46,y+1.234,z-1.6)
         c.lookAt(x,y+.97,z);c.fov=43;c.updateProjectionMatrix();c.updateMatrixWorld()
         v.render(p.state().time,p.pos,.03,0)
         images['vault'+i]=document.querySelector('#game').toDataURL('image/jpeg',.94).split(',')[1]
       }
    }
    return {f,images}
 })
 for(const [name,img] of Object.entries(a.images))writeFileSync(out+'/'+name+'.jpg',Buffer.from(img,'base64'))
 writeFileSync(out+'/vault.json',JSON.stringify(a.f))
 console.log('BACK VAULT',a.f[3],a.f[17],a.f[39])
 assert.deepEqual(errors,[])
 assert(a.f[3][1]>.10&&a.f[3][5].every(y=>Math.abs(y)<.025))
 assert(a.f[17][2]>2&&a.f[39][2]===0)
 assert(a.f[39][3][2]>355&&a.f[39][3][1]>2)
 assert(a.f.every(i=>i[4]===0&&i[6]))
}finally{await browser.close()}
