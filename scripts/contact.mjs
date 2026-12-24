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

 const pair=await page.evaluate(()=>{
    const p=pilot,v=p.view,c=v.camera
    p.play(false,true,false,true) // Parked car and hotel at the practice location.
    const pictures={}
    const draw=(name,at,to,fov,n=1)=>{
      for(let i=0;i<n;i++)p.step(1/30)
      c.position.set(...at);c.lookAt(...to);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld()
      p.hero.root.visible=false
      v.render(p.state().time,p.pos,.03,0)
      pictures[name]=document.querySelector('#game').toDataURL('image/jpeg',.965).split(',')[1]
    }
    const a=p.pos.clone(),b=p.pos.clone().set(0,0,-1)
    const car=p.city.ray(a.set(6.34,.6,320),b,10)
    if(!car)throw Error('Missing sedan')
    const camera=[10.44,2.38,318.84],body=[6.34,.72,314.22]
    draw('car',camera,body,38)
    p.breakAt(car.point,1,b)
    draw('crush',camera,body,38,10)
    draw('wreck',camera,body,38,46)
    const hotel=p.blocks.ray(a.set(31.3,17.4,286),b,12)
    if(!hotel||!p.breakAt(hotel.point,3.8,b))throw Error('No masonry cut')
    draw('facade',[27.1,17.1,290.5],[31.3,17.4,280],53,29)
    draw('pane',[33.32,17.9,284.72],[35.54,17.6,280],46,24)
    return {pictures,stats:p.city.wreckStats}
 })
 for(const [name,bytes] of Object.entries(pair.pictures))writeFileSync(out+'/'+(process.argv[2]||'v16.1')+'-'+name+'.jpg',Buffer.from(bytes,'base64'))
 console.log('SURFACE OK',pair.stats)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
