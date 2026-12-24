import {regions} from '../src/defense35.js'
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
// Sample the foot and rim of each relay on the actual loaded map.
// Separate districts by at least 2.5 city blocks. The grid pitch is 104 m.
const browser=await chromium.launch({executablePath:exe,headless:true})
try{
 const page=await newGamePage(browser,{viewport:{width:1366,height:768}})
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
 const sites=await page.evaluate(extra=>{
   const p=pilot,v=(...a)=>p.pos.clone().set(...a),d=v(0,-1,0)
   p.play(false,true,false,false,true);p.step(.05)
   return p.invasion.towers.slice(0,6).concat(extra.map(([x,z,name])=>({pos:v(x,p.land.ground(x,z)-.16,z),name}))).map(t=>{
     const {x,y,z}=t.pos
     let maxGap=0
     for(const r of [0,2,4,5.5,7])for(let i=0;i<24;i++){
       const probe=v(x+r*Math.sin(i*Math.PI/12),350,z+r*Math.cos(i*Math.PI/12))
       const surface=p.trace(probe,d,369,0,true,true,true)
       maxGap=Math.max(maxGap,Math.abs((surface?.point.y??-12)-(y+.16)))
     }
     return {name:t.name,x,y,z,maxGap}
   })
 },regions.flat())
 console.log(sites)
 writeFileSync(join(dir,'verified-sites.json'),JSON.stringify(sites))
 assert.equal(sites.length,18)
 for(const a of sites){
   assert(a.maxGap<.34,a.name+' clearance')
   const region=t=>Math.floor((sites.indexOf(t)-6)/4)
   for(const b of sites){
     if(a===b||region(a)>=0&&region(a)===region(b))continue
     const minimum=region(a)<0&&region(b)<0?260:165
     assert(Math.hypot(a.x-b.x,a.z-b.z)>=minimum,a.name+' near '+b.name)
   }
 }
}finally{await browser.close()}
