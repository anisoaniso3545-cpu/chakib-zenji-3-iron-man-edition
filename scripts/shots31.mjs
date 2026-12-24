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


 const names=['cafe','beacon','gate']
 for(const name of names){
  for(let i=0;i<4;i++){
   const pic=await page.evaluate(({name,i})=>{
    const p=pilot,v=p.view,c=v.camera
    if(i===0){p.menu();p.setSuit(26);p.play(false,true);p.view.weather.set('clear',true)}
    const [x,y,z,eye,target,r]=({cafe:[20.6,1,284.78,[24.4,2.4,290],[20.6,1.53,284.78],4.6],
     beacon:[-56,4,-1178,[-34,19,-1136],[-56,20,-1178],7.6],
     gate:[-208,12,-1041,[-202,10,-1012],[-208,9,-1041],5.9]})[name]
    p.pos.set(x+32,9,z+32);p.setFly(true);p.look(0,0);p.vel.setScalar(0)
    if(i===0)for(let k=0;k<18;k++)p.step(1/30)
    if(i>0){
     const location=p.pos.clone().set(x,y,z)
     if(name==='cafe')p.city.damage(location,r,p.vel.clone().set(0,-1,0))
     else p.pier.damage(location,r)
     for(let k=0;k<22;k++)p.step(1/30)
    }
    c.position.set(...eye);c.lookAt(...target);c.fov=52;c.updateProjectionMatrix();c.updateMatrixWorld()
    v.render(p.state().time,p.pos,1,1)
    return document.querySelector('#game').toDataURL('image/jpeg',.95).split(',')[1]
   },{name,i})
   writeFileSync(join(out,name+i+'.jpg'),Buffer.from(pic,'base64'))
  }
 }
 await page.evaluate(()=>{
  const p=pilot
  p.menu();p.setSuit(26);p.play(false,true);p.view.weather.set('clear',true)
  p.pos.set(104,28,246);p.setFly(true);p.look(-Math.PI/2,-.18)
  for(let i=0;i<15;i++)p.step(1/30)
  document.querySelector('#game').dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}))
 })
 const frames=join(out,'arc')
 mkdirSync(frames,{recursive:true})
 for(let i=0;i<110;i++){
  const {jpg,stats}=await page.evaluate(i=>{
   const p=pilot
   if(i===20)window.dispatchEvent(new MouseEvent('mouseup',{button:0}))
   p.step(1/30)
   return {jpg:document.querySelector('#game').toDataURL('image/jpeg',.92).split(',')[1],stats:p.projectiles.stats()}
  },i)
  writeFileSync(join(frames,String(i).padStart(3,'0')+'.jpg'),Buffer.from(jpg,'base64'))
  if(i%20===0)console.log(i,stats)
 }
 assert.deepEqual(errors,[])
}finally{console.log(errors);await browser.close()}
