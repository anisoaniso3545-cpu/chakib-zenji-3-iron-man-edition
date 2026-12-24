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
 await step(25);await shot('day-menu')
 await page.locator('#lightMode').click();assert.equal((await step(1)).dusk,true)
 await press('h');await page.locator('#practice').click()
 const mood=async label=>page.evaluate(label=>{
    let p=pilot,v=p.view,c=v.camera
    const frames={}
    function shot(name,x,y,z,atX,atY,atZ){
      c.position.set(x,y,z);c.lookAt(atX,atY,atZ);c.fov=57;c.updateProjectionMatrix();c.updateMatrixWorld()
      p.hero.root.visible=false;v.render(p.state().time,c.position,.02,0)
      frames[name]=document.querySelector('#game').toDataURL('image/jpeg',.962).split(',')[1]
      p.hero.root.visible=true
    }
    shot('river',32,77,115,31,81,-192)
    shot('over',190,214,124,-54,109,-324)
    shot('center',48,83,60,-160,69,-346)
    shot('ground',0,1.92,322,24,7.3,287)
    shot('water',66,4,0,-134,23,-80)
    shot('high',9,164,-267,-116,136,-326)
    return frames
 },label).then(images=>{
   for(const [name,bytes] of Object.entries(images))writeFileSync(out+'/'+label+'-'+name+'.jpg',Buffer.from(bytes,'base64'))
 })
 let s=await step(14);assert(s.dusk)
 await sceneShot(1,'evening-street');await mood('evening')
 await press('n');s=await step(12);assert(!s.dusk);await sceneShot(1,'day-street');await mood('day')
 await press('p');await step(2)
 await page.locator('#lightMode').click();assert.equal(await page.locator('#lightMode span').innerText().then(x=>x.toLowerCase()),'auto')
 await page.locator('#hangar').click();await step(7)
 await page.locator('#start').click();s=await step(1);assert(s.dusk&&s.launchAssist)
 await press('p');await page.locator('#hangar').click();await step(7)
 await press('h');await page.locator('#practice').click()
 s=await step(1);assert(!s.dusk&&!s.launchAssist&&s.position[2]===320)
 await press('i');s=await step(11);assert(s.dusk&&s.launchAssist)
 await press('n');await press('r');await press('Home')
 s=await step(4);assert(!s.dusk&&s.launchAssist,'Recall overrode manual daylight')
 assert.deepEqual(errors,[])
 console.log('LIGHT OK')
}finally{await browser.close()}
