import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:840}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const dir=process.argv[2].replace(/[\\/]+$/,'')
 await page.goto(pathToFileURL(dir+'/Armor.html').href)
 const revision=Number(dir.match(/v(\d+)$/)?.[1])||5
 const label=n=>'0.'+n
 const build=n=>new RegExp('0\\.'+n+'(?![0-9])')
 const current=build(revision), previous=build(revision===6?4:revision-1)
 if(revision>=12){
   await page.waitForFunction(()=>document.getElementById('ref').href.endsWith('#1095'))
   assert.equal(await page.locator('#rear').getAttribute('aria-pressed'),'true')
   assert.match(await page.locator('#build').innerText(),current)
   assert.equal(await page.locator('#version').getAttribute('aria-pressed'),'false')
   for(const [old,release] of [[true,previous],[false,current]]){
     await page.locator('#version').click()
     await page.waitForFunction(version=>document.getElementById('build').textContent.includes(version),label(old?revision-1:revision))
     assert.equal(await page.locator('#version').getAttribute('aria-pressed'),String(old))
     assert.match(await page.locator('#build').innerText(),release)
     assert.equal(await page.locator('#rear').getAttribute('aria-pressed'),'true')
   }
 }
 for(const [id,n] of [['whole',722],['portrait',909],...(/v(?:09|1[0-5])$/.test(dir)?[['hover',1680]]:[])]){
    await page.locator('#'+id).click()
    await page.waitForFunction(n=>document.getElementById('ref').href.endsWith('#'+n),n)
    let baseline
    for(const level of [0,100,50]){
       await page.locator('#alpha').fill(String(level))
       assert.equal(await page.locator('#value').textContent(),level+' %')
       const snap=await page.locator('#mix').screenshot()
       assert(snap.length>2000)
       if(level===0)baseline=snap
       else assert(!snap.equals(baseline))
    }
    await page.locator('#points').click()
    await page.waitForTimeout(140)
    await page.locator('#version').click()
    await page.waitForTimeout(140)
    assert.match(await page.locator('#build').innerText(),previous)
    await page.locator('#version').click()
    await page.locator('#points').click()
    await page.waitForTimeout(150)
    assert.match(await page.locator('#build').innerText(),current)
    await page.screenshot({path:dir+'/review-'+id+'.jpg',quality:94})
 }
 if(dir.endsWith('v06')||dir.endsWith('v07')||/v(?:0[89]|1[0-5])$/.test(dir)){
   await page.locator('#version').click()
   await page.locator('#rear').click()
   await page.waitForFunction(()=>document.getElementById('ref').href.endsWith('#1095'))
   assert.equal(await page.locator('#version').isVisible(),/v(?:0[89]|1[0-5])$/.test(dir))
   if(/v(?:0[89]|1[0-5])$/.test(dir)){
     await page.locator('#version').click()
     await page.waitForTimeout(180)
     assert.match(await page.locator('#build').innerText(),current)
   }
   await page.screenshot({path:dir+'/review-rear.jpg',quality:94})
   if(dir.endsWith('v07')||/v(?:0[89]|1[0-5])$/.test(dir)){
     await page.locator('#ready').click()
     await page.waitForFunction(()=>document.getElementById('ref').href.endsWith('#995'))
     if(/v(?:0[89]|1[0-5])$/.test(dir)){
       await page.locator('#version').click()
       await page.waitForTimeout(180)
       assert.match(await page.locator('#build').innerText(),previous)
       await page.locator('#version').click()
       await page.waitForTimeout(180)
     }
     await page.screenshot({path:dir+'/review-ready.jpg',quality:94})
   }
   await page.locator('#portrait').click()
   await page.waitForFunction(()=>document.getElementById('ref').href.endsWith('#909'))
   assert(await page.locator('#version').isVisible())
 }
 await page.locator('#ref').click()
 await page.waitForFunction(()=>+document.getElementById('num')?.value===909)
 if(revision>=15){
   await page.goto(pathToFileURL(dir+'/Launch.html').href)
   const frame=async f=>page.waitForFunction(f=>{
     const v=document.querySelector('video')
     return v.readyState>=2&&!v.seeking&&Math.floor(v.currentTime*30)===f&&document.getElementById('open').href.endsWith('#'+(1027+f))
   },f)
   await frame(68)
   await page.screenshot({path:dir+'/review-motion.jpg',quality:94})
   await page.keyboard.press('ArrowRight')
   await frame(69)
   await page.keyboard.press('ArrowLeft')
   await frame(68)
   await page.locator('[data-f="0"]').click()
   await frame(0)
   await page.locator('select').selectOption('.25')
   await page.locator('#play').click()
   await page.waitForFunction(()=>document.querySelector('video').currentTime>.18)
   await page.locator('#play').click()
   assert(await page.locator('video').evaluate(v=>v.paused&&v.playbackRate===.25))
   for(const f of [42,68,81,122]){
     await page.locator('[data-f="'+f+'"]').click()
     await frame(f)
   }
   await page.goto(pathToFileURL(dir+'/ruins/review.html').href)
   assert(await page.evaluate(()=>document.images.length===8&&Array.from(document.images).every(i=>i.naturalWidth>0)))
   console.log('SYNC REVIEW OK')
 }
 assert.deepEqual(errors,[])
 console.log('ARMOR REVIEW OK')
}finally{await browser.close()}
