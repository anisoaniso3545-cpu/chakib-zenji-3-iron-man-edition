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
 await step(22);await page.locator('#assemble').click()
 const active=()=>page.evaluate(()=>pilot.hero.assembly.active)
 await step(14);assert(await active());await shot('open')
 await step(20);await shot('lock')
 await step(40);assert(!(await active()))
 await page.locator('#zoom').click();await step(34);await press('y')
 await step(26);await shot('retract')
 await step(27);await shot('swing')
 await step(13);await shot('close')
 await step(8);assert(!(await active()))
 const total=await page.evaluate(()=>pilot.hero.assembly.count)
 await press('y');await step(9);await press('g');await step(24);assert(!(await active()))
 await press('g');await step(24)
 await press('y');await step(19);await press('g');await press('2');assert(!(await active()))
 await press('1');await press('Enter');await press('y');await step(14);assert(await active())
 assert.equal(await page.evaluate(()=>pilot.hero.assembly.count),total)
 await page.locator('#patrol').click()
 await step(5);assert(!(await active()))
 console.log('SUIT UP OK',total,'panel groups')
 await page.evaluate(()=>{
   pilot.actions.incidents.area(pilot.pos,40,1000,null,'shock')
   pilot.pos.set(0,48,320);pilot.vel.setScalar(0);pilot.setFly(true);pilot.look(0,0)
 })
 let s=await step(155)
 console.log('spawn',s.combat.patrol.wave,s.combat.patrol.kind)
 await page.keyboard.down('j')
 const peaks=[0,0,0],seen=new Set()
 let hits=0,stopped=false
 for(let i=0;i<78;i++){
    s=await step(1)
    const a=s.combat
    if(a.action==='kick'&&!stopped){stopped=true;await page.keyboard.up('j')}
    for(const [k,v] of [a.airWind,a.airDrive,a.airReturn].entries()){
      peaks[k]=Math.max(peaks[k],v)
      if(v>.72&&!seen.has(k)){await shot('air'+k);seen.add(k)}
    }
    if(a.airHits>hits){
      hits=a.airHits
      await shot('hit'+hits)
    }
 }
 console.log('air combo',peaks,hits)
 assert(hits>=3&&peaks.every(x=>x>.58))
 assert.deepEqual(errors,[])
 console.log('INTERCEPT OK')
}finally{await browser.close()}
