// Verify offline entry points using only an isolated browser context.
// Pass the previous game path to exercise storage across the actual rename.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const out='test/v17/identity'
mkdirSync(out,{recursive:true})
const game='dist/AEGIS.html',lab='dist/Motion Lab.html'
const previous=process.argv[2]
const url=f=>pathToFileURL(resolve(f)).href
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const page=await newGamePage(browser,{viewport:{width:1440,height:864}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
const playfile=async path=>{
 await page.goto(url(path))
 await page.waitForSelector('body[data-mode=home] #start:enabled')
 await page.evaluate(()=>document.fonts.ready)
}
const snapshot=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:96})
const check=async title=>{
 assert.equal(await page.title(),title)
 assert.equal(await page.locator('.wordmark').count(),1)
 assert.equal(await page.locator('.wordmark').getAttribute('aria-label'),'AEGIS')
 assert.equal(await page.locator('.wordmark path').count(),2)
 assert.equal(await page.locator('link[rel=icon]').count(),1)
 assert.doesNotMatch(await page.locator('body').innerText(),/steel\s*man|overdrive/i)
}
const stats=async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('steel-man.stats.v1')))
try{
 for(const f of [game,lab]){
   const file=readFileSync(f,'utf8')
   assert(!/steel(?: |%20)man|<!--WORDMARK-->|window\.pilot/i.test(file))
 }
 if(previous){
   await playfile(previous)
   assert.equal(await page.title(),'Steel Man')
   await page.click('#start')
   await page.keyboard.down('w')
   await page.waitForFunction(()=>Number(document.getElementById('km').textContent)>16)
   await page.waitForTimeout(510)
   await page.keyboard.up('w')
   await page.keyboard.press('p')
   await page.waitForSelector('body[data-mode=pause] #hangar')
   const saved=await stats()
   assert(saved.run>0&&saved.time>0)
   await playfile(game)
   assert.deepEqual(await stats(),saved)
   await page.click('#stats')
   assert.equal(await page.locator('[data-metric="run"]').textContent(),(saved.run/1000).toFixed(3))
   await page.keyboard.press('Escape')
   console.log('PREVIOUS TOTALS OK',saved.run,saved.time)
 }else await playfile(game)
 await check('AEGIS')
 await snapshot('hangar')
 await page.click('#zoom')
 await page.waitForTimeout(780)
 await snapshot('inspect')
 await page.goto(url(lab))
 await page.waitForFunction(()=>document.querySelectorAll('#suit option').length===18)
 await check('AEGIS / Motion Lab')
 await snapshot('lab')
 await page.click('header a')
 await page.waitForSelector('#start:enabled')
 assert.equal(page.url(),url(game))
 await check('AEGIS')
 assert.deepEqual(errors,[])
 console.log('AEGIS IDENTITY OK')
}finally{await browser.close()}
