// Visual and input integration via the diagnostic game.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out='artifacts/v31'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
 args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
try{
 const page=await newGamePage(browser,{viewport:{width:1280,height:720}})
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(m.text()))errors.push(m.text().slice(0,320))})
 page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
 await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
 const file=resolve('test/diagnostics.html')
 console.log('Diagnostic SHA',createHash('sha256').update(readFileSync(file)).digest('hex'))
 await page.goto(pathToFileURL(file).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})

 const metrics=await page.evaluate(()=>{
   const p=pilot
   p.setSuit(26);p.play(false,true);p.view.weather.set('clear',true)
   const canvas=document.getElementById('game')
   const tick=n=>{for(let i=0;i<n;i++)p.step(1/30)}
   const hold=(button,n)=>{
     canvas.dispatchEvent(new MouseEvent('mousedown',{button,bubbles:true}))
     tick(n);window.dispatchEvent(new MouseEvent('mouseup',{button}));tick(12)
   }
   p.pos.set(104,28,246);p.setFly(true);p.look(Math.PI/2,-.18);tick(10)
   const a=p.state().hitCount
   hold(2,30)
   const b=p.state().hitCount
   p.look(-Math.PI/2,-.18);tick(8)
   const traj=[]
   canvas.dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}))
   for(let i=0;i<100;i++){
     if(i===20)window.dispatchEvent(new MouseEvent('mouseup',{button:0}))
     tick(1)
     if(i%6===2)traj.push([i,p.state().hitCount,p.projectiles.stats()])
   }
   const d=p.state().hitCount
   const gear=p.hero.spine.getObjectByName('cascade')
   const shoulder=!!gear
   p.menu();p.setSuit(25);p.play(false,true)
   p.pos.set(0,35,302);p.setFly(true);tick(35)
   const wing=p.hero.spine.getObjectByName('spar'),open=Math.abs(wing.scale.x)
   p.pos.set(0,.021,302);p.setFly(false);p.vel.setScalar(0);tick(35)
   return {traj,a,b,d,shoulder,open,closed:Math.abs(wing.scale.x),swapped:!p.hero.spine.getObjectByName('cascade')}
 })
 const {traj,a,b,d}=metrics
 console.log({a,b,d,first:traj[0],last:traj.at(-1)})
 assert.equal(traj[0][2].launched,1)
 assert.equal(traj[0][1],b)
 assert.equal(traj[1][2].hits,0)
 assert(traj[2][2].positions[0][1]>traj[0][2].positions[0][1]+1)
 assert(traj[6][2].positions[0][1]<traj[2][2].positions[0][1])
 assert.equal(traj.at(-1)[2].hits,2)
 assert.equal(traj.at(-1)[2].positions.length,0)
 assert(metrics.shoulder&&metrics.swapped&&metrics.open>.68&&metrics.closed<.32)
 assert(metrics.b>metrics.a&&metrics.d>metrics.b)
 assert.deepEqual(errors,[])
}finally{console.log('Page errors',errors);await browser.close()}
