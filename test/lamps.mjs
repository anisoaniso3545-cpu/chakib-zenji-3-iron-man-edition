import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out='test/v17/'
mkdirSync(out,{recursive:true})
const errors=[]
try{
{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined)
 await page.evaluate(()=>{for(let i=0;i<20;i++)pilot.step(1/30)})
 await page.locator('#start').click()
 const data=await page.evaluate(()=>{
   const p=pilot,v=p.view,c=v.camera,images={},f=[]
   p.pos.set(14.3,4.7,306.3);p.vel.setScalar(0);p.setFly(true);p.look(Math.PI*.75,0)
   for(let j=0;j<60;j++){
     p.step(1/30)
     const d=p.pos.clone().set(10.3,6,310.3).sub(c.position).normalize()
     p.look(Math.atan2(-d.x,-d.z),Math.asin(d.y))
   }
   for(let i=0;i<88;i++){
     if(i===12)document.querySelector('#game').dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}))
     if(i===13)dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true}))
     p.step(1/30)
     if([0,11,12,16,24,29,30,31,32,36,39,45,54,67,86].includes(i)){

       images[i]=document.querySelector('#game').toDataURL('image/jpeg',.952).split(',')[1]
       f.push([i,p.city.wreckStats.total,p.city.postStats])
     }
   }
   return {images,f}
 })
 for(const [i,s] of Object.entries(data.images))writeFileSync(out+'playing-'+i+'.jpg',Buffer.from(s,'base64'))
 const result=i=>data.f.find(r=>r[0]===i)
 assert.equal(result(11)[2].fallen,0)
 assert.equal(result(16)[2].active,1)
 assert.equal(result(16)[1],0)
 assert.equal(result(39)[2].postHits,1)
 assert(result(39)[1]>0)
 assert.equal(result(54)[2].propped,1)
 assert.equal(result(86)[2].postHits,1)
 console.log('LAMP OK',result(16),result(39),result(86))
 await page.close()
}
if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close()}
