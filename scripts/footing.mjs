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
 await page.locator('#start').click();await page.keyboard.press('i')
 const data=await page.evaluate(()=>{
    const p=pilot,f=[]
    const down=code=>dispatchEvent(new KeyboardEvent('keydown',{code}))
    const up=code=>dispatchEvent(new KeyboardEvent('keyup',{code}))
    for(const hz of [20,30,60,90,120,144,240]){
      for(const wait of [0,1,2,4,8]){
        p.reset();down('KeyI');up('KeyI')
        let missed=0,last
        for(let i=0;i<Math.floor(hz*.65)+wait;i++){
           if(i===Math.floor(hz*.65))down('KeyS')
           p.motion(1/hz)
           last=p.state()
           if(!last.landed)missed++
        }
        if(!wait)down('KeyS')
        down('KeyV');up('KeyV');up('KeyS')
        p.motion(1/hz)
        const s=p.state()
        f.push([hz,wait,missed,last.landed,s.maneuver,last.position[1]])
      }
    }
    return f
 })
 console.log('Footing',data.length,'cases',data.filter(f=>f[2]||f[4]!=='Back vault').slice(0,22))
 assert(data.every(f=>!f[2]&&f[4]==='Back vault'&&Math.abs(f[5]-176.17)<.1))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
