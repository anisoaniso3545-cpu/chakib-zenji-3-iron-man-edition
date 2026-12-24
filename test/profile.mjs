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
 await step(25);await shot('hangar')
 await press('g');await step(42);await shot('gallery');await press('g');await step(38)
 await page.locator('#zoom').click();await sceneShot(40,'portrait-clean');await shot('portrait')
 await page.locator('#start').click()
 const strips=await page.evaluate(()=>{
    let p=pilot; p.pos.set(0,.021,380);p.look(0,0)
    const v=p.view,c=v.camera
    const frames=[]
    p.keys.add('KeyW')
    for(let i=0;i<88;i++){
       if(i===41)p.keys.add('ShiftLeft')
       p.step(1/60)
       if(i>=16&&i<46&&(i-16)%3===0||i>=64&&(i-64)%2===0&&i<84){
         c.position.copy(p.pos);c.position.x+=2.63;c.position.y+=.87;c.lookAt(p.pos.x,p.pos.y+.96,p.pos.z-.12);c.fov=47;c.updateProjectionMatrix();c.updateMatrixWorld()
         v.render(p.state().time,p.pos,.03,0)
         frames.push(document.querySelector('#game').toDataURL('image/jpeg',.925).split(',')[1])
       }
    }
    return frames
 })
 strips.forEach((s,i)=>writeFileSync(out+'/run'+String(i).padStart(2,'0')+'.jpg',Buffer.from(s,'base64')))
 assert.deepEqual(errors,[])
 console.log('RUN OK')
}finally{await browser.close()}
