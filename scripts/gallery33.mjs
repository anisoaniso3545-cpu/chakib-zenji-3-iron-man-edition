import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v33-refit')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const browser=await chromium.launch({executablePath:exe,headless:true})
try{
 const page=await newGamePage(browser,{viewport:{width:1440,height:940}})
 const errs=[]
 page.on('pageerror',e=>errs.push(e.message))
 await page.goto(pathToFileURL(join(dir,'index.html')).href)
 let viewed=0
 for(const tab of await page.locator('nav button').all()){
   await tab.click()
   for(const thumb of await page.locator('#rail button').all()){
     await thumb.click()
     assert(await page.evaluate(async()=>{const im=document.querySelector('#picture');await im.decode();return im.naturalWidth>0}))
     if(await page.isVisible('#old'))await page.evaluate(async()=>document.querySelector('#old').decode())
     viewed++
   }
 }
 assert.equal(viewed,42)
 await page.locator('nav button').first().click()
 await page.locator('#split').focus()
 await page.keyboard.press('ArrowRight')
 assert.equal(await page.locator('figure').evaluate(el=>el.style.getPropertyValue('--x')),'43%')
 await page.locator('#split').blur()
 await page.keyboard.press('ArrowRight')
 await page.evaluate(async()=>{
    await Promise.all([document.fonts.ready,document.querySelector('#picture').decode(),document.querySelector('#old').decode()])
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 })
 assert(await page.locator('#old').evaluate(img=>img.currentSrc.endsWith('/before/head.jpg')))
 assert(await page.locator('#picture').evaluate(img=>img.currentSrc.endsWith('/after/head.jpg')))
 await page.screenshot({path:join(dir,'overview.jpg'),quality:94,fullPage:true})
 assert.deepEqual(errs,[])
 assert.equal(await page.locator('header a').evaluate(el=>el.href),pathToFileURL(resolve('dist/AEGIS.html')).href)
 console.log('PASS',viewed,'frames')
}finally{await browser.close()}
