// Visual and input integration via the diagnostic game.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const out='artifacts/v30'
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

 for(const name of ['wing','heavy','gallery','tower','reservoir','breach','river']){
   const {image,stats}=await page.evaluate(name=>{
     const p=pilot,v=p.view,c=v.camera
     if(name==='wing'||name==='heavy'){
       p.menu();p.setSuit(name==='wing'?25:26);p.play(false,true)
       p.view.weather.set('clear',true)
     }
     p.pos.set(...({wing:[0,80,74],heavy:[0,15,101],gallery:[312,1,492],tower:[-156,240,40],reservoir:[741,89,-1086],breach:[736,45,-1128],river:[344,35,0]})[name])
     p.vel.setScalar(0);p.setFly(true);p.look(0,0)
     if(name==='breach')p.breakAt(p.pos.clone().set(848,24,-1104),23,p.vel.clone().set(1,0,0))
     if(name==='river')for(let j=0;j<600;j++)p.works30.update(.05)
     for(let j=0;j<34;j++)p.step(1/30)
     let [x,y,z]=p.pos.toArray()
     const [eye,target]=({wing:[[x+1,y+1.6,z+6.6],[x,y+1,z]],heavy:[[x+1.6,y+1.9,z-3.3],[x,y+1,z]],gallery:[[316,3.8,498],[312,3,452]],tower:[[-250,234,-24],[-156,222,144]],reservoir:[[720,117,-998],[860,32,-1116]],breach:[[775,38,-1097],[853,26,-1104]],river:[[362,16,5],[380,0,122]]})[name]
     c.position.set(...eye);c.lookAt(...target);c.fov=52;c.updateProjectionMatrix();c.updateMatrixWorld()
     v.render(p.state().time,p.pos,1,1)
     return {image:document.querySelector('#game').toDataURL('image/jpeg',.955).split(',')[1],stats:[p.state().suit,p.works30.flood.open,p.land.ground(720,-1092),p.land.ground(0,0)]}
   },name)
   writeFileSync(join(out,name+'.jpg'),Buffer.from(image,'base64'))
   console.log(name,stats)
   if(name==='river')assert(stats[1]>0&&stats[2]>0&&stats[3]>0)
 }
 assert.deepEqual(errors,[])
}finally{console.log('Page errors',errors);await browser.close()}
