import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {suits} from '../src/suits.js'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out=process.env.AEGIS_LAB_OUT||'artifacts/v32/lab'
mkdirSync(out,{recursive:true})
const page=await newGamePage(browser,{viewport:{width:1440,height:864}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const shot=async n=>page.screenshot({path:out+'/'+n+'.jpg',quality:94})
const press=k=>page.keyboard.press(k)
try{
 await page.goto(pathToFileURL(resolve('dist/Motion Lab.html')).href)
 await page.waitForFunction(()=>document.querySelectorAll('#suit option').length===27)
 const roster=await page.locator('#suit option').evaluateAll(all=>all.map(o=>[o.value,o.textContent.split('/').pop().trim()]))
 assert.deepEqual(roster,suits.map((s,i)=>[String(i),s.title]))
 await press('Space')
 assert.equal(await page.locator('#run').innerText(),'Play')
 await page.locator('#track').fill('20')
 await page.locator('#back').click();await press('ArrowRight')
 assert.equal(await page.locator('#track').inputValue(),'20')
 // Compare both ends of the list in the same paused pose, then swap back.
 const move=await page.locator('#motion').inputValue()
 const pair=async(current,other)=>{
   assert.equal(await page.locator('#label').textContent(),current)
   assert.equal(await page.locator('#otherSuit').textContent(),other)
   assert.equal(await page.locator('#motion').inputValue(),move)
   assert.equal(await page.locator('#track').inputValue(),'20')
   assert.equal(await page.locator('#run').innerText(),'Play')
 }
 await pair('Titan','Barrage')
 await press('c')
 await pair('Barrage','Titan')
 await page.locator('#compare').click()
 await pair('Titan','Barrage')
 await shot('lab')
 await page.getByText('Angle',{exact:true}).click()
 const choices=await page.locator('#motion option').evaluateAll(all=>all.map(x=>x.value))
 assert.equal(choices.length,53)
 assert(choices.includes('airdrop'))
 for(let i=0;i<choices.length;i++){
    const n=i%roster.length
    await page.selectOption('#suit',roster[n][0])
    assert.equal(await page.locator('#label').textContent(),roster[n][1])
    assert.equal(await page.locator('#index').textContent(),'Armor '+String(n+1).padStart(2,'0')+' / '+roster.length)
    await page.selectOption('#motion',choices[i])
    await page.locator('#track').fill('27')
    await page.locator('#track').fill(choices[i]==='takeoff'?'206':choices[i]==='airdrop'?'91':choices[i]==='hard'?'46':'62')
    if(['loop','corkL','corkR','push','knee','skate','backroll','rollRise','vault','sweep','arrest','carve','airdrop','hard','takeoff','ram','stop','curve','assembly','airCombo','flight','flame','roll','dive','combo','boost','drift','uppercut'].includes(choices[i]))await shot('lab-'+choices[i])
 }
 await page.locator('#vfx').click()
 assert.equal(await page.locator('#vfx').textContent(),'Effects off')
 console.log('LAB OK',choices.length,'animations,',roster.length,'suits')
 await page.locator('header a').click()
 await page.waitForSelector('#start:enabled')
 await page.locator('#gallery').click();await page.waitForTimeout(1000)
 await shot('full-lineup')
 await page.locator('#gallery').click();await page.waitForTimeout(600)
 await page.locator('#patrol').click()
 await page.waitForTimeout(300)
 assert(await page.locator('body').evaluate(b=>b.classList.contains('patrol')))
 await press('Tab');await page.keyboard.down('j');await page.waitForTimeout(580);await page.keyboard.up('j')
 await shot('releasePatrol')
 await press('p');await page.locator('#hangar').click()
 assert.deepEqual(errors,[])
 console.log('LAB TO PATROL OK')
}finally{await browser.close()}
