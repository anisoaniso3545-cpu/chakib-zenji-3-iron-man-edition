// Run real pilot input, collision and animation in Chrome at deterministic
// refresh rates, including missed frames. The performance benchmark measures
// wall time separately, without this stepping API.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {suits} from '../src/suits.js'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,
  executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
  args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await newGamePage(browser,{viewport:{width:864,height:540}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(m.text()))errors.push(m.text().slice(0,320))})
  page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
  await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
  const rows=await page.evaluate(list=>{
    const p=pilot,canvas=document.querySelector('#game'),rows=[]
    const set=(code,down)=>{
      if(code==='beam')canvas.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{button:2,buttons:down?2:0,bubbles:true}))
      else window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}))
    }
    p.view.weather.set('clear',true)
    for(const {id,boost,title} of list){
      if(p.state().mode!=='home')p.menu()
      p.setSuit(id,true)
      p.play(false,false,false,true)
      if(p.state().suit!==id)throw Error('Incorrect suit '+title)
      for(const [code,action] of [['Digit4','sweep'],['beam','beam'],['Digit3','flame'],['Digit1','chest'],['Digit2','salvo']]){
        const hz=[10,20,30,60][rows.length%4],dt=1/hz
        p.reset();p.pos.set(0,420,361);p.look(0,0);p.setFly(true);p.vel.set(0,0,-boost)
        set('KeyW',true);set('ShiftLeft',true)
        for(let i=0;i<5;i++)p.step(dt)
        const start=p.state(),z=p.pos.z
        set(code,true)
        let active=0,slow=Infinity,ratio=1
        const n=Math.ceil(1.7*hz)
        for(let i=0;i<n;i++){
          p.step(dt)
          const s=p.state()
          if(s.combat.action===action)active++
          slow=Math.min(slow,-p.vel.z/boost)
          ratio=Math.min(ratio,(s.time-start.time)/((i+1)*dt))
        }
        set(code,false);set('KeyW',false);set('ShiftLeft',false)
        rows.push({title,action,hz,active,ratio,slow,distance:(z-p.pos.z)/(boost*n*dt),boost})
      }
    }
    return rows
  },suits.map(({boost,title},id)=>({boost,title,id})))
  assert.deepEqual(errors,[])
  assert.equal(rows.length,125)
  for(const row of rows){
    assert(row.active>=3&&row.ratio>.999&&row.slow>.995&&Math.abs(row.distance-1)<.01,JSON.stringify(row))
  }
  console.log('AIR FIRE OK',rows.length,'full-speed runs at 10/20/30/60 Hz, min speed ratio',Math.min(...rows.map(r=>r.slow)),'min clock ratio',Math.min(...rows.map(r=>r.ratio)))
}finally{await browser.close()}
