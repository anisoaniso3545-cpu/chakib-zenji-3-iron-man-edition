// Exercise the shipped offline manual through browser input only.
import {strict as assert} from 'node:assert'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'

const out='test/v17/manual'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({
  headless:true,
  executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
  args:['--enable-webgl','--enable-unsafe-swiftshader']
})
const page=await newGamePage(browser,{viewport:{width:1440,height:864},reducedMotion:'no-preference'})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>errors.push(e.message))
const el=id=>page.locator('#'+id)
const click=id=>el(id).click()
const press=k=>page.keyboard.press(k)
const text=id=>el(id).textContent()
const shot=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:95,animations:'disabled'})
const mode=async m=>assert.equal(await page.locator('body').getAttribute('data-mode'),m)
const selected=async(id,panel)=>{
  assert.equal(await el(id).getAttribute('aria-selected'),'true',id)
  assert.equal(await el(panel).getAttribute('aria-labelledby'),id)
  assert.equal(await el(id).evaluate(node=>node.parentElement.querySelectorAll('[aria-selected=true]').length),1)
}
const active=async(id,state)=>{
  assert.equal(await el(id).getAttribute('aria-pressed'),String(state),id)
  assert.equal(await el(id).evaluate(b=>b.closest('.sl-component').dataset.active),String(state),id)
}
const motion=()=>page.locator('#plot svg').evaluate(svg=>svg.getElementsByTagNameNS(svg.namespaceURI,'animateMotion').length)
const coach=async name=>{
  assert.equal(await page.locator('#coach:visible strong').count(),1)
  assert.equal(await page.locator('#coach strong').textContent(),name)
}
try{
  await page.goto(pathToFileURL(resolve('dist/AEGIS.html')).href)
  await page.waitForSelector('body[data-mode=home] #start:enabled')
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.evaluate(()=>typeof window.pilot),'undefined')
  for(const id of ['gallery','full','pinMove']){
    const markup=await el(id).evaluate(b=>b.closest('.sl-component').outerHTML)
    writeFileSync(out+'/'+id+'.html',markup)
    await active(id,false)
  }
  await shot('menu')
  await click('full')
  await page.waitForFunction(()=>!!document.fullscreenElement,null,{timeout:3500})
  await active('full',true)
  await click('full')
  await page.waitForFunction(()=>!document.fullscreenElement,null,{timeout:3500})
  await active('full',false)
  await click('sound')
  assert.equal(await el('sound').getAttribute('aria-pressed'),'false')
  await press('m')
  assert.equal(await el('sound').getAttribute('aria-pressed'),'true')
  await press('g')
  await active('gallery',true)
  assert(await page.locator('body.overview').count())
  await click('gallery')
  await active('gallery',false)
  assert.equal(await page.locator('body.overview').count(),0)
  await press('g');await press('4');await press('Enter')
  const suit=await text('suitName')
  await press('h')
  await page.waitForSelector('#guide[open]')
  await selected('manualTab0','manualPage')
  await selected('trick0','trickDetail')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'manualTab0')
  assert.equal(await page.locator('#trickList [role=tab]').count(),8)
  await shot('loop')
  for(const [i,word] of [[1,/hover/i],[2,/uppercut/i],[3,/hangar/i]]){
    await press('ArrowRight')
    await selected('manualTab'+i,'manualPage')
    assert.match(await el('reference').innerText(),word)
    assert.equal(await page.locator('#plot svg').count(),0)
    if(i===1){
      const reference=await el('reference').innerText()
      assert.match(reference,/I\s*\/\s*Home/i)
      assert.match(reference,/W\s*\+\s*Shift/i)
      assert.doesNotMatch(reference,/\b(marker|beacon)\b/i)
    }
    if(i===2){
      const skills=await page.locator('#reference section > div').evaluateAll(rows=>rows.map(r=>[
        r.querySelector('kbd').textContent.trim(),r.querySelector('span').textContent.trim()
      ]))
      for(const [key,name] of [['5',/Aegis field/i],['6',/Flux tether/i]]){
        const matches=skills.filter(([k])=>k===key)
        assert.equal(matches.length,1,'Expected one binding for skill '+key)
        assert.match(matches[0][1],name)
      }
      await shot('combat')
    }
    if(i===3)assert.match(await el('reference').innerText(),/27 suits/i)
  }
  await press('Home')
  await selected('manualTab0','manualPage')
  await press('g')
  await press('7')
  await active('gallery',false)
  assert.equal(await text('suitName'),suit)
  const diagrams=new Set()
  await click('trick0')
  const names=['Vertical loop','Barrel roll','Corkscrew','Wall kick','Front flip','Back vault','Reversal','Skid landing']
  for(const [i,name] of names.entries()){
    if(i)await press('ArrowDown')
    await selected('trick'+i,'trickDetail')
    assert.equal(await text('moveTitle'),name)
    assert((await text('method')).trim()&&(await text('tip')).trim())
    assert.equal(await motion(),1)
    diagrams.add(await el('plot').innerHTML())
    if(i===3)await shot('kick')
  }
  assert.equal(diagrams.size,8)
  await page.emulateMedia({reducedMotion:'reduce'})
  await press('Home')
  for(let i=0;i<8;i++){
    if(i)await press('ArrowDown')
    assert.equal(await motion(),0)
    assert(await page.locator('#plot svg path').count()>0)
  }
  await page.emulateMedia({reducedMotion:'no-preference'})
  await press('Escape')
  await mode('home')
  assert(!await el('guide').isVisible())
  await click('help')
  await click('trick3')
  await click('pinMove')
  await active('pinMove',true)
  await click('trick0')
  await active('pinMove',false)
  await click('practice')
  await mode('play')
  await page.waitForFunction(()=>document.getElementById('stance').textContent==='GROUND')
  assert.equal(await text('suitHud'),suit)
  assert(Number(await text('alt'))<10,'Practice should start at street level')
  assert.equal(await page.locator('#towerBeacon,#towerRange').count(),0)
  await coach(names[0])
  await press('u')
  // Wait for the next HUD paint so a blocked attempt cannot pass on stale state.
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  assert.equal(await page.locator('#coach.lit').count(),0)
  assert.match(await text('coach'),/Space/i)
  await page.keyboard.down('Space')
  await page.waitForFunction(()=>Number(document.getElementById('alt').textContent)>45)
  await page.keyboard.up('Space')
  await page.waitForFunction(()=>document.getElementById('stance').textContent==='HOVER')
  await shot('flight')
  await press('u')
  await page.waitForFunction(()=>document.getElementById('stance').textContent==='VERTICAL LOOP'&&document.querySelector('#coach.lit')!==null)
  assert(!/Take off/.test(await text('status')))
  await shot('triggered')
  await page.waitForFunction(()=>!document.querySelector('#coach.lit')&&document.getElementById('stance').textContent!=='VERTICAL LOOP')
  await press('h')
  await mode('pause')
  await selected('trick0','trickDetail')
  await active('pinMove',true)
  await press('p')
  await press('r')
  await press('7')
  await mode('pause')
  await press('h')
  await mode('play')
  assert(!await el('guide').isVisible())
  await press('h')
  await press('Escape')
  await mode('pause')
  assert(!await el('guide').isVisible())
  await shot('pause')
  await click('help')
  await click('trick1')
  await click('practice')
  await mode('play')
  await coach(names[1])
  // One fresh frame after resuming, still at flight altitude in the selected suit.
  await page.waitForFunction(()=>document.querySelector('#coach span').textContent.length>0)
  assert(Number(await text('alt'))>20)
  assert.equal(await text('suitHud'),suit)
  await press('h')
  await selected('trick1','trickDetail')
  await active('pinMove',true)
  await click('pinMove')
  await active('pinMove',false)
  await press('h')
  await mode('play')
  assert(!await el('coach').isVisible())
  assert.deepEqual(errors,[])
  console.log('MANUAL OK',names.length,'moves, 4 tabs, reduced motion, SL controls, practice and resume',suit)
} finally {
  if(errors.length)console.error(errors)
  await browser.close()
}
