// Exercise a real offline HTML file in a fresh browser context. Never touch
// the player's profile, mutate the statistics object or inject saved data.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const out='test/v17/stats'
mkdirSync(out,{recursive:true})
const file=resolve(process.argv[2]||'dist/AEGIS.html')
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const page=await newGamePage(browser,{viewport:{width:1280,height:720}})
const errors=[],issues=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('steel-man.stats.v1')))
const press=k=>page.keyboard.press(k)
const click=id=>page.locator('#'+id).click()
const shot=id=>page.screenshot({path:out+'/'+id+'.jpg',quality:90})
const modal=page.locator('#statistics')
const metrics=()=>modal.locator('[data-metric]').evaluateAll(nodes=>Object.fromEntries(nodes.map(el=>[el.dataset.metric,el.textContent])))
const onPage=async()=>{
  await page.waitForSelector('body[data-mode=home] #start:enabled')
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.evaluate(()=>typeof window.pilot),'undefined')
}
const check=async(type,w,h,mode)=>{
  const result=await page.evaluate(async type=>{
    await document.fonts.ready
    const faults=[]
    const label=b=>b.id||b.innerText.trim().slice(0,22)
    const panel=type==='controls'?document.querySelector('.sheet'):document.getElementById(type)
    const panelRect=panel.getBoundingClientRect()
    if(panelRect.left<-.5||panelRect.top<-.5||panelRect.right>innerWidth+.5||panelRect.bottom>innerHeight+.5)faults.push('outside viewport')
    if(panel.scrollWidth>panel.clientWidth+1)faults.push('horizontal overflow')
    const buttons=[...panel.querySelectorAll('button')].filter(el=>el.offsetWidth)
    function overlap(items){
      items.forEach((b,i)=>{
        const r=b.getBoundingClientRect()
        for(const a of items.slice(0,i)){
          const t=a.getBoundingClientRect()
          if(Math.min(r.right,t.right)-Math.max(r.left,t.left)>.8&&Math.min(r.bottom,t.bottom)-Math.max(r.top,t.top)>.8)faults.push(label(a)+' overlaps '+label(b))
        }
      })
    }
    for(const b of buttons){
      const r=b.getBoundingClientRect()
      if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)faults.push(label(b)+' cropped')
      if(!b.contains(document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5)))faults.push(label(b)+' obstructed')
    }
    if(type==='menu'){
      if(!buttons.some(b=>b.id==='stats')||!buttons.some(b=>b.id==='help'))faults.push('missing button')
      overlap(buttons.concat([...panel.querySelectorAll('.brand,h1,.paused:not(button),.picker>div')].filter(el=>el.offsetWidth)))
    }else{
      const selector=type==='controls'?'h2,h3,#method,#tip':'h2,h3,.logDistances strong,dt,dd,.logNote span'
      const rows=[...panel.querySelectorAll(selector)]
      overlap(buttons.concat(rows))
      for(const row of rows)if(row.scrollWidth>row.clientWidth+1)faults.push(label(row)+' text overflow')
    }
    return {faults,scroll:Math.max(0,panel.scrollHeight-panel.clientHeight)}
  },type)
  if(result.faults.length)issues.push([mode,w,h,type,result.faults])
  return result.scroll
}
const sizes=[[1920,1080],[1366,768],[1280,720],[1024,768],[900,540],[800,600],[390,844]]
async function layout(mode){
  for(const [w,h] of sizes){
    await page.setViewportSize({width:w,height:h})
    await page.waitForTimeout(100)
    await check('menu',w,h,mode)
    await click('stats')
    await modal.waitFor({state:'visible'})
    const summary=await check('statistics',w,h,mode)
    assert.equal(await page.locator(mode==='pause'?'#statsSession':'#statsTotal').getAttribute('aria-pressed'),'true')
    if([1280,900,390].includes(w))await shot(mode+'-stats-'+w)
    await press('Escape')
    await modal.waitFor({state:'hidden'})
    await click('help')
    await page.waitForSelector('#guide:visible')
    const guide=await check('controls',w,h,mode)
    if(w>=800&&(summary||guide))issues.push([mode,w,h,'desktop sheet scroll',summary,guide])
    const body=await page.locator('#guide').innerText()
    for(const move of ['Wall kick','Vertical loop','Corkscrew'])assert(body.includes(move))
    if([1280,900,390].includes(w))await shot(mode+'-help-'+w)
    await click('dismiss')
    assert.equal(await page.locator('body').getAttribute('data-mode'),mode)
    console.log(mode,w,h,'scroll',summary,guide)
  }
  await page.setViewportSize({width:1280,height:720})
}
try{
  await page.goto(pathToFileURL(file).href)
  await onPage()
  assert.equal(await saved(),null)
  await layout('home')
  await click('stats')
  const before=await metrics()
  assert.equal(Object.keys(before).length,12)
  assert.equal(before.flight,'0.000')
  const name=await page.locator('#suitName').textContent()
  await press('ArrowRight');await press('p');await press('h')
  assert.equal(await page.locator('#suitName').textContent(),name)
  assert(await modal.isVisible())
  await click('statsClose')
  await click('start')
  await page.waitForSelector('body[data-mode=play] #hud')
  assert(!await page.locator('#stats').isVisible())
  await page.waitForFunction(()=>Number(document.querySelector('#alt').textContent)>170)
  const deckHeight=Number(await page.locator('#alt').textContent())
  await page.keyboard.down('w')
  await page.waitForFunction(()=>Number(document.getElementById('km').textContent)>16)
  await page.keyboard.down('Shift')
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='Airborne')
  await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)>220)
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  await page.waitForFunction(()=>document.querySelector('#stance').textContent==='HOVER')
  await press('p')
  await page.waitForSelector('body[data-mode=pause] #hangar')
  const first=await saved()
  assert(first.run>25&&first.flight>7&&first.speed>0&&first.altitude>=deckHeight&&first.time>.1,JSON.stringify(first))
  await layout('pause')
  await click('stats')
  const session=await metrics()
  assert.equal(session.flight,(first.flight/1000).toFixed(3))
  assert.equal(session.run,(first.run/1000).toFixed(3))
  await click('statsTotal')
  assert.deepEqual(await metrics(),session)
  await press('p');await press('ArrowRight')
  assert(await modal.isVisible())
  assert.deepEqual(await saved(),first)
  await press('Escape')
  await modal.waitFor({state:'hidden'})
  await click('hangar')
  await page.reload()
  await onPage()
  await click('stats')
  assert.deepEqual(await metrics(),session)
  await click('statsSession')
  assert.deepEqual(await metrics(),before)
  await page.mouse.click(6,6)
  await modal.waitFor({state:'hidden'})
  assert.deepEqual(await saved(),first)
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
  console.log('STATS UI OK',sizes.length,'sizes, session & reload',JSON.stringify(first))
}finally{await browser.close()}
