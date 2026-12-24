import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
// Render both local builds with identical simulation steps, sunlight and lens.
const browser=await chromium.launch({executablePath:exe,headless:true})
try{
 const page=await newGamePage(browser,{viewport:{width:1366,height:768}})
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
 await page.evaluate(()=>{pilot.play(false,true);pilot.step(.1)})
 const rows=await page.evaluate(()=>{
  const p=pilot,v=(...a)=>p.pos.clone().set(...a),d=v(0,-1,0),rows=[]
  const sites=[[-252,236],[252,-444]]
  const probe=(x,z)=>{const a=p.trace(v(x,350,z),d,369,0,true,true,true);return a?+a.point.y.toFixed(2):-12}
  for(const [x,z] of sites){
   let best=[]
   for(let j=-14;j<=14;j+=2)for(let k=-14;k<=14;k+=2){
     const y=probe(x+j,z+k)
     let off=0
     for(let r=1;r<=8&&!off;r+=.5)for(let i=0;i<40;i++){
       const t=probe(x+j+r*Math.cos(i*Math.PI/20),z+k+r*Math.sin(i*Math.PI/20))
       off+=Math.min(20,Math.abs(y-t))
     }
     best.push([x+j,z+k,y,+off.toFixed(1),Math.hypot(j,k)])
   }
   rows.push({x,z,ground:probe(x,z),best:best.sort((a,b)=>a[3]-b[3]||a[4]-b[4]).slice(0,6)})
  }return rows
 })
 writeFileSync(join(dir,'corners.json'),JSON.stringify(rows));console.log(JSON.stringify(rows))
}finally{await browser.close()}
