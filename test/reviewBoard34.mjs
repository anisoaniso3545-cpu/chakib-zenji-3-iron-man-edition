import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[],checks={}
try{
 const page=await newGamePage(browser,{viewport:{width:1440,height:900}})
 page.on('pageerror',e=>{errors.push(String(e));console.log('error',String(e).slice(0,200))})
 page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))errors.push(e.text().slice(0,2000))})
 await page.goto(pathToFileURL(join(dir,'Review.html')).href)
 const state=await page.evaluate(async ()=>{
   const v=document.querySelector('video')
   if(!v.readyState)await new Promise((ok,fail)=>{v.onloadedmetadata=ok;v.onerror=fail})
   const shots=[]
   for(const button of document.querySelectorAll('nav button')){
      const ready=new Promise(r=>v.addEventListener('seeked',r,{once:true}))
      button.click()
      await ready
      v.pause()
      shots.push(v.currentTime)
   }
   await Promise.all([...document.images].map(x=>x.decode()))
   return {secs:v.duration,w:v.videoWidth,h:v.videoHeight,shots,images:document.images.length,links:[...document.links].map(a=>decodeURIComponent(a.getAttribute('href')))}
 })
 console.log(state)
 assert(Math.abs(state.secs-940/30)<.04&&state.w===1920&&state.h===1080&&state.shots.length===6)
 for(const path of state.links)assert(existsSync(join(dir,path)),path)
 assert.deepEqual(errors,[])
 await page.evaluate(()=>{const v=document.querySelector('video');v.currentTime=.97})
 await page.waitForFunction(()=>document.querySelector('video').readyState>=2)
 await page.screenshot({path:join(dir,'board.jpg'),quality:92,fullPage:true})
 console.log('PASS review board')
}finally{await browser.close()}
