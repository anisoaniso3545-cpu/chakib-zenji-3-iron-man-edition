import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out='test/v17'
mkdirSync(out,{recursive:true})
const page=await newGamePage(browser,{viewport:{width:1440,height:864}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const shot=async n=>page.screenshot({path:out+'/'+n+'.jpg',quality:94})
const press=k=>page.keyboard.press(k)
try{
 await page.goto(pathToFileURL(resolve('dist/AEGIS.html')).href)
 await page.waitForSelector('#start:enabled')
 assert.equal(await page.evaluate(()=>typeof window.pilot),'undefined')
 const language=async()=>assert(!/[а-яё]/i.test(await page.locator('body').innerText()))
 await language()
 await press('g');await press('4');await press('Enter')
 const armor=await page.locator('#suitName').textContent()
 await press('h')
 await page.waitForSelector('#guide:visible')
 await language()
 await shot('controls')
 assert((await page.locator('#guide').innerText()).includes('Back vault'))
 await page.locator('#manualTab2').click()
 for(const word of ['Solar sweep','Roll backward on foot','Aegis field','Flux tether'])assert((await page.locator('#guide').innerText()).toLowerCase().includes(word.toLowerCase()),word)
 await press('h')
 await page.locator('#start').click()
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Run to launch')&&Number(document.querySelector('#alt').textContent)>170)
 assert.equal(await page.locator('#towerBeacon,#towerRange').count(),0)
 await page.waitForTimeout(330)
 const hidden=async()=>{
   for(const id of ['next','prev','gallery','assemble','zoom'])assert(!await page.locator('#'+id).isVisible(),id+' may switch suits')
   assert.equal(await page.locator('#suitHud').textContent(),armor)
   await language()
 }
 await hidden()
 const skills=await page.locator('.equip > [id$="Skill"]').evaluateAll(buttons=>
   buttons.map(b=>[b.id,b.querySelector('span').textContent,b.getAttribute('aria-label')]))
 assert.deepEqual(skills.map(([id,key])=>[id,key]),[
   ['coreSkill','1'],['swarmSkill','2'],['burnSkill','3'],['sweepSkill','4'],['fieldSkill','5'],['tetherSkill','6']
 ])
 assert.match(skills[4][2],/Aegis field/i)
 assert.match(skills[5][2],/Flux tether/i)
 await page.keyboard.down('s');await press('v');await page.keyboard.up('s')
 const stance=s=>page.waitForFunction(s=>document.getElementById('stance').textContent===s,s,{timeout:2100})
 await stance('BACK VAULT')
 await page.waitForTimeout(440)
 await shot('vaultroof')
 await page.waitForTimeout(1000)
 await press('4')
 await page.waitForSelector('#sweepSkill.hot',{timeout:1500})
 await page.waitForTimeout(529)
 await shot('roofSweep')
 await press('p');await page.waitForSelector('#hangar:visible')
 await press('7');await press('g');await press('ArrowRight')
 await hidden()
 await page.locator('#hangar').click()
 await page.waitForSelector('#gallery:visible')
 await press('g');await press('1');await press('Enter')
 // Practice keeps the original open street and room for an unrestricted vertical launch.
 await press('h');await page.click('#practice')
 await page.waitForSelector('body[data-mode=play] #coach')
 await page.waitForFunction(()=>Number(document.querySelector('#alt').textContent)<10)
 await page.waitForTimeout(280)
 await page.keyboard.down('s');await press('l');await page.keyboard.up('s')
 await stance('BACK ROLL')
 await page.keyboard.down('Space');await page.waitForTimeout(1290);await page.keyboard.up('Space')
 await page.waitForFunction(()=>Number(document.querySelector('#alt').textContent)>15)
 await shot('realRise')
 await page.waitForFunction(()=>['HOVER','FLIGHT'].includes(document.getElementById('stance').textContent),null,{timeout:2000})
 assert.deepEqual(errors,[])
 console.log('RELEASE CONTROLS OK',armor)
}finally{await browser.close()}
