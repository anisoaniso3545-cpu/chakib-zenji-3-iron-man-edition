import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const base=resolve('artifacts/v21/compare')
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))})
try{
  const page=await browser.newPage({viewport:{width:1540,height:940}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(pathToFileURL(resolve(base,'Titan.html')).href)
  assert.equal(await page.locator('[data-i]').count(),6)
  const waitImages=async()=>page.evaluate(async()=>{for(const n of document.images)await n.decode()})
  await waitImages()
  await page.screenshot({path:resolve(base,'viewer.jpg'),quality:92})
  const visited=new Set()
  for(const version of ['old','current']){
    await page.click('[data-version='+version+']')
    for(let i=0;i<6;i++){
      await page.click('[data-i="'+i+'"]')
      await waitImages()
      visited.add(await page.locator('#game').evaluate(n=>n.src))
      assert.equal(await page.locator('#right-tag b').textContent(),version==='current'?'0.21':'0.20')
    }
  }
  assert.equal(visited.size,12)
  for(const mode of ['blend','wipe','pair']){
    await page.click('[data-show='+mode+']')
    assert.equal(await page.locator('#stage').getAttribute('class'),mode)
    if(mode!=='pair')await page.locator('#slide').fill('26')
  }
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('[data-i="0"]').getAttribute('aria-pressed'),'true')
  await page.click('#info')
  await page.locator('dialog button').click()
  assert.deepEqual(errors,[])
  console.log('VIEWER OK 6 comparisons, 2 versions, 3 modes, no errors')
}finally{await browser.close()}