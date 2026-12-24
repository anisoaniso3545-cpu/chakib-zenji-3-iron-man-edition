import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v33-refit')
const exe=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
// Render both local builds with identical simulation steps, sunlight and lens.
for(const tag of process.argv.slice(2)){
 const out=join(dir,tag);mkdirSync(out,{recursive:true})
 const file=tag==='before'?join(dir,'base/diagnostics.html'):resolve('test/diagnostics.html')
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const errors=[]
 try{
   const page=await newGamePage(browser,{viewport:{width:1920,height:1080}})
   page.on('pageerror',e=>errors.push(String(e)))
   page.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY|GL_FRAMEBUFFER_/.test(e.text()))errors.push(e.text().slice(0,480))})
   await page.addInitScript(()=>{let seed=19221;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
   await page.goto(pathToFileURL(file).href+'#capture')
   await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
   console.log(tag,createHash('sha256').update(readFileSync(file)).digest('hex'))
   await page.evaluate(()=>{
     const p=pilot,i=p.invasion,v=p.view,c=v.camera
     Object.assign(window,{p,i,c,v,vec:(...a)=>p.pos.clone().set(...a),step:n=>{for(let k=0;k<n;k++)p.step(.1)}})
     step(4);p.play(false,true,false,false,true);v.weather.set('clear',true)
     p.setFly(true);p.pos.set(-80,126,69);p.vel.setScalar(0)
     step(44)
     for(const el of document.body.children)if(!el.contains(document.querySelector('#game')))el.style.setProperty('visibility','hidden','important')
     window.snap=(target,eye,fov)=>{
       p.hero.root.visible=false
       c.position.copy(eye);c.lookAt(target);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld(true)
       v.shadow();v.render(4.4,p.pos,0,0,p.vel);v.render(4.4,p.pos,0,0,p.vel)
     }
   })
   console.log(await page.evaluate(()=>i.units.map(a=>a.kind)))
   for(const name of ['gate','relay','core','capital','head','fighter','bike','spear','blade','archer','carrier','fan']){
     const status=await page.evaluate(name=>{
       if(name==='gate')snap(vec(-62,211,0),vec(-12,309,134),41)
       else if(name==='core'||name==='relay'){
          const t=i.towers[name==='core'?6:0],target=t.pos.clone().add(vec(0,.68*t.height,0))
          snap(target,target.clone().add(vec(.57,.18,.51).multiplyScalar(t.height)),62)
       }else if(name==='carrier'||name==='fan'){
          if(name==='carrier'){p.menu();p.play(false,true);p.setFly(true);p.pos.set(-188,366,-60);p.vel.setScalar(0);v.weather.set('clear',true);v.sunset(false);step(6)}
          const fans=p.carrier.stats().fans.map(f=>vec(...f.point))
          const t=fans.reduce((a,b)=>a.add(b),vec(0,0,0)).multiplyScalar(.25)
          if(name==='carrier')snap(t,t.clone().add(vec(187,151,280)),38)
          else snap(fans[0],fans[0].clone().add(vec(43,54,63)),38)
       }else{
         const kind=name==='head'?'capital':name
         let u=i.units.find(a=>a.kind===kind)
         if(!u)return 'absent'
         const delta={capital:[46,28,-50,42],head:[14,3,-13,49],fighter:[8,5,-11,39],bike:[3,1.3,-3.9,37]}[name]||[-1.67,.43,-2.86,51]
         const relative=()=>vec(...delta).applyAxisAngle(vec(0,1,0),u.yaw)
         p.pos.copy(u.pos).add(relative());p.vel.setScalar(0);i.update(.001,p.pos)
         const t=name==='head'?u.hull.lobes[0].p.clone():u.pos.clone()
         if(u.ground)t.y+=1.38
         snap(t,t.clone().add(relative()),delta[3])
       }
       return name+' rendered'
     },name)
     console.log(name,status)
     if(status!=='absent')await page.screenshot({path:join(out,name+'.jpg'),quality:98})
     assert.deepEqual(errors,[])
   }
 }finally{await browser.close()}
}
