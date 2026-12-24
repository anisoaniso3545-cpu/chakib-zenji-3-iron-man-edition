// Release smoke. Use --live for production.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out=process.env.AEGIS_TEST_OUT||'artifacts/v27'
mkdirSync(out,{recursive:true})
const live=process.argv.includes('--live')
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
 args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
const measure=process.argv.includes('--performance')
const timings={}
try{
 const page=await newGamePage(browser,{viewport:{width:1600,height:900}})
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(m.text()))errors.push(m.text().slice(0,320))})
 page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
 await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
 const url=live?'https://aegis.mnimiy.com/':pathToFileURL(resolve('dist/AEGIS.html')).href
 const file=live?'cloudflare/public/index.html':'dist/AEGIS.html'
 const target=readFileSync(file)
 const network=await page.context().newCDPSession(page)
 let id
 await network.send('Network.enable',{maxResourceBufferSize:32*1024*1024,maxTotalBufferSize:64*1024*1024})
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
     const nodes=['#start','#patrol','#course','#pier','#gallery']
     const b=nodes.map(id=>document.querySelector(id).getBoundingClientRect())
     return b.every(({x,y,width,height},i)=>x>=0&&y>=0&&x+width<=innerWidth&&y+height<innerHeight&&height>=23&&document.elementFromPoint(x+width/2,y+height/2)?.closest(nodes[i]))
   })
   assert.ok(fit,'Menu hit test '+width)
 }
 if(measure)await page.setViewportSize({width:1920,height:1080})
 await page.click('#pier')
 await page.waitForSelector('#ride:visible')
 await page.waitForFunction(()=>document.querySelector('#ride').textContent.includes('Riptide'))
 const snap=async n=>{
   if(measure){
     timings[n]=await page.evaluate(async()=>{
       const raf=()=>new Promise(requestAnimationFrame)
       const delta=[],start=await raf()
       let prev=start
       while(prev-start<4000){
         const now=await raf()
         delta.push(now-prev)
         prev=now
       }
       const sorted=delta.slice().sort((a,b)=>a-b),k=sorted.length
       const game=document.getElementById('game')
       return {width:game.width,height:game.height,frames:k,fps:k*1000/(prev-start),
         p95:sorted[Math.ceil(k*.95)-1],p99:sorted[Math.ceil(k*.99)-1],peak:sorted[k-1],over16:delta.filter(t=>t>1000/60+.1).length}
     })
     console.log(n,timings[n])
     return
   }
   await page.screenshot({path:join(out,(live?'live-':'offline-')+n+'.jpg'),quality:95})
 }
 const frames=n=>page.evaluate(n=>new Promise(r=>{const frame=()=>--n?requestAnimationFrame(frame):r();requestAnimationFrame(frame)}),n)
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
 if(measure){
   const report={url,chrome:browser.version(),sha:createHash('sha256').update(target).digest('hex'),timings,errors}
   writeFileSync(join(out,(live?'live':'offline')+'-performance.json'),JSON.stringify(report,null,2))
   assert.equal(Object.keys(timings).length,5)
   for(const a of Object.values(timings)){
     assert.equal(a.width,1920)
     assert.equal(a.height,1080)
     assert.ok(a.fps>55&&a.p95<21)
   }
 }
 assert.deepEqual(errors,[])
 console.log('Northstar Pier release OK',url,'menu at five resolutions, entry, ride, exit, tower, return, controls, restore')
}finally{console.log('Page errors',errors);await browser.close()}
