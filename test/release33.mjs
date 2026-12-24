// Standalone game, local file only.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v33-refit','release')
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
 args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
try{
 const page=await newGamePage(browser,{viewport:{width:1600,height:900}})
 const requests=[]
 page.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.url())})
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(m.text()))errors.push(m.text().slice(0,320))})
 page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
 await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
 const url=pathToFileURL(resolve('dist/AEGIS.html')).href
 const file='dist/AEGIS.html'
 const target=readFileSync(file)
 const network=await page.context().newCDPSession(page)
 let id
 await network.send('Network.enable',{maxResourceBufferSize:target.length*4,maxTotalBufferSize:target.length*6})
 network.on('Network.responseReceived',e=>{if(e.type==='Document'&&e.response.url===url)id=e.requestId})
 const res=await page.goto(url)
 assert.equal(res.status(),200)
 assert.equal(page.url(),url)
 const body=await network.send('Network.getResponseBody',{requestId:id})
 assert.ok(target.equals(Buffer.from(body.body,body.base64Encoded?'base64':'utf8')))
 console.log('Release SHA',createHash('sha256').update(target).digest('hex'))
 await page.waitForSelector('body[data-mode=home] #start:enabled',{timeout:45000})
 assert.equal(await page.evaluate(()=>typeof window.pilot),'undefined')
 for(const [width,height] of [[1366,768],[1024,576],[1280,720],[1920,1080],[1600,900]]){
   await page.setViewportSize({width,height})
   await page.evaluate(()=>document.fonts.ready)
   const fit=await page.evaluate(()=>{
     const nodes=['#invasion','#start','#patrol','#course','#pier','#gallery']
     const b=nodes.map(id=>document.querySelector(id).getBoundingClientRect())
     return b.every(({x,y,width,height},i)=>x>=0&&y>=0&&x+width<=innerWidth&&y+height<innerHeight&&height>=23&&document.elementFromPoint(x+width/2,y+height/2)?.closest(nodes[i]))
   })
   assert.ok(fit,'Menu hit test '+width)
 }
 const frames=n=>page.evaluate(n=>new Promise(r=>{const frame=()=>--n?requestAnimationFrame(frame):r();requestAnimationFrame(frame)}),n)
 const snap=n=>page.screenshot({path:join(out,n+'.jpg'),quality:93})
 await page.click('#invasion')
 await page.waitForSelector('#iv33[data-phase=feed]')
 await frames(20);await snap('invasion')
 const perf=await page.evaluate(async()=>{
    const raf=()=>new Promise(requestAnimationFrame)
    const points=[]
    for(let i=0;i<6;i++){
      const frames=[]
      let t=await raf(),start=t
      while(t-start<2000){
        const next=await raf()
        frames.push(next-t)
        t=next
      }
      frames.sort((a,b)=>a-b)
      const canvas=document.querySelector('#game')
      points.push({fps:+(1000*frames.length/(t-start)).toFixed(1),p95:frames[Math.floor(frames.length*.95)],max:frames.at(-1),width:canvas.width,height:canvas.height})
    }
    return points
 })
 console.log('Invasion 12s',perf)
 await snap('invasion12')
 await page.mouse.move(425,330);await page.mouse.down({button:'right'});await frames(24);await page.mouse.up({button:'right'})
 await page.keyboard.press('p')
 await page.click('#restart')
 await page.waitForSelector('#iv33[data-phase=feed]')
 await frames(10)
 await page.keyboard.press('p')
 await page.click('#hangar')
 await page.click('#start')
 await page.keyboard.down('Shift');await page.keyboard.down('w')
 await page.waitForFunction(()=>Number(document.getElementById('km').textContent)>60)
 await page.keyboard.up('w');await page.keyboard.up('Shift')
 await page.keyboard.press('p')
 await page.click('#meridian')
 await page.waitForSelector('.vital:visible')
 await frames(32);await snap('skyport')
 await page.keyboard.press('p')
 await page.click('#hangar')
 await page.click('#pier')
 await page.waitForSelector('#ride:visible')
 await page.waitForFunction(()=>document.querySelector('#ride').textContent.includes('Riptide'))
 await frames(15);await snap('gate')
 for(const [i,name] of ['Riptide','Skyspin','Orbit','Sundial'].entries()){
   if(i){await page.keyboard.press('g');await frames(4)}
   for(let j=0;j<i;j++)await page.keyboard.press('y')
   await page.waitForFunction(n=>document.querySelector('#ride').innerText.includes(n),name)
   await page.keyboard.press('Enter')
   await page.waitForSelector('body.riding #ride')
   await frames(52)
   assert((await page.locator('#ride').innerText()).includes(name))
   await snap(name)
   await page.keyboard.press('Enter')
   await page.waitForSelector('body:not(.riding) #hud')
   console.log(name,'board and exit OK')
 }
 await page.keyboard.press('i');await frames(6)
 assert.equal(await page.isVisible('#ride'),false)
 await page.keyboard.press('g')
 await page.waitForSelector('#ride:visible')
 await page.keyboard.press('w');await page.keyboard.down('w')
 await frames(52)
 await page.keyboard.up('w')
 await page.keyboard.press('p')
 await page.waitForSelector('body[data-mode=pause] #restart')
 await page.click('#restart')
 await page.waitForSelector('body[data-mode=play] #hud')
 await frames(5)
 assert.equal(await page.isVisible('#ride'),false)
 assert.deepEqual(errors,[])
 assert.deepEqual(requests,[])
 const mobile=await newGamePage(browser,{viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2})
 mobile.on('pageerror',e=>errors.push(e.message))
 mobile.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-200))})
 mobile.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
 await mobile.goto(url)
 await mobile.locator('#invasion').tap({timeout:60000})
 await mobile.waitForSelector('#iv33[data-phase=feed]')
 await mobile.waitForSelector('#touch33 [data-touch=Fire]')
 await mobile.screenshot({path:join(out,'phone.jpg'),quality:94})
 assert.equal(await mobile.evaluate(()=>typeof window.pilot),'undefined')
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[])
 const report={perf,sha:createHash('sha256').update(target).digest('hex'),chrome:browser.version(),bytes:target.length,requests,errors}
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2))
 console.log('PASS local release',report)
}finally{console.log('Page errors',errors);await browser.close()}
